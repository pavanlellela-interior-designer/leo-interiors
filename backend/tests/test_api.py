from datetime import date, datetime, timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError

from backend.app import main
from backend.app.models import AdminSession, AdminUser, Enquiry, PasswordReset, Role, utcnow
from backend.app.security import hash_password
ADMIN_ORIGIN = {"Origin": "http://localhost:5173"}


def test_health_checks_database_without_exposing_connection_errors(api_client: TestClient, monkeypatch) -> None:
    healthy = api_client.get("/api/health")
    assert healthy.status_code == 200
    assert healthy.json() == {"status": "ok", "database": "ok"}
    assert healthy.headers["x-content-type-options"] == "nosniff"
    assert healthy.headers["x-frame-options"] == "DENY"

    class BrokenEngine:
        def connect(self):
            raise SQLAlchemyError("private connection detail")

        def dispose(self):
            pass

    monkeypatch.setattr(main, "engine", BrokenEngine())
    unavailable = api_client.get("/api/health")
    assert unavailable.status_code == 503
    assert unavailable.json() == {"detail": "Service unavailable."}


def test_logout_rejects_a_cross_origin_cookie_mutation(api_client: TestClient) -> None:
    admin_login(api_client)
    rejected = api_client.post("/api/auth/logout", headers={"Origin": "https://attacker.example"})
    assert rejected.status_code == 403
    assert api_client.get("/api/auth/me").status_code == 200
    assert api_client.post("/api/auth/logout", headers=ADMIN_ORIGIN).status_code == 204


def admin_login(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login",
        json={"email": "owner@example.test", "password": "safe-passphrase-2026"},
    )
    assert response.status_code == 200


def enquiry_payload(**updates):
    return {
        "name": "Asha Rao",
        "email": "asha@example.test",
        "phone": None,
        "whatsapp": "+919876543210",
        "space_type": "Apartment design",
        "property_location": "Pune",
        "property_type": "Apartment",
        "budget_estimate": "₹15–20 lakh",
        "preferred_style": "Contemporary",
        "message": "A two-bedroom home renovation.",
        "consent": True,
        "website": "",
        **updates,
    }


def test_admin_api_requires_a_valid_cookie_and_revokes_logout(api_client: TestClient) -> None:
    assert api_client.get("/api/admin/dashboard").status_code == 401
    login_response = api_client.post(
        "/api/auth/login",
        json={"email": "owner@example.test", "password": "safe-passphrase-2026"},
    )
    assert login_response.status_code == 200
    cookie = login_response.headers["set-cookie"].lower()
    assert "httponly" in cookie
    assert "samesite=lax" in cookie
    assert login_response.json()["role"] == "admin"
    assert api_client.get("/api/auth/me").status_code == 200
    assert api_client.get("/api/admin/dashboard").status_code == 200
    assert api_client.post("/api/auth/logout", headers=ADMIN_ORIGIN).status_code == 204
    assert api_client.get("/api/auth/me").status_code == 401


