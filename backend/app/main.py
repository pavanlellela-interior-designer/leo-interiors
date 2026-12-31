import csv
import hashlib
import io
import logging
import re
import smtplib
import time
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from email.message import EmailMessage
from pathlib import Path
from typing import Annotated, Callable
from uuid import uuid4

from fastapi import BackgroundTasks, Depends, FastAPI, File, HTTPException, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session, joinedload, selectinload

from .config import get_settings
from .database import Base, SessionLocal, engine, get_db
from .models import (
    AdminSession,
    AdminUser,
    AuditLog,
    Client,
    ClientFile,
    ClientNote,
    Designer,
    DesignerPortfolioImage,
    Enquiry,
    FollowUp,
    PasswordReset,
    PortfolioProject,
    PortfolioProjectImage,
    Project,
    ProjectDesigner,
    ProjectImage,
    ProjectPublicPage,
    RateLimitEvent,
    Role,
    StudioProfile,
    StudioService,
    TeamMember,
    utcnow,
)
from .schemas import (
    AdminUserCreate,
    AdminUserOut,
    AdminUserUpdate,
    ClientCreate,
    ClientOut,
    ClientPage,
    ClientUpdate,
    ConvertEnquiry,
    DashboardOut,
    DesignerCreate,
    DesignerOut,
    DesignerPortfolioImageOut,
    DesignerStatsOut,
    DesignerUpdate,
    EnquiryCreate,
    EnquiryOut,
    EnquiryUpdate,
    FileOut,
    FollowUpCreate,
    FollowUpOut,
    FollowUpUpdate,
    ForgotPasswordInput,
    LoginInput,
    NoteCreate,
    NoteOut,
    ProjectCreate,
    ProjectDesignerInput,
    ProjectDesignerOptionOut,
    ProjectDesignerOut,
    ProjectImageOut,
    ProjectOut,
    ProjectUpdate,
    PortfolioProjectCreate,
    PortfolioProjectImageOut,
    PortfolioProjectOut,
    PortfolioProjectUpdate,
    PublicDesignerOut,
    ResetPasswordInput,
    SessionOut,
    StudioProfileOut,
    StudioProfileUpdate,
    StudioServiceCreate,
    StudioServiceOut,
    StudioServiceUpdate,
    TeamMemberCreate,
    TeamMemberOut,
    TeamMemberUpdate,
)
from .security import hash_password, issue_token, token_digest, verify_password

logger = logging.getLogger("leo.api")
settings = get_settings()
DUMMY_PASSWORD_HASH = hash_password("invalid-login-sentinel")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    try:
        initialize_database()
        yield
    finally:
        engine.dispose()


app = FastAPI(
    title="LEO Interior Designer API",
    version="1.0.0",
    lifespan=lifespan,
    docs_url=None if settings.app_env == "production" else "/docs",
    redoc_url=None if settings.app_env == "production" else "/redoc",
    openapi_url=None if settings.app_env == "production" else "/openapi.json",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type"],
)

STAFF_PERMISSIONS = [
    "clients.read", "clients.write", "enquiries.read", "enquiries.write",
    "projects.read", "projects.write", "followups.read", "followups.write",
    "files.read", "files.write", "reports.read", "team.read",
]
ALLOWED_PROJECT_STATUSES = {"Planning", "Design Phase", "Approval Pending", "In Progress", "On Hold", "Completed"}
IMAGE_SIGNATURES = {
    "image/jpeg": (".jpg", ".jpeg", b"\xff\xd8\xff"),
    "image/png": (".png", b"\x89PNG\r\n\x1a\n"),
    "image/webp": (".webp", b"RIFF"),
}
CLIENT_FILE_TYPES = {
    **IMAGE_SIGNATURES,
    "application/pdf": (".pdf", b"%PDF-"),
}


def initialize_database() -> None:
    if settings.should_auto_create_schema:
        Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        if db.scalar(select(Role).where(Role.slug == "admin")) is None:
            db.add(Role(name="Administrator", slug="admin", permissions=["*"]))
        if db.scalar(select(Role).where(Role.slug == "staff")) is None:
            db.add(Role(name="Studio staff", slug="staff", permissions=STAFF_PERMISSIONS))
        profile = db.get(StudioProfile, "owner")
        if profile is None:
            profile = StudioProfile(
                id="owner",
                owner_name="Pavan Lellela",
                brand_name="LEO Interior Designer",
                tagline="Designing Spaces. Defining Lifestyles.",
                hero_headline="Transforming Spaces Into Experiences.",
                hero_description=(
                    "I am Pavan Lellela, an interior designer passionate about creating beautiful, "
                    "functional, and timeless spaces. Explore my portfolio and discover my approach "
                    "to modern interior design."
                ),
                biography=(
                    "I am Pavan Lellela, an interior designer passionate about creating beautiful, "
                    "functional, and timeless spaces. Explore my portfolio and discover my approach "
                    "to modern interior design."
                ),
                experience="[Add your professional experience]",
                philosophy="[Add your design philosophy]",
                design_approach="[Add your design approach]",
            )
            db.add(profile)
            db.flush()
        if not profile.services_seeded:
            service_titles = (
                "Residential Interior Design",
                "Luxury Home Interiors",
                "Modular Kitchen Design",
                "Bedroom Design",
                "Living Room Design",
                "Commercial Interior Design",
                "Space Planning",
                "3D Interior Visualization",
                "Interior Design Consultation",
            )
            db.add_all(
                StudioService(title=title, description="", display_order=index)
                for index, title in enumerate(service_titles)
            )
            profile.services_seeded = True
        db.commit()


@app.middleware("http")
async def protect_cookie_mutations(request: Request, call_next):
    started_at = time.perf_counter()
    cookie_mutation = (
        request.url.path.startswith("/api/admin/")
        or request.url.path == "/api/auth/logout"
    )
    if (
        cookie_mutation
        and request.method not in {"GET", "HEAD", "OPTIONS"}
        and request.cookies.get(settings.cookie_name)
    ):
        origin = request.headers.get("origin")
        if origin not in settings.allowed_origins:
            response = Response(status_code=403, content="Request origin is not allowed.")
        else:
            response = await call_next(request)
    else:
        response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    if settings.cookie_secure:
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    logger.info(
        "request method=%s path=%s status=%s duration_ms=%.2f",
        request.method,
        request.url.path,
        response.status_code,
        (time.perf_counter() - started_at) * 1000,
    )
    return response


@app.exception_handler(Exception)
async def unexpected_error_handler(request: Request, error: Exception) -> JSONResponse:
    logger.exception(
        "unhandled request error method=%s path=%s",
        request.method,
        request.url.path,
        exc_info=error,
    )
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected server error occurred."},
    )


def _client_ip(request: Request) -> str:
    address = request.client.host if request.client else "unknown"
    return hashlib.sha256(address.encode("utf-8")).hexdigest()[:32]


def _rate_limit(db: Session, bucket: str, limit: int, minutes: int) -> None:
    now = utcnow()
    cutoff = now - timedelta(minutes=minutes)
    db.query(RateLimitEvent).filter(RateLimitEvent.occurred_at < now - timedelta(days=1)).delete()
    count = db.scalar(
        select(func.count()).select_from(RateLimitEvent).where(
            RateLimitEvent.bucket == bucket,
            RateLimitEvent.occurred_at >= cutoff,
        )
    ) or 0
    if count >= limit:
        db.commit()
        raise HTTPException(status_code=429, detail="Too many requests. Please try again later.")
    db.add(RateLimitEvent(bucket=bucket, occurred_at=now))
    db.commit()


def _audit(
    db: Session,
    admin: AdminUser | None,
    action: str,
    entity_type: str,
    entity_id: str | None,
    details: dict | None = None,
) -> None:
    db.add(AuditLog(
        admin_id=admin.id if admin else None,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details or {},
    ))


def _current_admin(request: Request, db: Session) -> tuple[AdminUser, AdminSession]:
    token = request.cookies.get(settings.cookie_name)
    if not token:
        raise HTTPException(status_code=401, detail="Authentication required.")
    session = db.scalar(
        select(AdminSession)
        .options(joinedload(AdminSession.admin).joinedload(AdminUser.role))
        .where(AdminSession.token_hash == token_digest(token), AdminSession.revoked_at.is_(None))
    )
    if session is None or session.expires_at <= utcnow() or not session.admin.is_active:
        raise HTTPException(status_code=401, detail="Session expired. Please sign in again.")
    if (
        request.method not in {"GET", "HEAD", "OPTIONS"}
        and (
            request.url.path.startswith("/api/admin/")
            or request.url.path == "/api/auth/logout"
        )
        and request.headers.get("origin") not in settings.allowed_origins
    ):
        raise HTTPException(status_code=403, detail="Request origin is not allowed.")
    return session.admin, session


def get_current_admin(
    request: Request,
    db: Annotated[Session, Depends(get_db)],
) -> AdminUser:
    return _current_admin(request, db)[0]


def require_permission(permission: str) -> Callable:
    def dependency(admin: Annotated[AdminUser, Depends(get_current_admin)]) -> AdminUser:
        if "*" not in admin.role.permissions and permission not in admin.role.permissions:
            raise HTTPException(status_code=403, detail="Your role does not allow this action.")
        return admin

    return dependency


def _client_out(client: Client) -> ClientOut:
    result = ClientOut.model_validate(client)
    return result.model_copy(update={
        "assigned_staff_name": client.assigned_staff.name if client.assigned_staff else None,
    })


def _enquiry_out(enquiry: Enquiry) -> EnquiryOut:
    return EnquiryOut.model_validate(enquiry).model_copy(update={
        "client": _client_out(enquiry.client),
        "assigned_staff_name": enquiry.assigned_staff.name if enquiry.assigned_staff else None,
    })


def _project_out(project: Project) -> ProjectOut:
    designers = [
        ProjectDesignerOut(
            designer_id=assignment.designer.id,
            slug=assignment.designer.slug,
            name=assignment.designer.name,
            designation=assignment.designer.designation,
            photo_url=(
                f"/api/admin/projects/designers/{assignment.designer.id}/photo"
                if assignment.designer.profile_photo_storage_name else None
            ),
            responsibility=assignment.responsibility,
            is_active=assignment.designer.is_active,
            is_public=assignment.designer.is_public,
        )
        for assignment in sorted(
            project.designer_assignments, key=lambda item: item.designer.name.casefold()
        )
    ]
    return ProjectOut.model_validate(project).model_copy(update={
        "client_name": project.client.name,
        "public_slug": project.public_page.slug if project.public_page else None,
        "designers": designers,
    })


