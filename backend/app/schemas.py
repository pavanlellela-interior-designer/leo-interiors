import re
from datetime import date, datetime
from typing import Literal
from urllib.parse import urlsplit

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


ENQUIRY_STATUSES = (
    "New",
    "Contacted",
    "Follow-up Required",
    "Site Visit Scheduled",
    "Quotation Sent",
    "Negotiation",
    "Converted",
    "Rejected",
)
CLIENT_STATUSES = ("Lead", "Active", "Completed", "Archived")
PROJECT_STATUSES = ("Planning", "Design Phase", "Approval Pending", "In Progress", "On Hold", "Completed")


def validate_email(value: str | None) -> str | None:
    if value is None or value == "":
        return None
    value = value.strip().lower()
    if len(value) > 254 or not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", value):
        raise ValueError("Enter a valid email address.")
    return value


def validate_phone(value: str | None) -> str | None:
    if value is None or value == "":
        return None
    value = value.strip()
    if len(value) > 40 or not re.fullmatch(r"[+()\d\s.-]+", value) or sum(char.isdigit() for char in value) < 10:
        raise ValueError("Enter a valid phone number with at least 10 digits.")
    return value


class APIModel(BaseModel):
    model_config = ConfigDict(from_attributes=True, extra="forbid")


class EnquiryCreate(APIModel):
    name: str = Field(min_length=1, max_length=120)
    email: str | None = Field(default=None, max_length=254)
    phone: str | None = Field(default=None, max_length=40)
    whatsapp: str | None = Field(default=None, max_length=40)
    space_type: str = Field(min_length=1, max_length=80)
    property_location: str = Field(default="", max_length=240)
    property_type: str = Field(default="", max_length=100)
    budget_estimate: str | None = Field(default=None, max_length=300)
    preferred_style: str = Field(default="", max_length=120)
    message: str = Field(min_length=1, max_length=5000)
    consent: bool
    website: str = Field(default="", max_length=500)

    @field_validator("email")
    @classmethod
    def email_value(cls, value: str | None) -> str | None:
        return validate_email(value)

    @field_validator("phone", "whatsapp")
    @classmethod
    def phone_value(cls, value: str | None) -> str | None:
        return validate_phone(value)

    @field_validator("name", "space_type", "message")
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        return value.strip()

    @model_validator(mode="after")
    def valid_enquiry(self):
        if not self.email and not self.phone:
            raise ValueError("Provide an email address or phone number.")
        if not self.consent:
            raise ValueError("Consent is required before submitting an enquiry.")
        if not self.name or not self.space_type or not self.message:
            raise ValueError("Name, project type, and message are required.")
        return self


class ClientCreate(APIModel):
    name: str = Field(min_length=1, max_length=120)
    email: str | None = Field(default=None, max_length=254)
    phone: str | None = Field(default=None, max_length=40)
    whatsapp: str | None = Field(default=None, max_length=40)
    space_type: str = Field(min_length=1, max_length=80)
    property_location: str = Field(default="", max_length=240)
    property_type: str = Field(default="", max_length=100)
    budget_estimate: str | None = Field(default=None, max_length=300)
    preferred_style: str = Field(default="", max_length=120)
    message: str = Field(default="", max_length=5000)
    status: Literal["Lead", "Active", "Completed", "Archived"] = "Lead"
    assigned_staff_id: str | None = None

    @field_validator("email")
    @classmethod
    def email_value(cls, value: str | None) -> str | None:
        return validate_email(value)

    @field_validator("phone", "whatsapp")
    @classmethod
    def phone_value(cls, value: str | None) -> str | None:
        return validate_phone(value)

    @model_validator(mode="after")
    def contact_required(self):
        if not self.email and not self.phone:
            raise ValueError("Provide an email address or phone number.")
        return self