def test_public_enquiry_to_client_project_and_follow_up_workflow(api_client: TestClient) -> None:
    submitted = api_client.post("/api/enquiries", json=enquiry_payload())
    assert submitted.status_code == 201
    admin_login(api_client)

    inbox = api_client.get("/api/admin/enquiries")
    assert inbox.status_code == 200
    enquiry = inbox.json()[0]
    assert enquiry["status"] == "New"
    assert enquiry["client"]["name"] == "Asha Rao"
    assert enquiry["consent_at"]

    staff = api_client.post(
        "/api/admin/team",
        headers=ADMIN_ORIGIN,
        json={"name": "Mira Sen", "email": "mira@example.test", "title": "Designer"},
    )
    assert staff.status_code == 201
    updated = api_client.patch(
        f"/api/admin/enquiries/{enquiry['id']}",
        headers=ADMIN_ORIGIN,
        json={
            "status": "Follow-up Required",
            "assigned_staff_id": staff.json()["id"],
            "follow_up_date": (date.today() + timedelta(days=1)).isoformat(),
        },
    )
    assert updated.status_code == 200
    assert updated.json()["assigned_staff_name"] == "Mira Sen"

    note = api_client.post(
        f"/api/admin/enquiries/{enquiry['id']}/notes",
        headers=ADMIN_ORIGIN,
        json={"note": "Call after the site visit."},
    )
    assert note.status_code == 201
    assert api_client.get(f"/api/admin/enquiries/{enquiry['id']}/notes").json()[0]["note"] == "Call after the site visit."

    follow_up = api_client.post(
        "/api/admin/follow-ups",
        headers=ADMIN_ORIGIN,
        json={
            "client_id": enquiry["client_id"],
            "enquiry_id": enquiry["id"],
            "assigned_staff_id": staff.json()["id"],
            "scheduled_at": (main.utcnow() + timedelta(days=1)).isoformat(),
            "note": "Discuss first design draft.",
        },
    )
    assert follow_up.status_code == 201
    assert follow_up.json()["client_name"] == "Asha Rao"

    converted = api_client.post(
        f"/api/admin/enquiries/{enquiry['id']}/convert",
        headers=ADMIN_ORIGIN,
        json={"status": "Active"},
    )
    assert converted.status_code == 200
    assert converted.json()["status"] == "Active"
    assert api_client.post(
        f"/api/admin/enquiries/{enquiry['id']}/convert",
        headers=ADMIN_ORIGIN,
        json={"status": "Active"},
    ).status_code == 409

    project = api_client.post(
        "/api/admin/projects",
        headers=ADMIN_ORIGIN,
        json={
            "client_id": converted.json()["id"],
            "name": "Asha's apartment",
            "description": "Complete two-bedroom renovation.",
            "status": "Planning",
            "progress": 10,
            "budget": 1800000,
            "start_date": date.today().isoformat(),
            "expected_completion_date": (date.today() + timedelta(days=90)).isoformat(),
        },
    )
    assert project.status_code == 201
    assert project.json()["client_name"] == "Asha Rao"
    edited_project = api_client.patch(
        f"/api/admin/projects/{project.json()['id']}",
        headers=ADMIN_ORIGIN,
        json={"status": "Design Phase", "progress": 35},
    )
    assert edited_project.status_code == 200
    assert edited_project.json()["progress"] == 35
    follow_up_id = follow_up.json()["id"]
    completed_follow_up = api_client.patch(
        f"/api/admin/follow-ups/{follow_up_id}",
        headers=ADMIN_ORIGIN,
        json={"completed": True},
    )
    assert completed_follow_up.status_code == 200
    assert completed_follow_up.json()["completed_at"]
    edited_client = api_client.patch(
        f"/api/admin/clients/{converted.json()['id']}",
        headers=ADMIN_ORIGIN,
        json={"preferred_style": "Warm minimal"},
    )
    assert edited_client.status_code == 200
    assert edited_client.json()["preferred_style"] == "Warm minimal"
    assert api_client.get("/api/admin/dashboard").json()["total_clients"] == 1
    assert api_client.get("/api/admin/dashboard").json()["active_projects"] == 1


def test_input_validation_honeypot_rate_limit_and_formula_safe_export(api_client: TestClient) -> None:
    missing_contact = api_client.post(
        "/api/enquiries",
        json=enquiry_payload(email=None, phone=None),
    )
    assert missing_contact.status_code == 422
    missing_consent = api_client.post(
        "/api/enquiries",
        json=enquiry_payload(consent=False),
    )
    assert missing_consent.status_code == 422

    spam = api_client.post("/api/enquiries", json=enquiry_payload(website="https://spam.example"))
    assert spam.status_code == 201
    admin_login(api_client)
    dashboard = api_client.get("/api/admin/dashboard").json()
    assert dashboard["total_clients"] == 0

    client = api_client.post(
        "/api/admin/clients",
        headers=ADMIN_ORIGIN,
        json={
            "name": "=HYPERLINK(\"https://example.test\")",
            "email": "formula@example.test",
            "phone": None,
            "whatsapp": None,
            "space_type": "Living room",
            "property_location": "",
            "property_type": "",
            "budget_estimate": None,
            "preferred_style": "",
            "message": "",
            "status": "Lead",
            "assigned_staff_id": None,
        },
    )
    assert client.status_code == 201
    exported = api_client.get("/api/admin/clients/export.csv")
    assert exported.status_code == 200
    assert "'=HYPERLINK" in exported.text
    assert api_client.delete(
        f"/api/admin/clients/{client.json()['id']}",
        headers=ADMIN_ORIGIN,
    ).status_code == 204
    assert api_client.get(f"/api/admin/clients/{client.json()['id']}").status_code == 404


def test_public_enquiry_rate_limit_and_cookie_mutation_origin(api_client: TestClient) -> None:
    for index in range(5):
        response = api_client.post("/api/enquiries", json=enquiry_payload(name=f"Visitor {index}"))
        assert response.status_code == 201
    blocked = api_client.post("/api/enquiries", json=enquiry_payload(name="Rate limited"))
    assert blocked.status_code == 429
    admin_login(api_client)
    forbidden = api_client.post(
        "/api/admin/clients",
        json={"name": "No origin", "email": "no-origin@example.test", "space_type": "Room"},
    )
    assert forbidden.status_code == 403


def test_password_reset_revokes_existing_sessions(api_client: TestClient) -> None:
    admin_login(api_client)
    with main.SessionLocal.begin() as db:
        user = db.scalar(select(AdminUser).where(AdminUser.email == "owner@example.test"))
        assert user is not None
        token = "secure-test-reset-token-12345678901234567890"
        db.add(PasswordReset(
            token_hash=main.token_digest(token),
            admin_id=user.id,
            expires_at=utcnow() + timedelta(minutes=5),
        ))
    changed = api_client.post(
        "/api/auth/reset-password",
        json={"token": token, "password": "another-safe-passphrase-2026"},
    )
    assert changed.status_code == 200
    assert api_client.get("/api/auth/me").status_code == 401
    assert api_client.post(
        "/api/auth/login",
        json={"email": "owner@example.test", "password": "another-safe-passphrase-2026"},
    ).status_code == 200


def test_project_upload_checks_type_and_requires_authenticated_download(api_client: TestClient) -> None:
    admin_login(api_client)
    client = api_client.post(
        "/api/admin/clients",
        headers=ADMIN_ORIGIN,
        json={"name": "File client", "email": "files@example.test", "space_type": "Apartment"},
    ).json()
    project = api_client.post(
        "/api/admin/projects",
        headers=ADMIN_ORIGIN,
        json={"client_id": client["id"], "name": "File project"},
    ).json()
    rejected = api_client.post(
        f"/api/admin/projects/{project['id']}/images",
        headers=ADMIN_ORIGIN,
        files={"file": ("not-image.txt", b"not an image", "text/plain")},
    )
    assert rejected.status_code == 415

    signature = b"\x89PNG\r\n\x1a\n"
    uploaded = api_client.post(
        f"/api/admin/projects/{project['id']}/images",
        headers=ADMIN_ORIGIN,
        files={"file": ("..\\room.png", signature, "image/png")},
    )
    assert uploaded.status_code == 201
    image = uploaded.json()
    assert image["file_name"] == "room.png"
    assert api_client.get(image["download_url"]).status_code == 200
    assert api_client.get(f"/api/admin/projects/{project['id']}/images").json()[0]["id"] == image["id"]
    api_client.post("/api/auth/logout", headers=ADMIN_ORIGIN)
    assert api_client.get(image["download_url"]).status_code == 401