def _portfolio_image_out(
    image: DesignerPortfolioImage,
    url: str,
) -> DesignerPortfolioImageOut:
    return DesignerPortfolioImageOut(
        id=image.id,
        file_name=image.file_name,
        content_type=image.content_type,
        size_bytes=image.size_bytes,
        created_at=image.created_at,
        download_url=url,
    )


def _designer_out(designer: Designer) -> DesignerOut:
    assignments = designer.project_assignments
    active_statuses = {"Planning", "Design Phase", "Approval Pending", "In Progress"}
    return DesignerOut(
        id=designer.id,
        slug=designer.slug,
        name=designer.name,
        designation=designer.designation,
        experience_years=designer.experience_years,
        specialization=designer.specialization,
        bio=designer.bio,
        philosophy=designer.philosophy,
        email=designer.email,
        phone=designer.phone,
        instagram_url=designer.instagram_url,
        linkedin_url=designer.linkedin_url,
        profile_photo_url=(
            f"/api/admin/designers/{designer.id}/photo"
            if designer.profile_photo_storage_name else None
        ),
        is_active=designer.is_active,
        is_public=designer.is_public,
        created_at=designer.created_at,
        portfolio_images=[
            _portfolio_image_out(image, f"/api/admin/designers/{designer.id}/portfolio-images/{image.id}")
            for image in sorted(designer.portfolio_images, key=lambda item: item.created_at, reverse=True)
        ],
        projects_count=len(assignments),
        active_projects_count=sum(item.project.status in active_statuses for item in assignments),
        completed_projects_count=sum(item.project.status == "Completed" for item in assignments),
    )


def _public_designer_out(designer: Designer) -> PublicDesignerOut:
    return PublicDesignerOut(
        slug=designer.slug,
        name=designer.name,
        designation=designer.designation,
        experience_years=designer.experience_years,
        specialization=designer.specialization,
        bio=designer.bio,
        philosophy=designer.philosophy,
        instagram_url=designer.instagram_url,
        linkedin_url=designer.linkedin_url,
        profile_photo_url=(
            f"/api/public/designers/{designer.slug}/photo"
            if designer.profile_photo_storage_name else None
        ),
        portfolio_images=[
            _portfolio_image_out(
                image, f"/api/public/designers/{designer.slug}/portfolio-images/{image.id}"
            )
            for image in sorted(designer.portfolio_images, key=lambda item: item.created_at, reverse=True)
        ],
    )


def _set_project_public_slug(db: Session, project: Project, slug: str | None) -> None:
    if slug is None:
        project.public_page = None
        return
    existing = db.scalar(
        select(ProjectPublicPage).where(
            ProjectPublicPage.slug == slug, ProjectPublicPage.project_id != project.id
        )
    )
    if existing is not None:
        raise HTTPException(status_code=409, detail="This public project page is already linked to another project.")
    if project.public_page is None:
        project.public_page = ProjectPublicPage(slug=slug)
    else:
        project.public_page.slug = slug


def _set_project_designers(
    db: Session,
    project: Project,
    assignments: list[ProjectDesignerInput],
) -> None:
    designers = {
        item.id: item
        for item in db.scalars(
            select(Designer).where(Designer.id.in_([item.designer_id for item in assignments]))
        ).all()
    } if assignments else {}
    if len(designers) != len(assignments):
        raise HTTPException(status_code=422, detail="One or more selected designers were not found.")
    project.designer_assignments = [
        ProjectDesigner(
            designer=designers[item.designer_id],
            responsibility=item.responsibility.strip(),
        )
        for item in assignments
    ]


def _designer_or_404(db: Session, designer_id: str) -> Designer:
    designer = db.get(Designer, designer_id)
    if designer is None:
        raise HTTPException(status_code=404, detail="Designer was not found.")
    return designer


def _public_designer_or_404(db: Session, slug: str) -> Designer:
    designer = db.scalar(
        select(Designer).where(
            Designer.slug == slug, Designer.is_active.is_(True), Designer.is_public.is_(True)
        )
    )
    if designer is None:
        raise HTTPException(status_code=404, detail="Designer profile was not found.")
    return designer


def _designer_slug(name: str) -> str:
    slug = re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", name.lower())).strip("-")
    return slug or "designer"


def _profile_or_404(db: Session) -> StudioProfile:
    profile = db.get(StudioProfile, "owner")
    if profile is None:
        raise HTTPException(status_code=404, detail="Portfolio owner profile was not found.")
    return profile


def _profile_out(profile: StudioProfile) -> StudioProfileOut:
    return StudioProfileOut(
        owner_name=profile.owner_name,
        brand_name=profile.brand_name,
        tagline=profile.tagline,
        hero_headline=profile.hero_headline,
        hero_description=profile.hero_description,
        biography=profile.biography,
        experience=profile.experience,
        philosophy=profile.philosophy,
        skills=profile.skills,
        design_approach=profile.design_approach,
        location=profile.location,
        phone=profile.phone,
        email=profile.email,
        whatsapp=profile.whatsapp,
        instagram_url=profile.instagram_url,
        linkedin_url=profile.linkedin_url,
        photo_url=(
            f"/api/public/profile/photo?v={profile.updated_at.timestamp()}"
            if profile.photo_storage_name else None
        ),
        updated_at=profile.updated_at,
    )


def _service_out(service: StudioService) -> StudioServiceOut:
    return StudioServiceOut.model_validate(service)


def _portfolio_project_out(project: PortfolioProject, *, public: bool = False) -> PortfolioProjectOut:
    base = f"/api/public/portfolio/{project.slug}" if public else f"/api/admin/portfolio/{project.id}"
    return PortfolioProjectOut(
        id=project.id,
        slug=project.slug,
        title=project.title,
        category=project.category,
        location=project.location,
        design_style=project.design_style,
        completion_year=project.completion_year,
        area=project.area,
        duration=project.duration,
        description=project.description,
        design_concept=project.design_concept,
        materials=project.materials,
        is_featured=project.is_featured,
        is_published=project.is_published,
        display_order=project.display_order,
        images=[
            PortfolioProjectImageOut(
                id=image.id,
                file_name=image.file_name,
                content_type=image.content_type,
                size_bytes=image.size_bytes,
                display_order=image.display_order,
                created_at=image.created_at,
                download_url=f"{base}/images/{image.id}",
            )
            for image in sorted(project.images, key=lambda item: (item.display_order, item.created_at))
        ],
        created_at=project.created_at,
        updated_at=project.updated_at,
    )


def _portfolio_project_or_404(db: Session, project_id: str) -> PortfolioProject:
    project = db.scalar(
        select(PortfolioProject)
        .options(selectinload(PortfolioProject.images))
        .where(PortfolioProject.id == project_id)
    )
    if project is None:
        raise HTTPException(status_code=404, detail="Portfolio project was not found.")
    return project


def _public_portfolio_project_or_404(db: Session, slug: str) -> PortfolioProject:
    project = db.scalar(
        select(PortfolioProject)
        .options(selectinload(PortfolioProject.images))
        .where(PortfolioProject.slug == slug, PortfolioProject.is_published.is_(True))
    )
    if project is None:
        raise HTTPException(status_code=404, detail="Portfolio project was not found.")
    return project


def _portfolio_slug(db: Session, title: str, exclude_id: str | None = None) -> str:
    base = re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", title.lower())).strip("-") or "project"
    candidate = base
    suffix = 2
    while db.scalar(
        select(PortfolioProject.id).where(
            PortfolioProject.slug == candidate,
            PortfolioProject.id != exclude_id if exclude_id else True,
        )
    ) is not None:
        candidate = f"{base}-{suffix}"
        suffix += 1
    return candidate


def _follow_up_out(item: FollowUp) -> FollowUpOut:
    return FollowUpOut.model_validate(item).model_copy(update={"client_name": item.client.name})


def _staff_or_404(db: Session, staff_id: str | None) -> TeamMember | None:
    if staff_id is None:
        return None
    staff = db.get(TeamMember, staff_id)
    if staff is None or not staff.is_active:
        raise HTTPException(status_code=422, detail="Assigned staff member does not exist or is inactive.")
    return staff


def _client_or_404(db: Session, client_id: str) -> Client:
    client = db.scalar(
        select(Client).options(joinedload(Client.assigned_staff)).where(Client.id == client_id)
    )
    if client is None:
        raise HTTPException(status_code=404, detail="Client was not found.")
    return client


def _enquiry_or_404(db: Session, enquiry_id: str) -> Enquiry:
    enquiry = db.scalar(
        select(Enquiry)
        .options(joinedload(Enquiry.client).joinedload(Client.assigned_staff), joinedload(Enquiry.assigned_staff))
        .where(Enquiry.id == enquiry_id)
    )
    if enquiry is None:
        raise HTTPException(status_code=404, detail="Enquiry was not found.")
    return enquiry


def _project_or_404(db: Session, project_id: str) -> Project:
    project = db.scalar(
        select(Project).options(joinedload(Project.client)).where(Project.id == project_id)
    )
    if project is None:
        raise HTTPException(status_code=404, detail="Project was not found.")
    return project


def _upload_root() -> Path:
    root = Path(settings.upload_directory).resolve()
    root.mkdir(parents=True, exist_ok=True)
    return root


def _safe_upload_bytes(upload: UploadFile, content: bytes, allowed: dict) -> str:
    content_type = (upload.content_type or "").lower()
    signature = allowed.get(content_type)
    suffix = Path(upload.filename or "").suffix.lower()
    if signature is None or suffix not in signature[:-1]:
        raise HTTPException(status_code=415, detail="This file type is not allowed.")
    magic = signature[-1]
    matches = content.startswith(magic)
    if content_type == "image/webp":
        matches = len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP"
    if not matches:
        raise HTTPException(status_code=415, detail="The uploaded file content does not match its type.")
    if not content or len(content) > settings.max_upload_bytes:
        raise HTTPException(status_code=413, detail="Files must be between 1 byte and 10 MB.")
    return content_type


