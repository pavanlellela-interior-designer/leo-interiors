from functools import lru_cache
from typing import Literal
from urllib.parse import urlsplit

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_env: Literal["development", "test", "production"] = "development"
    database_url: str = "sqlite:///./backend/aangan.db"
    auto_create_schema: bool | None = None
    session_ttl_hours: int = Field(default=12, ge=1, le=720)
    cookie_secure: bool = False
    cookie_samesite: Literal["lax", "strict", "none"] = "lax"
    cookie_name: str = "aangan_admin_session"
    frontend_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    public_site_url: str = "http://localhost:5173"
    smtp_host: str | None = None
    smtp_port: int = Field(default=587, ge=1, le=65535)
    smtp_username: str | None = None
    smtp_password: str | None = None
    smtp_from_email: str | None = None
    upload_directory: str = "backend/private_uploads"
    max_upload_bytes: int = Field(default=10 * 1024 * 1024, gt=0, le=50 * 1024 * 1024)

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @field_validator("frontend_origins")
    @classmethod
    def normalize_frontend_origins(cls, value: str) -> str:
        origins = [origin.strip().rstrip("/") for origin in value.split(",") if origin.strip()]
        for origin in origins:
            parts = urlsplit(origin)
            if (
                "*" in origin
                or parts.scheme not in {"http", "https"}
                or not parts.netloc
                or parts.path
                or parts.query
                or parts.fragment
                or parts.username
                or parts.password
            ):
                raise ValueError("FRONTEND_ORIGINS must contain exact HTTP or HTTPS origins.")
        if not origins:
            raise ValueError("Configure at least one exact frontend origin.")
        return ",".join(dict.fromkeys(origins))

    @field_validator("public_site_url")
    @classmethod
    def validate_public_site_url(cls, value: str) -> str:
        value = value.strip().rstrip("/")
        parts = urlsplit(value)
        if parts.scheme not in {"http", "https"} or not parts.netloc or parts.username or parts.password:
            raise ValueError("PUBLIC_SITE_URL must be an absolute HTTP or HTTPS URL.")
        return value

    @model_validator(mode="after")
    def validate_production_security(self):
        if self.app_env == "production" and not self.cookie_secure:
            raise ValueError("COOKIE_SECURE must be true in production.")
        if self.app_env == "production" and (
            not self.public_site_url.startswith("https://")
            or any(not origin.startswith("https://") for origin in self.allowed_origins)
        ):
            raise ValueError("Production site URLs and frontend origins must use HTTPS.")
        if self.cookie_samesite == "none" and not self.cookie_secure:
            raise ValueError("COOKIE_SECURE must be true when COOKIE_SAMESITE is none.")
        if self.app_env == "production" and self.auto_create_schema is True:
            raise ValueError("Disable AUTO_CREATE_SCHEMA in production and apply migrations explicitly.")
        return self

    @property
    def allowed_origins(self) -> list[str]:
        return self.frontend_origins.split(",")

    @property
    def should_auto_create_schema(self) -> bool:
        if self.auto_create_schema is not None:
            return self.auto_create_schema
        return self.app_env != "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