def test_designer_profiles_assignments_visibility_and_workload(api_client: TestClient) -> None:
    assert api_client.get("/api/admin/designers").status_code == 401
    admin_login(api_client)
    assert api_client.get("/api/public/designers").json() == []

    created = api_client.post(
        "/api/admin/designers",
        headers=ADMIN_ORIGIN,
        json={
            "name": "Mira Sen",
            "designation": "Senior Interior Designer",
            "experience_years": 8,
            "specialization": "Residential interiors",
            "bio": "Designs considered homes around everyday rituals.",
            "philosophy": "Material, light, and use should work as one.",
            "email": "mira@example.test",
            "phone": "+919876543210",
            "instagram_url": "https://instagram.com/mira",
            "linkedin_url": "",
            "is_active": True,
            "is_public": True,
        },
    )
    assert created.status_code == 201
    designer = created.json()
    assert designer["slug"] == "mira-sen"
    assert api_client.get("/api/public/designers/mira-sen").json()["name"] == "Mira Sen"

    signature = b"\x89PNG\r\n\x1a\n"
    uploaded_photo = api_client.post(
        f"/api/admin/designers/{designer['id']}/photo",
        headers=ADMIN_ORIGIN,
        files={"file": ("mira.png", signature, "image/png")},
    )
    assert uploaded_photo.status_code == 200
    portfolio = api_client.post(
        f"/api/admin/designers/{designer['id']}/portfolio-images",
        headers=ADMIN_ORIGIN,
        files={"file": ("material.png", signature, "image/png")},
    )
    assert portfolio.status_code == 201
    public_profile = api_client.get("/api/public/designers/mira-sen").json()
    assert public_profile["profile_photo_url"] == "/api/public/designers/mira-sen/photo"
    assert public_profile["portfolio_images"][0]["download_url"].startswith(
        "/api/public/designers/mira-sen/portfolio-images/"
    )
    assert "email" not in public_profile
    assert api_client.get(public_profile["profile_photo_url"]).content == signature
    assert api_client.get(public_profile["portfolio_images"][0]["download_url"]).status_code == 200

    client = api_client.post(
        "/api/admin/clients",
        headers=ADMIN_ORIGIN,
        json={"name": "Portfolio client", "email": "client@example.test", "space_type": "Apartment"},
    ).json()
    project = api_client.post(
        "/api/admin/projects",
        headers=ADMIN_ORIGIN,
        json={
            "client_id": client["id"],
            "name": "Courtyard project",
            "public_slug": "courtyard-apartment",
            "designers": [{"designer_id": designer["id"], "responsibility": "Design direction"}],
        },
    )
    assert project.status_code == 201
    assert project.json()["designers"][0]["responsibility"] == "Design direction"
    public_credits = api_client.get("/api/public/projects/courtyard-apartment/designers").json()
    assert public_credits[0]["name"] == "Mira Sen"
    dashboard = api_client.get("/api/admin/dashboard").json()
    assert dashboard["total_designers"] == 1
    assert dashboard["active_designers"] == 1
    assert dashboard["assigned_designer_projects"] == 1
    assert dashboard["current_designer_workload"] == 1

    hidden = api_client.patch(
        f"/api/admin/designers/{designer['id']}",
        headers=ADMIN_ORIGIN,
        json={"is_public": False},
    )
    assert hidden.status_code == 200
    assert api_client.get("/api/public/designers").json() == []
    assert api_client.get("/api/public/designers/mira-sen").status_code == 404
    assert api_client.get("/api/public/projects/courtyard-apartment/designers").json() == []
    assert api_client.delete(
        f"/api/admin/designers/{designer['id']}",
        headers=ADMIN_ORIGIN,
    ).status_code == 409

    completed = api_client.patch(
        f"/api/admin/projects/{project.json()['id']}",
        headers=ADMIN_ORIGIN,
        json={"status": "Completed", "progress": 100},
    )
    assert completed.status_code == 200
    stats = api_client.get("/api/admin/designers/dashboard").json()
    assert stats["completed_projects"] == 1
    assert stats["current_workload"] == 0
    assert api_client.patch(
        f"/api/admin/projects/{project.json()['id']}",
        headers=ADMIN_ORIGIN,
        json={"designers": []},
    ).status_code == 200
    assert api_client.delete(
        f"/api/admin/designers/{designer['id']}",
        headers=ADMIN_ORIGIN,
    ).status_code == 204


def test_staff_role_cannot_manage_admin_accounts(api_client: TestClient) -> None:
    with main.SessionLocal.begin() as db:
        role = db.scalar(select(Role).where(Role.slug == "staff"))
        assert role is not None
        staff = AdminUser(
            email="staff@example.test",
            password_hash=hash_password("staff-passphrase-2026"),
            role_id=role.id,
        )
        db.add(staff)
    response = api_client.post(
        "/api/auth/login",
        json={"email": "staff@example.test", "password": "staff-passphrase-2026"},
    )
    assert response.status_code == 200
    assert api_client.get("/api/admin/clients").status_code == 200
    forbidden = api_client.post(
        "/api/admin/team",
        headers=ADMIN_ORIGIN,
        json={"name": "Not allowed", "email": "blocked@example.test", "title": ""},
    )
    assert forbidden.status_code == 403