def _store_upload(upload: UploadFile, content: bytes) -> tuple[str, str, int]:
    storage_name = f"{issue_token().replace('-', '')}{Path(upload.filename or '').suffix.lower()}"
    (_upload_root() / storage_name).write_bytes(content)
    safe_name = (upload.filename or "upload").replace("\\", "/").rsplit("/", 1)[-1].replace("\x00", "")[:255]
    return storage_name, safe_name, len(content)


def _csv_cell(value: object) -> str:
    text = "" if value is None else str(value)
    if text.lstrip(" \t\r\n").startswith(("=", "+", "-", "@")):
        return "'" + text
    return text


def _csv_response(filename: str, headers: list[str], rows: list[list[object]]) -> StreamingResponse:
    buffer = io.StringIO(newline="")
    writer = csv.writer(buffer)
    writer.writerow(headers)
    writer.writerows([_csv_cell(value) for value in row] for row in rows)
    buffer.seek(0)
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def _send_password_reset(email: str, token: str) -> None:
    if not settings.smtp_host or not settings.smtp_from_email:
        logger.error("Password reset email not sent: configure SMTP_HOST and SMTP_FROM_EMAIL.")
        return
    reset_link = f"{settings.public_site_url}/admin/reset-password?token={token}"
    message = EmailMessage()
    message["Subject"] = "Reset your LEO Interior Designer admin password"
    message["From"] = settings.smtp_from_email
    message["To"] = email
    message.set_content(
        "A password reset was requested for your LEO Interior Designer admin account.\n\n"
        f"Use this one-time link within 30 minutes: {reset_link}\n\n"
        "If you did not request this, you can ignore this message."
    )
    with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10) as smtp:
        smtp.starttls()
        if settings.smtp_username and settings.smtp_password:
            smtp.login(settings.smtp_username, settings.smtp_password)
        smtp.send_message(message)


@app.get("/api/health")
def health() -> dict[str, str]:
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
    except SQLAlchemyError as error:
        logger.exception("health check database probe failed", exc_info=error)
        raise HTTPException(status_code=503, detail="Service unavailable.") from error
    return {"status": "ok", "database": "ok"}


@app.post("/api/auth/login", response_model=SessionOut)
def login(
    payload: LoginInput,
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
) -> SessionOut:
    _rate_limit(db, f"login:{_client_ip(request)}", 10, 15)
    admin = db.scalar(
        select(AdminUser).options(joinedload(AdminUser.role)).where(AdminUser.email == payload.email)
    )
    password_hash = admin.password_hash if admin else DUMMY_PASSWORD_HASH
    valid_password = verify_password(password_hash, payload.password)
    if admin is None or not valid_password or not admin.is_active:
        raise HTTPException(status_code=401, detail="Email or password is incorrect.")
    raw_token = issue_token()
    db.add(AdminSession(
        token_hash=token_digest(raw_token),
        admin_id=admin.id,
        expires_at=utcnow() + timedelta(hours=settings.session_ttl_hours),
    ))
    _audit(db, admin, "login", "admin", admin.id)
    db.commit()
    response.set_cookie(
        key=settings.cookie_name,
        value=raw_token,
        max_age=settings.session_ttl_hours * 3600,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path="/api",
    )
    return SessionOut(id=admin.id, email=admin.email, role=admin.role.slug, permissions=admin.role.permissions)


@app.get("/api/auth/me", response_model=SessionOut)
def who_am_i(admin: Annotated[AdminUser, Depends(get_current_admin)]) -> SessionOut:
    return SessionOut(id=admin.id, email=admin.email, role=admin.role.slug, permissions=admin.role.permissions)


@app.post("/api/auth/logout", status_code=204)
def logout(request: Request, response: Response, db: Annotated[Session, Depends(get_db)]) -> Response:
    admin, session = _current_admin(request, db)
    session.revoked_at = utcnow()
    _audit(db, admin, "logout", "admin", admin.id)
    db.commit()
    response.delete_cookie(
        settings.cookie_name,
        path="/api",
        secure=settings.cookie_secure,
        httponly=True,
        samesite=settings.cookie_samesite,
    )
    response.status_code = 204
    return response


@app.post("/api/auth/forgot-password", status_code=202)
def forgot_password(
    payload: ForgotPasswordInput,
    request: Request,
    background_tasks: BackgroundTasks,
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, str]:
    _rate_limit(db, f"reset:{_client_ip(request)}", 5, 60)
    admin = db.scalar(select(AdminUser).where(AdminUser.email == payload.email, AdminUser.is_active.is_(True)))
    if admin:
        raw_token = issue_token()
        db.query(PasswordReset).filter(
            PasswordReset.admin_id == admin.id,
            PasswordReset.used_at.is_(None),
        ).update({"used_at": utcnow()})
        db.add(PasswordReset(
            token_hash=token_digest(raw_token),
            admin_id=admin.id,
            expires_at=utcnow() + timedelta(minutes=30),
        ))
        _audit(db, admin, "password_reset_requested", "admin", admin.id)
        db.commit()
        background_tasks.add_task(_send_password_reset, admin.email, raw_token)
    return {"message": "If that account exists, password reset instructions will be sent."}


@app.post("/api/auth/reset-password")
def reset_password(
    payload: ResetPasswordInput,
    request: Request,
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, str]:
    _rate_limit(db, f"password-reset:{_client_ip(request)}", 10, 60)
    reset = db.scalar(
        select(PasswordReset)
        .options(joinedload(PasswordReset.admin))
        .where(PasswordReset.token_hash == token_digest(payload.token), PasswordReset.used_at.is_(None))
    )
    if reset is None or reset.expires_at <= utcnow():
        raise HTTPException(status_code=400, detail="This password reset link is invalid or expired.")
    reset.used_at = utcnow()
    reset.admin.password_hash = hash_password(payload.password)
    db.query(AdminSession).filter(
        AdminSession.admin_id == reset.admin_id,
        AdminSession.revoked_at.is_(None),
    ).update({"revoked_at": utcnow()})
    _audit(db, reset.admin, "password_reset_completed", "admin", reset.admin_id)
    db.commit()
    return {"message": "Password updated. Sign in with your new password."}


@app.post("/api/enquiries", status_code=201)
def public_enquiry(
    payload: EnquiryCreate,
    request: Request,
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, str]:
    _rate_limit(db, f"enquiry:{_client_ip(request)}", 5, 60)
    if payload.website:
        return {"message": "Enquiry received."}
    client = Client(
        name=payload.name,
        email=payload.email,
        phone=payload.phone,
        whatsapp=payload.whatsapp or payload.phone,
        space_type=payload.space_type,
        property_location=payload.property_location,
        property_type=payload.property_type,
        budget_estimate=payload.budget_estimate,
        preferred_style=payload.preferred_style,
        message=payload.message,
        source="website",
        status="Lead",
    )
    db.add(client)
    db.flush()
    enquiry = Enquiry(client_id=client.id, consent_at=utcnow(), status="New")
    db.add(enquiry)
    db.flush()
    _audit(db, None, "created", "enquiry", enquiry.id, {"source": "website"})
    db.commit()
    return {"message": "Enquiry received."}


@app.get("/api/public/profile", response_model=StudioProfileOut)
def public_profile(db: Annotated[Session, Depends(get_db)]) -> StudioProfileOut:
    return _profile_out(_profile_or_404(db))


@app.get("/api/public/profile/photo")
def public_profile_photo(db: Annotated[Session, Depends(get_db)]) -> FileResponse:
    profile = _profile_or_404(db)
    if not profile.photo_storage_name or not profile.photo_content_type:
        raise HTTPException(status_code=404, detail="Profile photograph was not found.")
    path = _upload_root() / profile.photo_storage_name
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Profile photograph file is missing.")
    return FileResponse(path, media_type=profile.photo_content_type, headers={"Cache-Control": "public, max-age=3600"})


@app.get("/api/public/services", response_model=list[StudioServiceOut])
def public_services(db: Annotated[Session, Depends(get_db)]) -> list[StudioServiceOut]:
    services = db.scalars(
        select(StudioService)
        .where(StudioService.is_active.is_(True))
        .order_by(StudioService.display_order, StudioService.title)
    ).all()
    return [_service_out(service) for service in services]


@app.get("/api/public/portfolio", response_model=list[PortfolioProjectOut])
def public_portfolio(db: Annotated[Session, Depends(get_db)]) -> list[PortfolioProjectOut]:
    projects = db.scalars(
        select(PortfolioProject)
        .options(selectinload(PortfolioProject.images))
        .where(PortfolioProject.is_published.is_(True))
        .order_by(PortfolioProject.display_order, PortfolioProject.created_at.desc())
    ).all()
    return [_portfolio_project_out(project, public=True) for project in projects]


@app.get("/api/public/portfolio/{slug}", response_model=PortfolioProjectOut)
def public_portfolio_project(
    slug: str,
    db: Annotated[Session, Depends(get_db)],
) -> PortfolioProjectOut:
    return _portfolio_project_out(_public_portfolio_project_or_404(db, slug), public=True)


@app.get("/api/public/portfolio/{slug}/images/{image_id}")
def public_portfolio_image(
    slug: str,
    image_id: str,
    db: Annotated[Session, Depends(get_db)],
) -> FileResponse:
    project = _public_portfolio_project_or_404(db, slug)
    image = next((item for item in project.images if item.id == image_id), None)
    if image is None:
        raise HTTPException(status_code=404, detail="Portfolio image was not found.")
    path = _upload_root() / image.storage_name
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Portfolio image file is missing.")
    return FileResponse(path, media_type=image.content_type, headers={"Cache-Control": "public, max-age=3600"})


@app.get("/api/public/designers", response_model=list[PublicDesignerOut])
def public_designers(db: Annotated[Session, Depends(get_db)]) -> list[PublicDesignerOut]:
    designers = db.scalars(
        select(Designer)
        .options(selectinload(Designer.portfolio_images))
        .where(Designer.is_active.is_(True), Designer.is_public.is_(True))
        .order_by(Designer.name)
    ).all()
    return [_public_designer_out(item) for item in designers]


@app.get("/api/public/designers/{slug}", response_model=PublicDesignerOut)
def public_designer(slug: str, db: Annotated[Session, Depends(get_db)]) -> PublicDesignerOut:
    designer = db.scalar(
        select(Designer)
        .options(selectinload(Designer.portfolio_images))
        .where(Designer.slug == slug, Designer.is_active.is_(True), Designer.is_public.is_(True))
    )
    if designer is None:
        raise HTTPException(status_code=404, detail="Designer profile was not found.")
    return _public_designer_out(designer)


@app.get("/api/public/designers/{slug}/photo")
def public_designer_photo(slug: str, db: Annotated[Session, Depends(get_db)]) -> FileResponse:
    designer = _public_designer_or_404(db, slug)
    if not designer.profile_photo_storage_name or not designer.profile_photo_content_type:
        raise HTTPException(status_code=404, detail="Designer photograph was not found.")
    path = _upload_root() / designer.profile_photo_storage_name
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Designer photograph file is missing.")
    return FileResponse(path, media_type=designer.profile_photo_content_type, headers={"Cache-Control": "no-store"})


@app.get("/api/public/designers/{slug}/portfolio-images/{image_id}")
def public_designer_portfolio_image(
    slug: str,
    image_id: str,
    db: Annotated[Session, Depends(get_db)],
) -> FileResponse:
    designer = _public_designer_or_404(db, slug)
    image = db.scalar(
        select(DesignerPortfolioImage).where(
            DesignerPortfolioImage.id == image_id,
            DesignerPortfolioImage.designer_id == designer.id,
        )
    )
    if image is None:
        raise HTTPException(status_code=404, detail="Designer portfolio image was not found.")
    path = _upload_root() / image.storage_name
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Designer portfolio image file is missing.")
    return FileResponse(path, media_type=image.content_type, headers={"Cache-Control": "no-store"})


@app.get("/api/public/projects/{slug}/designers", response_model=list[PublicDesignerOut])
def public_project_designers(
    slug: str,
    db: Annotated[Session, Depends(get_db)],
) -> list[PublicDesignerOut]:
    project = db.scalar(
        select(Project)
        .join(ProjectPublicPage, ProjectPublicPage.project_id == Project.id)
        .options(selectinload(Project.designer_assignments).joinedload(ProjectDesigner.designer))
        .where(ProjectPublicPage.slug == slug)
    )
    if project is None:
        return []
    return [
        _public_designer_out(assignment.designer)
        for assignment in sorted(
            project.designer_assignments, key=lambda item: item.designer.name.casefold()
        )
        if assignment.designer.is_active and assignment.designer.is_public
    ]


@app.get("/api/admin/profile", response_model=StudioProfileOut)
def admin_profile(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("profile.read"))],
) -> StudioProfileOut:
    return _profile_out(_profile_or_404(db))


@app.patch("/api/admin/profile", response_model=StudioProfileOut)
def update_admin_profile(
    payload: StudioProfileUpdate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("profile.write"))],
) -> StudioProfileOut:
    profile = _profile_or_404(db)
    changes = payload.model_dump(exclude_unset=True)
    for key, value in changes.items():
        setattr(profile, key, value)
    _audit(db, admin, "updated", "studio_profile", profile.id, {"fields": list(changes)})
    db.commit()
    return _profile_out(_profile_or_404(db))


@app.post("/api/admin/profile/photo", response_model=StudioProfileOut)
async def upload_admin_profile_photo(
    file: Annotated[UploadFile, File()],
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("profile.write"))],
) -> StudioProfileOut:
    profile = _profile_or_404(db)
    content = await file.read(settings.max_upload_bytes + 1)
    content_type = _safe_upload_bytes(file, content, IMAGE_SIGNATURES)
    storage_name, _file_name, size = _store_upload(file, content)
    previous_storage_name = profile.photo_storage_name
    profile.photo_storage_name = storage_name
    profile.photo_content_type = content_type
    profile.photo_size_bytes = size
    _audit(db, admin, "uploaded", "studio_profile_photo", profile.id)
    db.commit()
    if previous_storage_name:
        (_upload_root() / previous_storage_name).unlink(missing_ok=True)
    return _profile_out(_profile_or_404(db))


@app.delete("/api/admin/profile/photo", status_code=204)
def delete_admin_profile_photo(
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("profile.write"))],
) -> Response:
    profile = _profile_or_404(db)
    storage_name = profile.photo_storage_name
    profile.photo_storage_name = None
    profile.photo_content_type = None
    profile.photo_size_bytes = None
    _audit(db, admin, "deleted", "studio_profile_photo", profile.id)
    db.commit()
    if storage_name:
        (_upload_root() / storage_name).unlink(missing_ok=True)
    return Response(status_code=204)


@app.get("/api/admin/services", response_model=list[StudioServiceOut])
def admin_services(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("services.read"))],
) -> list[StudioServiceOut]:
    services = db.scalars(
        select(StudioService).order_by(StudioService.display_order, StudioService.title)
    ).all()
    return [_service_out(service) for service in services]


@app.post("/api/admin/services", response_model=StudioServiceOut, status_code=201)
def create_admin_service(
    payload: StudioServiceCreate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("services.write"))],
) -> StudioServiceOut:
    service = StudioService(**payload.model_dump())
    db.add(service)
    db.flush()
    _audit(db, admin, "created", "studio_service", service.id)
    db.commit()
    db.refresh(service)
    return _service_out(service)


@app.patch("/api/admin/services/{service_id}", response_model=StudioServiceOut)
def update_admin_service(
    service_id: str,
    payload: StudioServiceUpdate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("services.write"))],
) -> StudioServiceOut:
    service = db.get(StudioService, service_id)
    if service is None:
        raise HTTPException(status_code=404, detail="Service was not found.")
    changes = payload.model_dump(exclude_unset=True)
    for key, value in changes.items():
        setattr(service, key, value)
    _audit(db, admin, "updated", "studio_service", service.id, {"fields": list(changes)})
    db.commit()
    db.refresh(service)
    return _service_out(service)


@app.delete("/api/admin/services/{service_id}", status_code=204)
def delete_admin_service(
    service_id: str,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("services.write"))],
) -> Response:
    service = db.get(StudioService, service_id)
    if service is None:
        raise HTTPException(status_code=404, detail="Service was not found.")
    _audit(db, admin, "deleted", "studio_service", service.id)
    db.delete(service)
    db.commit()
    return Response(status_code=204)


@app.get("/api/admin/portfolio", response_model=list[PortfolioProjectOut])
def admin_portfolio(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("portfolio.read"))],
) -> list[PortfolioProjectOut]:
    projects = db.scalars(
        select(PortfolioProject)
        .options(selectinload(PortfolioProject.images))
        .order_by(PortfolioProject.display_order, PortfolioProject.created_at.desc())
    ).all()
    return [_portfolio_project_out(project) for project in projects]


@app.post("/api/admin/portfolio", response_model=PortfolioProjectOut, status_code=201)
def create_admin_portfolio_project(
    payload: PortfolioProjectCreate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("portfolio.write"))],
) -> PortfolioProjectOut:
    data = payload.model_dump()
    project = PortfolioProject(**data, slug=_portfolio_slug(db, data["title"]))
    db.add(project)
    db.flush()
    _audit(db, admin, "created", "portfolio_project", project.id, {"slug": project.slug})
    db.commit()
    return _portfolio_project_out(_portfolio_project_or_404(db, project.id))


@app.get("/api/admin/portfolio/{project_id}", response_model=PortfolioProjectOut)
def get_admin_portfolio_project(
    project_id: str,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("portfolio.read"))],
) -> PortfolioProjectOut:
    return _portfolio_project_out(_portfolio_project_or_404(db, project_id))


@app.patch("/api/admin/portfolio/{project_id}", response_model=PortfolioProjectOut)
def update_admin_portfolio_project(
    project_id: str,
    payload: PortfolioProjectUpdate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("portfolio.write"))],
) -> PortfolioProjectOut:
    project = _portfolio_project_or_404(db, project_id)
    changes = payload.model_dump(exclude_unset=True)
    for key, value in changes.items():
        setattr(project, key, value)
    _audit(db, admin, "updated", "portfolio_project", project.id, {"fields": list(changes)})
    db.commit()
    return _portfolio_project_out(_portfolio_project_or_404(db, project.id))


@app.delete("/api/admin/portfolio/{project_id}", status_code=204)
def delete_admin_portfolio_project(
    project_id: str,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("portfolio.write"))],
) -> Response:
    project = _portfolio_project_or_404(db, project_id)
    storage_names = [image.storage_name for image in project.images]
    _audit(db, admin, "deleted", "portfolio_project", project.id, {"slug": project.slug})
    db.delete(project)
    db.commit()
    root = _upload_root()
    for storage_name in storage_names:
        (root / storage_name).unlink(missing_ok=True)
    return Response(status_code=204)


@app.post(
    "/api/admin/portfolio/{project_id}/images",
    response_model=PortfolioProjectImageOut,
    status_code=201,
)
async def upload_admin_portfolio_image(
    project_id: str,
    file: Annotated[UploadFile, File()],
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("portfolio.write"))],
) -> PortfolioProjectImageOut:
    project = _portfolio_project_or_404(db, project_id)
    content = await file.read(settings.max_upload_bytes + 1)
    content_type = _safe_upload_bytes(file, content, IMAGE_SIGNATURES)
    storage_name, file_name, size = _store_upload(file, content)
    image = PortfolioProjectImage(
        project_id=project_id,
        file_name=file_name,
        storage_name=storage_name,
        content_type=content_type,
        size_bytes=size,
        display_order=max((item.display_order for item in project.images), default=-1) + 1,
    )
    db.add(image)
    db.flush()
    _audit(db, admin, "uploaded", "portfolio_project_image", image.id, {"project_id": project_id})
    db.commit()
    db.refresh(image)
    return PortfolioProjectImageOut(
        id=image.id,
        file_name=image.file_name,
        content_type=image.content_type,
        size_bytes=image.size_bytes,
        display_order=image.display_order,
        created_at=image.created_at,
        download_url=f"/api/admin/portfolio/{project_id}/images/{image.id}",
    )


@app.get("/api/admin/portfolio/{project_id}/images/{image_id}")
def download_admin_portfolio_image(
    project_id: str,
    image_id: str,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("portfolio.read"))],
) -> FileResponse:
    image = db.scalar(
        select(PortfolioProjectImage).where(
            PortfolioProjectImage.id == image_id,
            PortfolioProjectImage.project_id == project_id,
        )
    )
    if image is None:
        raise HTTPException(status_code=404, detail="Portfolio image was not found.")
    path = _upload_root() / image.storage_name
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Portfolio image file is missing.")
    return FileResponse(path, media_type=image.content_type, headers={"Cache-Control": "no-store"})


@app.delete("/api/admin/portfolio/{project_id}/images/{image_id}", status_code=204)
def delete_admin_portfolio_image(
    project_id: str,
    image_id: str,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("portfolio.write"))],
) -> Response:
    image = db.scalar(
        select(PortfolioProjectImage).where(
            PortfolioProjectImage.id == image_id,
            PortfolioProjectImage.project_id == project_id,
        )
    )
    if image is None:
        raise HTTPException(status_code=404, detail="Portfolio image was not found.")
    storage_name = image.storage_name
    _audit(db, admin, "deleted", "portfolio_project_image", image.id, {"project_id": project_id})
    db.delete(image)
    db.commit()
    (_upload_root() / storage_name).unlink(missing_ok=True)
    return Response(status_code=204)


@app.get("/api/admin/dashboard", response_model=DashboardOut)
def dashboard(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("enquiries.read"))],
) -> DashboardOut:
    all_clients = db.scalar(select(func.count()).select_from(Client)) or 0
    new_enquiries = db.scalar(select(func.count()).select_from(Enquiry).where(Enquiry.status == "New")) or 0
    pending = db.scalar(
        select(func.count()).select_from(Enquiry).where(Enquiry.status.not_in(("Converted", "Rejected")))
    ) or 0
    contacted = db.scalar(select(func.count()).select_from(Enquiry).where(Enquiry.status == "Contacted")) or 0
    active_projects = db.scalar(
        select(func.count()).select_from(Project).where(Project.status != "Completed")
    ) or 0
    completed = db.scalar(select(func.count()).select_from(Project).where(Project.status == "Completed")) or 0
    total_value = db.scalar(select(func.coalesce(func.sum(Project.budget), 0.0))) or 0.0
    portfolio_projects = db.scalar(select(func.count()).select_from(PortfolioProject)) or 0
    published_portfolio_projects = db.scalar(
        select(func.count()).select_from(PortfolioProject).where(PortfolioProject.is_published.is_(True))
    ) or 0
    designer_stats = _designer_stats(db)
    recent_enquiries = db.scalars(
        select(Enquiry)
        .options(joinedload(Enquiry.client).joinedload(Client.assigned_staff), joinedload(Enquiry.assigned_staff))
        .order_by(Enquiry.created_at.desc()).limit(5)
    ).unique().all()
    recent_clients = db.scalars(
        select(Client).options(joinedload(Client.assigned_staff)).order_by(Client.created_at.desc()).limit(5)
    ).unique().all()
    follow_ups = db.scalars(
        select(FollowUp).options(joinedload(FollowUp.client))
        .where(FollowUp.completed_at.is_(None)).order_by(FollowUp.scheduled_at).limit(5)
    ).unique().all()
    projects = db.scalars(
        select(Project).options(joinedload(Project.client)).order_by(Project.updated_at.desc()).limit(5)
    ).unique().all()
    return DashboardOut(
        total_clients=all_clients,
        new_enquiries=new_enquiries,
        pending_enquiries=pending,
        contacted_clients=contacted,
        active_projects=active_projects,
        completed_projects=completed,
        total_estimated_project_value=float(total_value),
        total_designers=designer_stats.total_designers,
        active_designers=designer_stats.active_designers,
        assigned_designer_projects=designer_stats.assigned_projects,
        completed_designer_projects=designer_stats.completed_projects,
        current_designer_workload=designer_stats.current_workload,
        portfolio_projects=portfolio_projects,
        published_portfolio_projects=published_portfolio_projects,
        recent_enquiries=[_enquiry_out(item) for item in recent_enquiries],
        recently_added_clients=[_client_out(item) for item in recent_clients],
        upcoming_follow_ups=[_follow_up_out(item) for item in follow_ups],
        latest_projects=[_project_out(item) for item in projects],
    )


def _designer_stats(db: Session) -> DesignerStatsOut:
    total = db.scalar(select(func.count()).select_from(Designer)) or 0
    active = db.scalar(
        select(func.count()).select_from(Designer).where(Designer.is_active.is_(True))
    ) or 0
    assigned = db.scalar(
        select(func.count(func.distinct(ProjectDesigner.project_id))).select_from(ProjectDesigner)
    ) or 0
    completed = db.scalar(
        select(func.count(func.distinct(ProjectDesigner.project_id)))
        .join(Project, Project.id == ProjectDesigner.project_id)
        .where(Project.status == "Completed")
    ) or 0
    workload = db.scalar(
        select(func.count())
        .select_from(ProjectDesigner)
        .join(Designer, Designer.id == ProjectDesigner.designer_id)
        .join(Project, Project.id == ProjectDesigner.project_id)
        .where(
            Designer.is_active.is_(True),
            Project.status.in_(("Planning", "Design Phase", "Approval Pending", "In Progress")),
        )
    ) or 0
    return DesignerStatsOut(
        total_designers=total,
        active_designers=active,
        assigned_projects=assigned,
        completed_projects=completed,
        current_workload=workload,
    )


@app.get("/api/admin/designers/dashboard", response_model=DesignerStatsOut)
def designer_dashboard(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("designers.read"))],
) -> DesignerStatsOut:
    return _designer_stats(db)


@app.get("/api/admin/designers", response_model=list[DesignerOut])
def list_designers(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("designers.read"))],
) -> list[DesignerOut]:
    designers = db.scalars(
        select(Designer)
        .options(selectinload(Designer.project_assignments).joinedload(ProjectDesigner.project),
                 selectinload(Designer.portfolio_images))
        .order_by(Designer.name)
    ).all()
    return [_designer_out(item) for item in designers]


@app.post("/api/admin/designers", response_model=DesignerOut, status_code=201)
def create_designer(
    payload: DesignerCreate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("designers.write"))],
) -> DesignerOut:
    slug = _designer_slug(payload.name)
    if db.scalar(select(Designer.id).where(Designer.slug == slug)):
        slug = f"{slug}-{uuid4().hex[:8]}"
    designer = Designer(slug=slug, **payload.model_dump())
    db.add(designer)
    db.flush()
    _audit(db, admin, "created", "designer", designer.id, {"slug": designer.slug})
    db.commit()
    return _designer_out(_designer_or_404(db, designer.id))


@app.get("/api/admin/designers/{designer_id}", response_model=DesignerOut)
def get_designer(
    designer_id: str,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("designers.read"))],
) -> DesignerOut:
    designer = db.scalar(
        select(Designer)
        .options(selectinload(Designer.project_assignments).joinedload(ProjectDesigner.project),
                 selectinload(Designer.portfolio_images))
        .where(Designer.id == designer_id)
    )
    if designer is None:
        raise HTTPException(status_code=404, detail="Designer was not found.")
    return _designer_out(designer)


@app.patch("/api/admin/designers/{designer_id}", response_model=DesignerOut)
def update_designer(
    designer_id: str,
    payload: DesignerUpdate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("designers.write"))],
) -> DesignerOut:
    designer = _designer_or_404(db, designer_id)
    changes = payload.model_dump(exclude_unset=True)
    for key, value in changes.items():
        setattr(designer, key, value)
    _audit(db, admin, "updated", "designer", designer.id, {"fields": list(changes)})
    db.commit()
    return _designer_out(_designer_or_404(db, designer.id))


@app.delete("/api/admin/designers/{designer_id}", status_code=204)
def delete_designer(
    designer_id: str,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("designers.write"))],
) -> Response:
    designer = _designer_or_404(db, designer_id)
    if designer.project_assignments:
        raise HTTPException(
            status_code=409,
            detail="Remove this designer from assigned projects before deleting the profile.",
        )
    storage_names = [image.storage_name for image in designer.portfolio_images]
    if designer.profile_photo_storage_name:
        storage_names.append(designer.profile_photo_storage_name)
    _audit(db, admin, "deleted", "designer", designer.id, {"slug": designer.slug})
    db.delete(designer)
    db.commit()
    root = _upload_root()
    for storage_name in storage_names:
        (root / storage_name).unlink(missing_ok=True)
    return Response(status_code=204)


@app.post("/api/admin/designers/{designer_id}/photo", response_model=DesignerOut)
async def upload_designer_photo(
    designer_id: str,
    file: Annotated[UploadFile, File()],
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("designers.write"))],
) -> DesignerOut:
    designer = _designer_or_404(db, designer_id)
    content = await file.read(settings.max_upload_bytes + 1)
    content_type = _safe_upload_bytes(file, content, IMAGE_SIGNATURES)
    storage_name, _file_name, size = _store_upload(file, content)
    previous_storage_name = designer.profile_photo_storage_name
    designer.profile_photo_storage_name = storage_name
    designer.profile_photo_content_type = content_type
    designer.profile_photo_size_bytes = size
    _audit(db, admin, "uploaded", "designer_photo", designer.id)
    db.commit()
    if previous_storage_name:
        (_upload_root() / previous_storage_name).unlink(missing_ok=True)
    return _designer_out(_designer_or_404(db, designer.id))


@app.get("/api/admin/designers/{designer_id}/photo")
def download_designer_photo(
    designer_id: str,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("designers.read"))],
) -> FileResponse:
    designer = _designer_or_404(db, designer_id)
    if not designer.profile_photo_storage_name or not designer.profile_photo_content_type:
        raise HTTPException(status_code=404, detail="Designer photograph was not found.")
    path = _upload_root() / designer.profile_photo_storage_name
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Designer photograph file is missing.")
    return FileResponse(path, media_type=designer.profile_photo_content_type, headers={"Cache-Control": "no-store"})


@app.delete("/api/admin/designers/{designer_id}/photo", status_code=204)
def delete_designer_photo(
    designer_id: str,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("designers.write"))],
) -> Response:
    designer = _designer_or_404(db, designer_id)
    storage_name = designer.profile_photo_storage_name
    designer.profile_photo_storage_name = None
    designer.profile_photo_content_type = None
    designer.profile_photo_size_bytes = None
    _audit(db, admin, "deleted", "designer_photo", designer.id)
    db.commit()
    if storage_name:
        (_upload_root() / storage_name).unlink(missing_ok=True)
    return Response(status_code=204)


@app.post(
    "/api/admin/designers/{designer_id}/portfolio-images",
    response_model=DesignerPortfolioImageOut,
    status_code=201,
)
async def upload_designer_portfolio_image(
    designer_id: str,
    file: Annotated[UploadFile, File()],
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("designers.write"))],
) -> DesignerPortfolioImageOut:
    _designer_or_404(db, designer_id)
    content = await file.read(settings.max_upload_bytes + 1)
    content_type = _safe_upload_bytes(file, content, IMAGE_SIGNATURES)
    storage_name, file_name, size = _store_upload(file, content)
    image = DesignerPortfolioImage(
        designer_id=designer_id,
        file_name=file_name,
        storage_name=storage_name,
        content_type=content_type,
        size_bytes=size,
    )
    db.add(image)
    db.flush()
    _audit(db, admin, "uploaded", "designer_portfolio_image", image.id, {"designer_id": designer_id})
    db.commit()
    db.refresh(image)
    return _portfolio_image_out(image, f"/api/admin/designers/{designer_id}/portfolio-images/{image.id}")


@app.get("/api/admin/designers/{designer_id}/portfolio-images/{image_id}")
def download_designer_portfolio_image(
    designer_id: str,
    image_id: str,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("designers.read"))],
) -> FileResponse:
    image = db.scalar(
        select(DesignerPortfolioImage).where(
            DesignerPortfolioImage.id == image_id,
            DesignerPortfolioImage.designer_id == designer_id,
        )
    )
    if image is None:
        raise HTTPException(status_code=404, detail="Designer portfolio image was not found.")
    path = _upload_root() / image.storage_name
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Designer portfolio image file is missing.")
    return FileResponse(path, media_type=image.content_type)


@app.delete("/api/admin/designers/{designer_id}/portfolio-images/{image_id}", status_code=204)
def delete_designer_portfolio_image(
    designer_id: str,
    image_id: str,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("designers.write"))],
) -> Response:
    image = db.scalar(
        select(DesignerPortfolioImage).where(
            DesignerPortfolioImage.id == image_id,
            DesignerPortfolioImage.designer_id == designer_id,
        )
    )
    if image is None:
        raise HTTPException(status_code=404, detail="Designer portfolio image was not found.")
    storage_name = image.storage_name
    _audit(db, admin, "deleted", "designer_portfolio_image", image.id, {"designer_id": designer_id})
    db.delete(image)
    db.commit()
    (_upload_root() / storage_name).unlink(missing_ok=True)
    return Response(status_code=204)


@app.get("/api/admin/notifications")
def notifications(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("enquiries.read"))],
) -> dict:
    count = db.scalar(
        select(func.count()).select_from(Enquiry).where(Enquiry.status == "New")
    ) or 0
    items = db.scalars(
        select(Enquiry)
        .options(joinedload(Enquiry.client))
        .where(Enquiry.status == "New")
        .order_by(Enquiry.created_at.desc()).limit(10)
    ).unique().all()
    return {"unread_count": count, "new_enquiries": [_enquiry_out(item) for item in items]}


@app.get("/api/admin/clients/export.csv")
def export_clients(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("reports.read"))],
) -> StreamingResponse:
    clients = db.scalars(select(Client).order_by(Client.created_at.desc())).all()
    headers = [
        "Client ID", "Full name", "Email", "Phone", "WhatsApp", "Project type",
        "Property location", "Property type", "Approximate budget", "Preferred style",
        "Project description", "Date of enquiry", "Status", "Assigned staff",
    ]
    rows = [[
        client.id, client.name, client.email, client.phone, client.whatsapp, client.space_type,
        client.property_location, client.property_type, client.budget_estimate, client.preferred_style,
        client.message, client.created_at.isoformat(), client.status,
        client.assigned_staff.name if client.assigned_staff else "",
    ] for client in clients]
    return _csv_response(f"leo-clients-{utcnow():%Y-%m-%d}.csv", headers, rows)


@app.get("/api/admin/clients", response_model=ClientPage)
def list_clients(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("clients.read"))],
    search: str = "",
    status: str | None = None,
    sort: str = "newest",
    offset: int = 0,
    limit: int = 100,
) -> ClientPage:
    query = select(Client).options(joinedload(Client.assigned_staff))
    if search.strip():
        term = f"%{search.strip()}%"
        query = query.where(
            Client.name.ilike(term)
            | Client.email.ilike(term)
            | Client.phone.ilike(term)
            | Client.whatsapp.ilike(term)
        )
    if status:
        query = query.where(Client.status == status)
    if sort not in {"newest", "oldest"}:
        raise HTTPException(status_code=422, detail="Sort must be newest or oldest.")
    order = Client.created_at.desc() if sort == "newest" else Client.created_at.asc()
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    clients = db.scalars(query.order_by(order).offset(offset).limit(min(limit, 100))).unique().all()
    return ClientPage(items=[_client_out(client) for client in clients], total=total)


@app.post("/api/admin/clients", response_model=ClientOut, status_code=201)
def create_client(
    payload: ClientCreate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("clients.write"))],
) -> ClientOut:
    _staff_or_404(db, payload.assigned_staff_id)
    client = Client(**payload.model_dump(), source="manual")
    db.add(client)
    db.flush()
    _audit(db, admin, "created", "client", client.id)
    db.commit()
    return _client_out(_client_or_404(db, client.id))


@app.get("/api/admin/clients/{client_id}", response_model=ClientOut)
def get_client(
    client_id: str,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("clients.read"))],
) -> ClientOut:
    return _client_out(_client_or_404(db, client_id))


@app.patch("/api/admin/clients/{client_id}", response_model=ClientOut)
def update_client(
    client_id: str,
    payload: ClientUpdate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("clients.write"))],
) -> ClientOut:
    client = _client_or_404(db, client_id)
    changes = payload.model_dump(exclude_unset=True)
    if "assigned_staff_id" in changes:
        client.assigned_staff = _staff_or_404(db, changes["assigned_staff_id"])
    for key, value in changes.items():
        setattr(client, key, value.strip() if isinstance(value, str) else value)
    if not client.email and not client.phone:
        raise HTTPException(status_code=422, detail="Each client must have an email address or phone number.")
    _audit(db, admin, "updated", "client", client.id, {"fields": list(changes)})
    db.commit()
    return _client_out(_client_or_404(db, client.id))


@app.delete("/api/admin/clients/{client_id}", status_code=204)
def delete_client(
    client_id: str,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("clients.write"))],
) -> Response:
    client = _client_or_404(db, client_id)
    files = [item.storage_name for item in client.files]
    for project in client.projects:
        files.extend(image.storage_name for image in project.images)
        files.extend(item.storage_name for item in project.files)
    _audit(db, admin, "deleted", "client", client.id)
    db.delete(client)
    db.commit()
    root = _upload_root()
    for name in files:
        (root / name).unlink(missing_ok=True)
    return Response(status_code=204)


@app.get("/api/admin/clients/{client_id}/notes", response_model=list[NoteOut])
def list_client_notes(
    client_id: str,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("clients.read"))],
) -> list[ClientNote]:
    _client_or_404(db, client_id)
    return list(db.scalars(
        select(ClientNote).where(ClientNote.client_id == client_id).order_by(ClientNote.created_at.desc())
    ).all())


@app.post("/api/admin/clients/{client_id}/notes", response_model=NoteOut, status_code=201)
def add_client_note(
    client_id: str,
    payload: NoteCreate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("clients.write"))],
) -> ClientNote:
    _client_or_404(db, client_id)
    note = ClientNote(client_id=client_id, admin_id=admin.id, note=payload.note.strip())
    db.add(note)
    db.flush()
    _audit(db, admin, "created", "client_note", note.id, {"client_id": client_id})
    db.commit()
    db.refresh(note)
    return note


@app.get("/api/admin/enquiries", response_model=list[EnquiryOut])
def list_enquiries(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("enquiries.read"))],
    search: str = "",
    status: str | None = None,
) -> list[EnquiryOut]:
    query = select(Enquiry).options(
        joinedload(Enquiry.client).joinedload(Client.assigned_staff),
        joinedload(Enquiry.assigned_staff),
    )
    if status:
        query = query.where(Enquiry.status == status)
    if search.strip():
        term = f"%{search.strip()}%"
        query = query.join(Enquiry.client).where(
            Client.name.ilike(term) | Client.email.ilike(term) | Client.phone.ilike(term)
        )
    enquiries = db.scalars(query.order_by(Enquiry.created_at.desc())).unique().all()
    return [_enquiry_out(item) for item in enquiries]


@app.get("/api/admin/enquiries/{enquiry_id}", response_model=EnquiryOut)
def get_enquiry(
    enquiry_id: str,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("enquiries.read"))],
) -> EnquiryOut:
    return _enquiry_out(_enquiry_or_404(db, enquiry_id))


@app.post("/api/admin/enquiries/{enquiry_id}/notes", response_model=NoteOut, status_code=201)
def add_enquiry_note(
    enquiry_id: str,
    payload: NoteCreate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("enquiries.write"))],
) -> ClientNote:
    enquiry = _enquiry_or_404(db, enquiry_id)
    note = ClientNote(
        client_id=enquiry.client_id,
        enquiry_id=enquiry.id,
        admin_id=admin.id,
        note=payload.note.strip(),
    )
    db.add(note)
    db.flush()
    _audit(db, admin, "created", "enquiry_note", note.id, {"enquiry_id": enquiry.id})
    db.commit()
    db.refresh(note)
    return note


@app.get("/api/admin/enquiries/{enquiry_id}/notes", response_model=list[NoteOut])
def list_enquiry_notes(
    enquiry_id: str,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("enquiries.read"))],
) -> list[ClientNote]:
    _enquiry_or_404(db, enquiry_id)
    return list(db.scalars(
        select(ClientNote).where(ClientNote.enquiry_id == enquiry_id).order_by(ClientNote.created_at.desc())
    ).all())


