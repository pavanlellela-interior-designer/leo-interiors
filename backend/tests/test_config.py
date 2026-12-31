import pytest
from pydantic import ValidationError

from backend.app.config import Settings
from backend.app.database import normalize_database_url


def test_postgres_urls_use_the_declared_psycopg_driver() -> None:
    assert normalize_database_url("postgres://user:pass@db/studio") == (
        "postgresql+psycopg://user:pass@db/studio"
    )
    assert normalize_database_url("postgresql://user:pass@db/studio") == (
        "postgresql+psycopg://user:pass@db/studio"
    )
    assert normalize_database_url("sqlite:///./backend/aangan.db") == (
        "sqlite:///./backend/aangan.db"
    )


def test_production_settings_require_secure_cookies_and_exact_origins() -> None:
    with pytest.raises(ValidationError, match="COOKIE_SECURE"):
        Settings(
            _env_file=None,
            app_env="production",
            frontend_origins="https://studio.example",
        )

    with pytest.raises(ValidationError, match="AUTO_CREATE_SCHEMA"):
        Settings(
            _env_file=None,
            app_env="production",
            cookie_secure=True,
            auto_create_schema=True,
            frontend_origins="https://studio.example",
            public_site_url="https://studio.example",
        )

    with pytest.raises(ValidationError, match="exact HTTP or HTTPS origins"):
        Settings(
            _env_file=None,
            app_env="production",
            cookie_secure=True,
            frontend_origins="*",
        )


def test_production_defaults_to_explicit_migrations() -> None:
    settings = Settings(
        _env_file=None,
        app_env="production",
        cookie_secure=True,
        frontend_origins="https://studio.example/",
        public_site_url="https://studio.example/",
    )

    assert settings.allowed_origins == ["https://studio.example"]
    assert settings.public_site_url == "https://studio.example"
    assert settings.should_auto_create_schema is False