def test_personal_profile_services_and_private_to_public_portfolio_workflow(api_client: TestClient) -> None:
    public_profile = api_client.get("/api/public/profile")
    assert public_profile.status_code == 200
    assert public_profile.json()["owner_name"] == "Pavan Lellela"
    assert public_profile.json()["brand_name"] == "LEO Interior Designer"
    assert public_profile.json()["photo_url"] is None
    assert api_client.get("/api/admin/profile").status_code == 401

    public_services = api_client.get("/api/public/services")
    assert public_services.status_code == 200
    assert [item["title"] for item in public_services.json()] == [
        "Residential Interior Design",
        "Luxury Home Interiors",
        "Modular Kitchen Design",
        "Bedroom Design",
        "Living Room Design",
        "Commercial Interior Design",
        "Space Planning",
        "3D Interior Visualization",
        "Interior Design Consultation",
    ]

    admin_login(api_client)
    updated_profile = api_client.patch(
        "/api/admin/profile",
        headers=ADMIN_ORIGIN,
        json={
            "biography": "Updated personal biography.",
            "experience": "Experience details provided by the owner.",
            "skills": ["Residential interiors", "Space planning"],
        },
    )
    assert updated_profile.status_code == 200
    assert api_client.get("/api/public/profile").json()["biography"] == "Updated personal biography."
    assert api_client.get("/api/public/profile").json()["skills"] == [
        "Residential interiors",
        "Space planning",
    ]

    profile_photo = api_client.post(
        "/api/admin/profile/photo",
        headers=ADMIN_ORIGIN,
        files={"file": ("pavan.png", b"\x89PNG\r\n\x1a\nportfolio-owner", "image/png")},
    )
    assert profile_photo.status_code == 200
    photo_url = profile_photo.json()["photo_url"]
    assert photo_url.startswith("/api/public/profile/photo?")
    assert api_client.get(photo_url).content.startswith(b"\x89PNG\r\n\x1a\n")

    service = public_services.json()[6]
    changed_service = api_client.patch(
        f"/api/admin/services/{service['id']}",
        headers=ADMIN_ORIGIN,
        json={"description": "Owner-written service description.", "is_active": False},
    )
    assert changed_service.status_code == 200
    assert changed_service.json()["description"] == "Owner-written service description."
    assert service["title"] not in [item["title"] for item in api_client.get("/api/public/services").json()]

    draft = api_client.post(
        "/api/admin/portfolio",
        headers=ADMIN_ORIGIN,
        json={
            "title": "Owner portfolio entry",
            "category": "Residential",
            "location": "Owner supplied location",
            "design_style": "Owner supplied style",
            "description": "Owner supplied description.",
            "design_concept": "Owner supplied concept.",
            "is_featured": True,
            "is_published": False,
        },
    )
    assert draft.status_code == 201
    project_id = draft.json()["id"]
    assert api_client.get("/api/public/portfolio").json() == []
    image = api_client.post(
        f"/api/admin/portfolio/{project_id}/images",
        headers=ADMIN_ORIGIN,
        files={"file": ("portfolio.png", b"\x89PNG\r\n\x1a\nproject-image", "image/png")},
    )
    assert image.status_code == 201
    assert api_client.get(image.json()["download_url"]).status_code == 200

    published = api_client.patch(
        f"/api/admin/portfolio/{project_id}",
        headers=ADMIN_ORIGIN,
        json={"is_published": True},
    )
    assert published.status_code == 200
    public_project = api_client.get(f"/api/public/portfolio/{published.json()['slug']}")
    assert public_project.status_code == 200
    assert public_project.json()["title"] == "Owner portfolio entry"
    image_url = public_project.json()["images"][0]["download_url"]
    assert image_url.startswith("/api/public/portfolio/")
    assert api_client.get(image_url).status_code == 200

    hidden = api_client.patch(
        f"/api/admin/portfolio/{project_id}",
        headers=ADMIN_ORIGIN,
        json={"is_published": False},
    )
    assert hidden.status_code == 200
    assert api_client.get(f"/api/public/portfolio/{published.json()['slug']}").status_code == 404
    assert api_client.delete(
        f"/api/admin/portfolio/{project_id}",
        headers=ADMIN_ORIGIN,
    ).status_code == 204


def test_expired_database_session_is_rejected(api_client: TestClient) -> None:
    admin_login(api_client)
    with main.SessionLocal.begin() as db:
        session = db.scalar(select(AdminSession))
        assert session is not None
        session.expires_at = utcnow() - timedelta(seconds=1)
    assert api_client.get("/api/admin/dashboard").status_code == 401
