from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from backend.app import main
from backend.app.database import Base, get_db
from backend.app.models import AdminUser, Role
from backend.app.security import hash_password


@pytest.fixture
def api_client(tmp_path, monkeypatch) -> Iterator[TestClient]:
    test_engine = create_engine(
        f"sqlite:///{tmp_path / 'test.db'}",
        connect_args={"check_same_thread": False},
    )
    test_sessions = sessionmaker(bind=test_engine, autoflush=False, expire_on_commit=False)
    monkeypatch.setattr(main, "engine", test_engine)
    monkeypatch.setattr(main, "SessionLocal", test_sessions)
    monkeypatch.setattr(main.settings, "cookie_secure", False)
    monkeypatch.setattr(
        main.settings,
        "frontend_origins",
        "http://localhost:5173,http://testserver",
    )
    monkeypatch.setattr(main.settings, "upload_directory", str(tmp_path / "private_uploads"))

    def override_get_db():
        db = test_sessions()
        try:
            yield db
        finally:
            db.close()

    main.app.dependency_overrides[get_db] = override_get_db
    with TestClient(main.app) as client:
        with test_sessions.begin() as db:
            admin_role = db.scalar(select(Role).where(Role.slug == "admin"))
            assert admin_role is not None
            db.add(AdminUser(
                email="owner@example.test",
                password_hash=hash_password("safe-passphrase-2026"),
                role_id=admin_role.id,
            ))
        yield client
    main.app.dependency_overrides.clear()
    test_engine.dispose()


def admin_login(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login",
        json={"email": "owner@example.test", "password": "safe-passphrase-2026"},
    )
    assert response.status_code == 200