@app.patch("/api/admin/enquiries/{enquiry_id}", response_model=EnquiryOut)
def update_enquiry(
    enquiry_id: str,
    payload: EnquiryUpdate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("enquiries.write"))],
) -> EnquiryOut:
    enquiry = _enquiry_or_404(db, enquiry_id)
    changes = payload.model_dump(exclude_unset=True)
    if "assigned_staff_id" in changes:
        enquiry.assigned_staff = _staff_or_404(db, changes["assigned_staff_id"])
    for key, value in changes.items():
        setattr(enquiry, key, value)
    enquiry.updated_at = utcnow()
    _audit(db, admin, "updated", "enquiry", enquiry.id, {"fields": list(changes)})
    db.commit()
    return _enquiry_out(_enquiry_or_404(db, enquiry.id))


@app.post("/api/admin/enquiries/{enquiry_id}/convert", response_model=ClientOut)
def convert_enquiry(
    enquiry_id: str,
    payload: ConvertEnquiry,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("enquiries.write"))],
) -> ClientOut:
    enquiry = _enquiry_or_404(db, enquiry_id)
    if enquiry.converted_at:
        raise HTTPException(status_code=409, detail="This enquiry has already been converted.")
    enquiry.status = "Converted"
    enquiry.converted_at = utcnow()
    enquiry.client.status = payload.status
    enquiry.client.updated_at = utcnow()
    _audit(db, admin, "converted", "enquiry", enquiry.id, {"client_id": enquiry.client_id})
    db.commit()
    return _client_out(_client_or_404(db, enquiry.client_id))


@app.delete("/api/admin/enquiries/{enquiry_id}", status_code=204)
def delete_enquiry(
    enquiry_id: str,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("enquiries.write"))],
) -> Response:
    enquiry = _enquiry_or_404(db, enquiry_id)
    client = enquiry.client
    remove_client = client.source == "website" and not client.projects and len(client.enquiries) == 1
    client_id = client.id
    _audit(db, admin, "deleted", "enquiry", enquiry.id, {"client_id": client_id})
    if remove_client:
        storage_names = [file.storage_name for file in client.files]
        db.delete(client)
    else:
        storage_names = []
        db.delete(enquiry)
    db.commit()
    root = _upload_root()
    for storage_name in storage_names:
        (root / storage_name).unlink(missing_ok=True)
    return Response(status_code=204)


@app.get("/api/admin/projects/designer-options", response_model=list[ProjectDesignerOptionOut])
def project_designer_options(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("projects.read"))],
) -> list[ProjectDesignerOptionOut]:
    designers = db.scalars(select(Designer).order_by(Designer.name)).all()
    return [
        ProjectDesignerOptionOut(
            id=item.id,
            name=item.name,
            designation=item.designation,
            is_active=item.is_active,
            photo_url=(
                f"/api/admin/projects/designers/{item.id}/photo"
                if item.profile_photo_storage_name else None
            ),
        )
        for item in designers
    ]


@app.get("/api/admin/projects/designers/{designer_id}/photo")
def download_project_designer_photo(
    designer_id: str,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("projects.read"))],
) -> FileResponse:
    designer = _designer_or_404(db, designer_id)
    if not designer.profile_photo_storage_name or not designer.profile_photo_content_type:
        raise HTTPException(status_code=404, detail="Designer photograph was not found.")
    path = _upload_root() / designer.profile_photo_storage_name
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Designer photograph file is missing.")
    return FileResponse(path, media_type=designer.profile_photo_content_type, headers={"Cache-Control": "no-store"})


@app.get("/api/admin/projects", response_model=list[ProjectOut])
def list_projects(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("projects.read"))],
    status: str | None = None,
    client_id: str | None = None,
) -> list[ProjectOut]:
    query = select(Project).options(joinedload(Project.client))
    if status:
        query = query.where(Project.status == status)
    if client_id:
        query = query.where(Project.client_id == client_id)
    items = db.scalars(query.order_by(Project.updated_at.desc())).unique().all()
    return [_project_out(item) for item in items]


@app.post("/api/admin/projects", response_model=ProjectOut, status_code=201)
def create_project(
    payload: ProjectCreate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("projects.write"))],
) -> ProjectOut:
    _client_or_404(db, payload.client_id)
    values = payload.model_dump(exclude={"public_slug", "designers"})
    project = Project(**values)
    db.add(project)
    db.flush()
    _set_project_public_slug(db, project, payload.public_slug)
    _set_project_designers(db, project, payload.designers)
    _audit(db, admin, "created", "project", project.id, {"client_id": project.client_id})
    db.commit()
    return _project_out(_project_or_404(db, project.id))


@app.get("/api/admin/projects/{project_id}", response_model=ProjectOut)
def get_project(
    project_id: str,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("projects.read"))],
) -> ProjectOut:
    return _project_out(_project_or_404(db, project_id))


@app.patch("/api/admin/projects/{project_id}", response_model=ProjectOut)
def update_project(
    project_id: str,
    payload: ProjectUpdate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("projects.write"))],
) -> ProjectOut:
    project = _project_or_404(db, project_id)
    changes = payload.model_dump(exclude_unset=True)
    assignments = payload.designers if "designers" in changes else None
    changes.pop("designers", None)
    public_slug_set = "public_slug" in changes
    public_slug = changes.pop("public_slug", None)
    if "client_id" in changes and changes["client_id"]:
        _client_or_404(db, changes["client_id"])
    start_date = changes.get("start_date", project.start_date)
    completion_date = changes.get("expected_completion_date", project.expected_completion_date)
    if start_date and completion_date and completion_date < start_date:
        raise HTTPException(status_code=422, detail="Expected completion date must be on or after the start date.")
    for key, value in changes.items():
        setattr(project, key, value)
    if public_slug_set:
        _set_project_public_slug(db, project, public_slug)
    if assignments is not None:
        _set_project_designers(db, project, assignments)
    project.updated_at = utcnow()
    _audit(db, admin, "updated", "project", project.id, {"fields": list(changes)})
    db.commit()
    return _project_out(_project_or_404(db, project.id))


@app.delete("/api/admin/projects/{project_id}", status_code=204)
def delete_project(
    project_id: str,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("projects.write"))],
) -> Response:
    project = _project_or_404(db, project_id)
    names = [image.storage_name for image in project.images]
    names.extend(item.storage_name for item in project.files)
    _audit(db, admin, "deleted", "project", project.id)
    db.delete(project)
    db.commit()
    root = _upload_root()
    for name in names:
        (root / name).unlink(missing_ok=True)
    return Response(status_code=204)


@app.post("/api/admin/projects/{project_id}/images", response_model=ProjectImageOut, status_code=201)
async def upload_project_image(
    project_id: str,
    file: Annotated[UploadFile, File()],
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("files.write"))],
) -> ProjectImageOut:
    _project_or_404(db, project_id)
    content = await file.read(settings.max_upload_bytes + 1)
    content_type = _safe_upload_bytes(file, content, IMAGE_SIGNATURES)
    storage_name, file_name, size = _store_upload(file, content)
    image = ProjectImage(
        project_id=project_id,
        file_name=file_name,
        storage_name=storage_name,
        content_type=content_type,
        size_bytes=size,
    )
    db.add(image)
    db.flush()
    _audit(db, admin, "uploaded", "project_image", image.id, {"project_id": project_id})
    db.commit()
    db.refresh(image)
    return ProjectImageOut.model_validate(image).model_copy(
        update={"download_url": f"/api/admin/projects/{project_id}/images/{image.id}"}
    )


@app.get("/api/admin/projects/{project_id}/images", response_model=list[ProjectImageOut])
def list_project_images(
    project_id: str,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("files.read"))],
) -> list[ProjectImageOut]:
    _project_or_404(db, project_id)
    images = db.scalars(
        select(ProjectImage).where(ProjectImage.project_id == project_id).order_by(ProjectImage.created_at.desc())
    ).all()
    return [
        ProjectImageOut.model_validate(image).model_copy(
            update={"download_url": f"/api/admin/projects/{project_id}/images/{image.id}"}
        )
        for image in images
    ]


@app.get("/api/admin/projects/{project_id}/images/{image_id}")
def download_project_image(
    project_id: str,
    image_id: str,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("files.read"))],
) -> FileResponse:
    image = db.scalar(select(ProjectImage).where(
        ProjectImage.id == image_id, ProjectImage.project_id == project_id
    ))
    if image is None:
        raise HTTPException(status_code=404, detail="Project image was not found.")
    path = _upload_root() / image.storage_name
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Project image file is missing.")
    return FileResponse(path, media_type=image.content_type, filename=image.file_name)


@app.delete("/api/admin/projects/{project_id}/images/{image_id}", status_code=204)
def delete_project_image(
    project_id: str,
    image_id: str,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("files.write"))],
) -> Response:
    image = db.scalar(select(ProjectImage).where(
        ProjectImage.id == image_id, ProjectImage.project_id == project_id
    ))
    if image is None:
        raise HTTPException(status_code=404, detail="Project image was not found.")
    storage_name = image.storage_name
    _audit(db, admin, "deleted", "project_image", image.id, {"project_id": project_id})
    db.delete(image)
    db.commit()
    (_upload_root() / storage_name).unlink(missing_ok=True)
    return Response(status_code=204)


@app.get("/api/admin/clients/{client_id}/files", response_model=list[FileOut])
def list_client_files(
    client_id: str,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("files.read"))],
) -> list[FileOut]:
    _client_or_404(db, client_id)
    files = db.scalars(
        select(ClientFile).where(ClientFile.client_id == client_id).order_by(ClientFile.created_at.desc())
    ).all()
    return [
        FileOut.model_validate(item).model_copy(update={"download_url": f"/api/admin/files/{item.id}"})
        for item in files
    ]


@app.post("/api/admin/clients/{client_id}/files", response_model=FileOut, status_code=201)
async def upload_client_file(
    client_id: str,
    file: Annotated[UploadFile, File()],
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("files.write"))],
) -> FileOut:
    _client_or_404(db, client_id)
    content = await file.read(settings.max_upload_bytes + 1)
    content_type = _safe_upload_bytes(file, content, CLIENT_FILE_TYPES)
    storage_name, file_name, size = _store_upload(file, content)
    item = ClientFile(
        client_id=client_id,
        file_name=file_name,
        storage_name=storage_name,
        content_type=content_type,
        size_bytes=size,
    )
    db.add(item)
    db.flush()
    _audit(db, admin, "uploaded", "client_file", item.id, {"client_id": client_id})
    db.commit()
    db.refresh(item)
    return FileOut.model_validate(item).model_copy(update={"download_url": f"/api/admin/files/{item.id}"})


@app.get("/api/admin/files/{file_id}")
def download_client_file(
    file_id: str,
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("files.read"))],
) -> FileResponse:
    item = db.get(ClientFile, file_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Client file was not found.")
    path = _upload_root() / item.storage_name
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Client file is missing.")
    return FileResponse(path, media_type=item.content_type, filename=item.file_name)


@app.delete("/api/admin/files/{file_id}", status_code=204)
def delete_client_file(
    file_id: str,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("files.write"))],
) -> Response:
    item = db.get(ClientFile, file_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Client file was not found.")
    name = item.storage_name
    _audit(db, admin, "deleted", "client_file", item.id)
    db.delete(item)
    db.commit()
    (_upload_root() / name).unlink(missing_ok=True)
    return Response(status_code=204)


@app.get("/api/admin/follow-ups", response_model=list[FollowUpOut])
def list_follow_ups(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("followups.read"))],
    include_completed: bool = False,
) -> list[FollowUpOut]:
    query = select(FollowUp).options(joinedload(FollowUp.client))
    if not include_completed:
        query = query.where(FollowUp.completed_at.is_(None))
    items = db.scalars(query.order_by(FollowUp.scheduled_at)).unique().all()
    return [_follow_up_out(item) for item in items]


@app.post("/api/admin/follow-ups", response_model=FollowUpOut, status_code=201)
def create_follow_up(
    payload: FollowUpCreate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("followups.write"))],
) -> FollowUpOut:
    _client_or_404(db, payload.client_id)
    _staff_or_404(db, payload.assigned_staff_id)
    if payload.enquiry_id:
        enquiry = _enquiry_or_404(db, payload.enquiry_id)
        if enquiry.client_id != payload.client_id:
            raise HTTPException(status_code=422, detail="Follow-up enquiry must belong to this client.")
    item = FollowUp(**payload.model_dump())
    db.add(item)
    db.flush()
    _audit(db, admin, "created", "follow_up", item.id, {"client_id": item.client_id})
    db.commit()
    item = db.scalar(select(FollowUp).options(joinedload(FollowUp.client)).where(FollowUp.id == item.id))
    return _follow_up_out(item)


@app.patch("/api/admin/follow-ups/{follow_up_id}", response_model=FollowUpOut)
def update_follow_up(
    follow_up_id: str,
    payload: FollowUpUpdate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("followups.write"))],
) -> FollowUpOut:
    item = db.scalar(select(FollowUp).options(joinedload(FollowUp.client)).where(FollowUp.id == follow_up_id))
    if item is None:
        raise HTTPException(status_code=404, detail="Follow-up was not found.")
    changes = payload.model_dump(exclude_unset=True)
    if "assigned_staff_id" in changes:
        _staff_or_404(db, changes["assigned_staff_id"])
    for key, value in changes.items():
        if key == "completed":
            item.completed_at = utcnow() if value else None
        else:
            setattr(item, key, value)
    _audit(db, admin, "updated", "follow_up", item.id, {"fields": list(changes)})
    db.commit()
    item = db.scalar(select(FollowUp).options(joinedload(FollowUp.client)).where(FollowUp.id == item.id))
    return _follow_up_out(item)


@app.delete("/api/admin/follow-ups/{follow_up_id}", status_code=204)
def delete_follow_up(
    follow_up_id: str,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("followups.write"))],
) -> Response:
    item = db.get(FollowUp, follow_up_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Follow-up was not found.")
    _audit(db, admin, "deleted", "follow_up", item.id, {"client_id": item.client_id})
    db.delete(item)
    db.commit()
    return Response(status_code=204)


@app.get("/api/admin/team", response_model=list[TeamMemberOut])
def list_team(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("team.read"))],
    include_inactive: bool = False,
) -> list[TeamMember]:
    query = select(TeamMember)
    if not include_inactive:
        query = query.where(TeamMember.is_active.is_(True))
    return list(db.scalars(query.order_by(TeamMember.name)).all())


@app.post("/api/admin/team", response_model=TeamMemberOut, status_code=201)
def create_team_member(
    payload: TeamMemberCreate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("team.manage"))],
) -> TeamMember:
    member = TeamMember(**payload.model_dump())
    db.add(member)
    try:
        db.flush()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="A team member with that email already exists.") from error
    _audit(db, admin, "created", "team_member", member.id)
    db.commit()
    db.refresh(member)
    return member


@app.patch("/api/admin/team/{member_id}", response_model=TeamMemberOut)
def update_team_member(
    member_id: str,
    payload: TeamMemberUpdate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("team.manage"))],
) -> TeamMember:
    member = db.get(TeamMember, member_id)
    if member is None:
        raise HTTPException(status_code=404, detail="Team member was not found.")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(member, key, value)
    _audit(db, admin, "updated", "team_member", member.id)
    db.commit()
    db.refresh(member)
    return member


@app.get("/api/admin/team/admin-users", response_model=list[AdminUserOut])
def list_admin_users(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("team.manage"))],
) -> list[AdminUserOut]:
    users = db.scalars(select(AdminUser).options(joinedload(AdminUser.role)).order_by(AdminUser.email)).unique().all()
    return [AdminUserOut(
        id=user.id, email=user.email, role=user.role.slug, is_active=user.is_active, created_at=user.created_at
    ) for user in users]


@app.post("/api/admin/team/admin-users", response_model=AdminUserOut, status_code=201)
def create_admin_user(
    payload: AdminUserCreate,
    background_tasks: BackgroundTasks,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("team.manage"))],
) -> AdminUserOut:
    role = db.scalar(select(Role).where(Role.slug == payload.role))
    if role is None:
        raise HTTPException(status_code=500, detail="The requested role is not configured.")
    raw_token = issue_token()
    user = AdminUser(email=payload.email, password_hash=hash_password(issue_token()), role_id=role.id)
    db.add(user)
    try:
        db.flush()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(status_code=409, detail="An admin account with that email already exists.") from error
    reset = PasswordReset(
        token_hash=token_digest(raw_token),
        admin_id=user.id,
        expires_at=utcnow() + timedelta(minutes=30),
    )
    db.add(reset)
    member = db.scalar(select(TeamMember).where(TeamMember.email == user.email))
    if member is None:
        db.add(TeamMember(name=user.email.split("@", 1)[0], email=user.email, admin_user_id=user.id))
    else:
        member.admin_user_id = user.id
    _audit(db, admin, "created", "admin", user.id, {"role": payload.role})
    db.commit()
    background_tasks.add_task(_send_password_reset, user.email, raw_token)
    return AdminUserOut(
        id=user.id, email=user.email, role=user.role.slug, is_active=user.is_active, created_at=user.created_at
    )


@app.patch("/api/admin/team/admin-users/{user_id}", response_model=AdminUserOut)
def update_admin_user(
    user_id: str,
    payload: AdminUserUpdate,
    db: Annotated[Session, Depends(get_db)],
    admin: Annotated[AdminUser, Depends(require_permission("team.manage"))],
) -> AdminUserOut:
    user = db.scalar(select(AdminUser).options(joinedload(AdminUser.role)).where(AdminUser.id == user_id))
    if user is None:
        raise HTTPException(status_code=404, detail="Admin account was not found.")
    changes = payload.model_dump(exclude_unset=True)
    if user.id == admin.id and changes.get("is_active") is False:
        raise HTTPException(status_code=409, detail="You cannot deactivate your own account.")
    if user.role.slug == "admin" and (changes.get("role") == "staff" or changes.get("is_active") is False):
        active_admins = db.scalar(
            select(func.count()).select_from(AdminUser)
            .join(Role).where(Role.slug == "admin", AdminUser.is_active.is_(True))
        ) or 0
        if active_admins <= 1:
            raise HTTPException(status_code=409, detail="At least one active administrator must remain.")
    if "role" in changes and changes["role"] is not None:
        role = db.scalar(select(Role).where(Role.slug == changes["role"]))
        if role is None:
            raise HTTPException(status_code=422, detail="Role was not found.")
        user.role = role
    if "is_active" in changes and changes["is_active"] is not None:
        user.is_active = changes["is_active"]
        if not user.is_active:
            db.query(AdminSession).filter(
                AdminSession.admin_id == user.id,
                AdminSession.revoked_at.is_(None),
            ).update({"revoked_at": utcnow()})
    _audit(db, admin, "updated", "admin", user.id, {"fields": list(changes)})
    db.commit()
    return AdminUserOut(
        id=user.id, email=user.email, role=user.role.slug, is_active=user.is_active, created_at=user.created_at
    )


@app.get("/api/admin/reports/summary")
def report_summary(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("reports.read"))],
) -> dict:
    enquiry_rows = db.execute(select(Enquiry.status, func.count()).group_by(Enquiry.status)).all()
    project_rows = db.execute(select(Project.status, func.count()).group_by(Project.status)).all()
    current_time = utcnow()
    month_value = db.scalar(
        select(func.coalesce(func.sum(Project.budget), 0.0))
        .where(Project.created_at >= current_time.replace(day=1, hour=0, minute=0, second=0, microsecond=0))
    ) or 0.0
    return {
        "enquiries_by_status": {status: count for status, count in enquiry_rows},
        "projects_by_status": {status: count for status, count in project_rows},
        "project_value_added_this_month": float(month_value),
        "generated_at": utcnow(),
    }


@app.get("/api/admin/reports/activity.csv")
def export_audit_log(
    db: Annotated[Session, Depends(get_db)],
    _admin: Annotated[AdminUser, Depends(require_permission("team.manage"))],
) -> StreamingResponse:
    logs = db.scalars(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(5000)).all()
    return _csv_response(
        f"leo-activity-{utcnow():%Y-%m-%d}.csv",
        ["Date", "Admin ID", "Action", "Entity", "Entity ID"],
        [[item.created_at.isoformat(), item.admin_id, item.action, item.entity_type, item.entity_id] for item in logs],
    )