class ClientUpdate(APIModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    email: str | None = Field(default=None, max_length=254)
    phone: str | None = Field(default=None, max_length=40)
    whatsapp: str | None = Field(default=None, max_length=40)
    space_type: str | None = Field(default=None, min_length=1, max_length=80)
    property_location: str | None = Field(default=None, max_length=240)
    property_type: str | None = Field(default=None, max_length=100)
    budget_estimate: str | None = Field(default=None, max_length=300)
    preferred_style: str | None = Field(default=None, max_length=120)
    message: str | None = Field(default=None, max_length=5000)
    status: Literal["Lead", "Active", "Completed", "Archived"] | None = None
    assigned_staff_id: str | None = None

    @field_validator("email")
    @classmethod
    def email_value(cls, value: str | None) -> str | None:
        return validate_email(value)

    @field_validator("phone", "whatsapp")
    @classmethod
    def phone_value(cls, value: str | None) -> str | None:
        return validate_phone(value)


class ClientOut(APIModel):
    id: str
    name: str
    email: str | None
    phone: str | None
    whatsapp: str | None
    space_type: str
    property_location: str
    property_type: str
    budget_estimate: str | None
    preferred_style: str
    message: str
    source: str
    status: str
    assigned_staff_id: str | None
    assigned_staff_name: str | None = None
    created_at: datetime
    updated_at: datetime


class ClientPage(APIModel):
    items: list[ClientOut]
    total: int


class NoteCreate(APIModel):
    note: str = Field(min_length=1, max_length=4000)


class NoteOut(APIModel):
    id: str
    client_id: str
    enquiry_id: str | None
    admin_id: str
    note: str
    created_at: datetime


class EnquiryUpdate(APIModel):
    status: Literal[
        "New", "Contacted", "Follow-up Required", "Site Visit Scheduled",
        "Quotation Sent", "Negotiation", "Converted", "Rejected",
    ] | None = None
    assigned_staff_id: str | None = None
    follow_up_date: date | None = None


class EnquiryOut(APIModel):
    id: str
    client_id: str
    status: str
    consent_at: datetime | None
    assigned_staff_id: str | None
    follow_up_date: date | None
    converted_at: datetime | None
    created_at: datetime
    updated_at: datetime
    client: ClientOut
    assigned_staff_name: str | None = None


class ConvertEnquiry(APIModel):
    status: Literal["Active", "Completed"] = "Active"


class ProjectDesignerInput(APIModel):
    designer_id: str = Field(min_length=1, max_length=36)
    responsibility: str = Field(default="", max_length=500)


class ProjectCreate(APIModel):
    client_id: str
    name: str = Field(min_length=1, max_length=160)
    description: str = Field(default="", max_length=10000)
    status: Literal["Planning", "Design Phase", "Approval Pending", "In Progress", "On Hold", "Completed"] = "Planning"
    progress: int = Field(default=0, ge=0, le=100)
    budget: float | None = Field(default=None, ge=0, le=1_000_000_000)
    start_date: date | None = None
    expected_completion_date: date | None = None
    public_slug: str | None = Field(default=None, max_length=180)
    designers: list["ProjectDesignerInput"] = Field(default_factory=list, max_length=20)

    @model_validator(mode="after")
    def dates_order(self):
        if self.start_date and self.expected_completion_date and self.expected_completion_date < self.start_date:
            raise ValueError("Expected completion date must be on or after the start date.")
        return self

    @model_validator(mode="after")
    def unique_designers(self):
        ids = [item.designer_id for item in self.designers]
        if len(ids) != len(set(ids)):
            raise ValueError("A designer can only be assigned to a project once.")
        return self

    @field_validator("public_slug")
    @classmethod
    def valid_public_slug(cls, value: str | None) -> str | None:
        if value is None or value == "":
            return None
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", value):
            raise ValueError("Choose a valid public project slug.")
        return value


class ProjectUpdate(APIModel):
    client_id: str | None = None
    name: str | None = Field(default=None, min_length=1, max_length=160)
    description: str | None = Field(default=None, max_length=10000)
    status: Literal["Planning", "Design Phase", "Approval Pending", "In Progress", "On Hold", "Completed"] | None = None
    progress: int | None = Field(default=None, ge=0, le=100)
    budget: float | None = Field(default=None, ge=0, le=1_000_000_000)
    start_date: date | None = None
    expected_completion_date: date | None = None
    public_slug: str | None = Field(default=None, max_length=180)
    designers: list["ProjectDesignerInput"] | None = Field(default=None, max_length=20)

    @model_validator(mode="after")
    def dates_order(self):
        if self.start_date and self.expected_completion_date and self.expected_completion_date < self.start_date:
            raise ValueError("Expected completion date must be on or after the start date.")
        return self

    @model_validator(mode="after")
    def unique_designers(self):
        ids = [item.designer_id for item in self.designers or []]
        if len(ids) != len(set(ids)):
            raise ValueError("A designer can only be assigned to a project once.")
        return self

    @field_validator("public_slug")
    @classmethod
    def valid_public_slug(cls, value: str | None) -> str | None:
        if value is None or value == "":
            return None
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", value):
            raise ValueError("Choose a valid public project slug.")
        return value


class ProjectDesignerOut(APIModel):
    designer_id: str
    slug: str
    name: str
    designation: str
    photo_url: str | None
    responsibility: str
    is_active: bool
    is_public: bool


class ProjectDesignerOptionOut(APIModel):
    id: str
    name: str
    designation: str
    is_active: bool
    photo_url: str | None = None


class ProjectOut(APIModel):
    id: str
    client_id: str
    client_name: str = ""
    name: str
    description: str
    status: str
    progress: int
    budget: float | None
    start_date: date | None
    expected_completion_date: date | None
    public_slug: str | None = None
    designers: list[ProjectDesignerOut] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class DesignerCreate(APIModel):
    name: str = Field(min_length=1, max_length=120)
    designation: str = Field(min_length=1, max_length=120)
    experience_years: int = Field(default=0, ge=0, le=70)
    specialization: str = Field(default="", max_length=300)
    bio: str = Field(default="", max_length=5000)
    philosophy: str = Field(default="", max_length=3000)
    email: str | None = Field(default=None, max_length=254)
    phone: str | None = Field(default=None, max_length=40)
    instagram_url: str = Field(default="", max_length=500)
    linkedin_url: str = Field(default="", max_length=500)
    is_active: bool = True
    is_public: bool = True

    @field_validator("email")
    @classmethod
    def email_value(cls, value: str | None) -> str | None:
        return validate_email(value)

    @field_validator("phone")
    @classmethod
    def phone_value(cls, value: str | None) -> str | None:
        return validate_phone(value)

    @field_validator("instagram_url", "linkedin_url")
    @classmethod
    def social_url_value(cls, value: str) -> str:
        value = value.strip()
        if value:
            parts = urlsplit(value)
            if parts.scheme not in {"http", "https"} or not parts.netloc:
                raise ValueError("Social links must be complete HTTP or HTTPS URLs.")
        return value

    @field_validator("name", "designation", "specialization", "bio", "philosophy")
    @classmethod
    def strip_text(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None


class DesignerUpdate(DesignerCreate):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    designation: str | None = Field(default=None, min_length=1, max_length=120)
    experience_years: int | None = Field(default=None, ge=0, le=70)
    specialization: str | None = Field(default=None, max_length=300)
    bio: str | None = Field(default=None, max_length=5000)
    philosophy: str | None = Field(default=None, max_length=3000)
    is_active: bool | None = None
    is_public: bool | None = None

    @model_validator(mode="after")
    def reject_null_non_nullable_fields(self):
        non_nullable = (
            "name", "designation", "experience_years", "specialization", "bio",
            "philosophy", "instagram_url", "linkedin_url", "is_active", "is_public",
        )
        if any(field in self.model_fields_set and getattr(self, field) is None for field in non_nullable):
            raise ValueError("Profile text, status, and experience fields cannot be null.")
        return self


class DesignerPortfolioImageOut(APIModel):
    id: str
    file_name: str
    content_type: str
    size_bytes: int
    created_at: datetime
    download_url: str


class DesignerOut(APIModel):
    id: str
    slug: str
    name: str
    designation: str
    experience_years: int
    specialization: str
    bio: str
    philosophy: str
    email: str | None
    phone: str | None
    instagram_url: str
    linkedin_url: str
    profile_photo_url: str | None
    is_active: bool
    is_public: bool
    created_at: datetime
    portfolio_images: list[DesignerPortfolioImageOut] = Field(default_factory=list)
    projects_count: int = 0
    active_projects_count: int = 0
    completed_projects_count: int = 0


class PublicDesignerOut(APIModel):
    slug: str
    name: str
    designation: str
    experience_years: int
    specialization: str
    bio: str
    philosophy: str
    instagram_url: str
    linkedin_url: str
    profile_photo_url: str | None
    portfolio_images: list[DesignerPortfolioImageOut] = Field(default_factory=list)


class DesignerStatsOut(APIModel):
    total_designers: int
    active_designers: int
    assigned_projects: int
    completed_projects: int
    current_workload: int


class FollowUpCreate(APIModel):
    client_id: str
    enquiry_id: str | None = None
    assigned_staff_id: str | None = None
    scheduled_at: datetime
    note: str = Field(default="", max_length=4000)


class FollowUpUpdate(APIModel):
    assigned_staff_id: str | None = None
    scheduled_at: datetime | None = None
    note: str | None = Field(default=None, max_length=4000)
    completed: bool | None = None


class FollowUpOut(APIModel):
    id: str
    client_id: str
    enquiry_id: str | None
    assigned_staff_id: str | None
    scheduled_at: datetime
    note: str
    completed_at: datetime | None
    client_name: str = ""


class TeamMemberCreate(APIModel):
    name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=254)
    title: str = Field(default="", max_length=120)

    @field_validator("email")
    @classmethod
    def email_value(cls, value: str) -> str:
        normalized = validate_email(value)
        if not normalized:
            raise ValueError("Email is required.")
        return normalized


class TeamMemberUpdate(APIModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    title: str | None = Field(default=None, max_length=120)
    is_active: bool | None = None


class TeamMemberOut(APIModel):
    id: str
    name: str
    email: str
    title: str
    is_active: bool
    created_at: datetime


class DashboardOut(APIModel):
    total_clients: int
    new_enquiries: int
    pending_enquiries: int
    contacted_clients: int
    active_projects: int
    completed_projects: int
    total_estimated_project_value: float
    total_designers: int = 0
    active_designers: int = 0
    assigned_designer_projects: int = 0
    completed_designer_projects: int = 0
    current_designer_workload: int = 0
    portfolio_projects: int = 0
    published_portfolio_projects: int = 0
    recent_enquiries: list[EnquiryOut]
    recently_added_clients: list[ClientOut]
    upcoming_follow_ups: list[FollowUpOut]
    latest_projects: list[ProjectOut]


class SessionOut(APIModel):
    id: str
    email: str
    role: str
    permissions: list[str]


class LoginInput(APIModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=256)

    @field_validator("email")
    @classmethod
    def email_value(cls, value: str) -> str:
        normalized = validate_email(value)
        if not normalized:
            raise ValueError("Email is required.")
        return normalized


class ForgotPasswordInput(APIModel):
    email: str = Field(min_length=3, max_length=254)

    @field_validator("email")
    @classmethod
    def email_value(cls, value: str) -> str:
        normalized = validate_email(value)
        if not normalized:
            raise ValueError("Email is required.")
        return normalized


class ResetPasswordInput(APIModel):
    token: str = Field(min_length=32, max_length=200)
    password: str = Field(min_length=12, max_length=256)


class AdminUserCreate(APIModel):
    email: str = Field(min_length=3, max_length=254)
    role: Literal["admin", "staff"] = "staff"

    @field_validator("email")
    @classmethod
    def email_value(cls, value: str) -> str:
        normalized = validate_email(value)
        if not normalized:
            raise ValueError("Email is required.")
        return normalized


class AdminUserUpdate(APIModel):
    role: Literal["admin", "staff"] | None = None
    is_active: bool | None = None


class AdminUserOut(APIModel):
    id: str
    email: str
    role: str
    is_active: bool
    created_at: datetime


class FileOut(APIModel):
    id: str
    client_id: str
    project_id: str | None
    file_name: str
    content_type: str
    size_bytes: int
    created_at: datetime
    download_url: str = ""


class ProjectImageOut(APIModel):
    id: str
    project_id: str
    file_name: str
    content_type: str
    size_bytes: int
    created_at: datetime
    download_url: str = ""


class StudioProfileUpdate(APIModel):
    owner_name: str | None = Field(default=None, min_length=1, max_length=120)
    brand_name: str | None = Field(default=None, min_length=1, max_length=120)
    tagline: str | None = Field(default=None, max_length=240)
    hero_headline: str | None = Field(default=None, max_length=240)
    hero_description: str | None = Field(default=None, max_length=3000)
    biography: str | None = Field(default=None, max_length=10000)
    experience: str | None = Field(default=None, max_length=500)
    philosophy: str | None = Field(default=None, max_length=5000)
    skills: list[str] | None = Field(default=None, max_length=30)
    design_approach: str | None = Field(default=None, max_length=5000)
    location: str | None = Field(default=None, max_length=240)
    phone: str | None = Field(default=None, max_length=40)
    email: str | None = Field(default=None, max_length=254)
    whatsapp: str | None = Field(default=None, max_length=40)
    instagram_url: str | None = Field(default=None, max_length=500)
    linkedin_url: str | None = Field(default=None, max_length=500)

    @field_validator("email")
    @classmethod
    def email_value(cls, value: str | None) -> str | None:
        return validate_email(value) or ("" if value is not None else None)

    @field_validator("phone", "whatsapp")
    @classmethod
    def phone_value(cls, value: str | None) -> str | None:
        return validate_phone(value) or ("" if value is not None else None)

    @field_validator("instagram_url", "linkedin_url")
    @classmethod
    def social_url_value(cls, value: str | None) -> str | None:
        value = (value or "").strip()
        if value:
            parts = urlsplit(value)
            if parts.scheme not in {"http", "https"} or not parts.netloc:
                raise ValueError("Social links must be complete HTTP or HTTPS URLs.")
        return value

    @field_validator("skills")
    @classmethod
    def clean_skills(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        cleaned = [skill.strip() for skill in value if skill.strip()]
        if any(len(skill) > 100 for skill in cleaned):
            raise ValueError("Each skill must be 100 characters or fewer.")
        return cleaned

    @field_validator(
        "owner_name", "brand_name", "tagline", "hero_headline", "hero_description",
        "biography", "experience", "philosophy", "design_approach", "location",
    )
    @classmethod
    def strip_profile_text(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None

    @model_validator(mode="after")
    def reject_null_profile_values(self):
        if any(
            field in self.model_fields_set and getattr(self, field) is None
            for field in type(self).model_fields
        ):
            raise ValueError("Profile fields cannot be null.")
        return self


class StudioProfileOut(APIModel):
    owner_name: str
    brand_name: str
    tagline: str
    hero_headline: str
    hero_description: str
    biography: str
    experience: str
    philosophy: str
    skills: list[str]
    design_approach: str
    location: str
    phone: str
    email: str
    whatsapp: str
    instagram_url: str
    linkedin_url: str
    photo_url: str | None = None
    updated_at: datetime


class StudioServiceCreate(APIModel):
    title: str = Field(min_length=1, max_length=160)
    description: str = Field(default="", max_length=5000)
    points: list[str] = Field(default_factory=list, max_length=20)
    image_url: str = Field(default="", max_length=1000)
    display_order: int = Field(default=0, ge=0, le=10000)
    is_active: bool = True

    @field_validator("title", "description")
    @classmethod
    def strip_service_text(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None

    @field_validator("points")
    @classmethod
    def clean_points(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        cleaned = [item.strip() for item in value if item.strip()]
        if any(len(item) > 300 for item in cleaned):
            raise ValueError("Each service detail must be 300 characters or fewer.")
        return cleaned

    @field_validator("image_url")
    @classmethod
    def valid_image_url(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if value:
            parts = urlsplit(value)
            if parts.scheme != "https" or not parts.netloc:
                raise ValueError("Service image links must use HTTPS.")
        return value

    @model_validator(mode="after")
    def reject_null_values(self):
        non_nullable = ("title", "description", "points", "image_url", "display_order", "is_active")
        if any(field in self.model_fields_set and getattr(self, field) is None for field in non_nullable):
            raise ValueError("Service fields cannot be null.")
        return self


class StudioServiceUpdate(StudioServiceCreate):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    description: str | None = Field(default=None, max_length=5000)
    points: list[str] | None = Field(default=None, max_length=20)
    image_url: str | None = Field(default=None, max_length=1000)
    display_order: int | None = Field(default=None, ge=0, le=10000)
    is_active: bool | None = None


class StudioServiceOut(APIModel):
    id: str
    title: str
    description: str
    points: list[str]
    image_url: str
    display_order: int
    is_active: bool


class PortfolioProjectCreate(APIModel):
    title: str = Field(min_length=1, max_length=160)
    category: str = Field(min_length=1, max_length=100)
    location: str = Field(default="", max_length=240)
    design_style: str = Field(default="", max_length=160)
    completion_year: int | None = Field(default=None, ge=1900, le=2100)
    area: int | None = Field(default=None, ge=1, le=1_000_000)
    duration: str = Field(default="", max_length=120)
    description: str = Field(default="", max_length=10000)
    design_concept: str = Field(default="", max_length=10000)
    materials: str = Field(default="", max_length=5000)
    is_featured: bool = False
    is_published: bool = False
    display_order: int = Field(default=0, ge=0, le=10000)

    @field_validator("title", "category", "location", "design_style", "duration",
                     "description", "design_concept", "materials")
    @classmethod
    def strip_project_text(cls, value: str | None) -> str | None:
        return value.strip() if value is not None else None


class PortfolioProjectUpdate(PortfolioProjectCreate):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    category: str | None = Field(default=None, min_length=1, max_length=100)
    location: str | None = Field(default=None, max_length=240)
    design_style: str | None = Field(default=None, max_length=160)
    completion_year: int | None = Field(default=None, ge=1900, le=2100)
    area: int | None = Field(default=None, ge=1, le=1_000_000)
    duration: str | None = Field(default=None, max_length=120)
    description: str | None = Field(default=None, max_length=10000)
    design_concept: str | None = Field(default=None, max_length=10000)
    materials: str | None = Field(default=None, max_length=5000)
    is_featured: bool | None = None
    is_published: bool | None = None
    display_order: int | None = Field(default=None, ge=0, le=10000)

    @model_validator(mode="after")
    def reject_null_values(self):
        non_nullable = (
            "title", "category", "location", "design_style", "duration", "description",
            "design_concept", "materials", "is_featured", "is_published", "display_order",
        )
        if any(field in self.model_fields_set and getattr(self, field) is None for field in non_nullable):
            raise ValueError("Portfolio project fields cannot be null.")
        return self


class PortfolioProjectImageOut(APIModel):
    id: str
    file_name: str
    content_type: str
    size_bytes: int
    display_order: int
    created_at: datetime
    download_url: str


class PortfolioProjectOut(APIModel):
    id: str
    slug: str
    title: str
    category: str
    location: str
    design_style: str
    completion_year: int | None
    area: int | None
    duration: str
    description: str
    design_concept: str
    materials: str
    is_featured: bool
    is_published: bool
    display_order: int
    images: list[PortfolioProjectImageOut] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime
