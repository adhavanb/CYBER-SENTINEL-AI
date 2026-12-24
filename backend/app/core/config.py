"""Environment-driven application configuration for Cyber Sentinel AI backend."""

from __future__ import annotations

import os
import secrets
from functools import lru_cache
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Typed application settings loaded exclusively from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Cyber Sentinel AI Backend API"
    app_version: str = "1.0.0"
    app_env: str = Field(default="development", alias="APP_ENV")
    database_url: str = Field(
        default="postgresql+psycopg://cyber_sentinel:cyber_sentinel@127.0.0.1:5432/cyber_sentinel",
        alias="DATABASE_URL",
    )
    allowed_origins_raw: str = Field(
        default="http://localhost:3000,http://127.0.0.1:3000",
        alias="ALLOWED_ORIGINS",
    )
    jwt_secret_key: str = Field(default="", alias="JWT_SECRET_KEY")
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = Field(
        default=60,
        alias="ACCESS_TOKEN_EXPIRE_MINUTES",
    )
    bootstrap_admin_email: str = Field(default="", alias="BOOTSTRAP_ADMIN_EMAIL")
    bootstrap_admin_password: str = Field(default="", alias="BOOTSTRAP_ADMIN_PASSWORD")
    bootstrap_admin_name: str = Field(
        default="Cyber Crime Wing Administrator",
        alias="BOOTSTRAP_ADMIN_NAME",
    )
    max_upload_bytes: int = 5 * 1024 * 1024  # 5 MiB limit for CSV/XLSX imports
    ollama_base_url: str = Field(default="http://127.0.0.1:11434", alias="OLLAMA_BASE_URL")
    ollama_model: str = Field(default="qwen2.5:3b", alias="OLLAMA_MODEL")
    ollama_timeout_seconds: float = Field(default=30.0, alias="OLLAMA_TIMEOUT_SECONDS")
    sandbox_worker_url: str = Field(default="http://127.0.0.1:8090", alias="SANDBOX_WORKER_URL")
    sandbox_auth_token: str = Field(default="", alias="SANDBOX_AUTH_TOKEN")

    @property
    def allowed_origins(self) -> list[str]:
        origins = [
            origin.strip()
            for origin in self.allowed_origins_raw.split(",")
            if origin.strip() and origin.strip() != "*"
        ]
        return origins or ["http://localhost:3000"]


# Process-local ephemeral signing secret when JWT_SECRET_KEY is unset in dev/test
_EPHEMERAL_JWT_SECRET: str = secrets.token_urlsafe(48)


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


def get_jwt_signing_key() -> str:
    env_key = os.environ.get("JWT_SECRET_KEY", "").strip()
    if env_key:
        return env_key
    configured = get_settings().jwt_secret_key.strip()
    if configured:
        return configured
    if get_settings().app_env.strip().lower() == "production":
        raise RuntimeError("JWT_SECRET_KEY must be configured when APP_ENV=production.")
    return _EPHEMERAL_JWT_SECRET
