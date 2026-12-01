"""Cyber Sentinel AI — FastAPI Application Entrypoint."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select

from app.api.v1 import api_v1_router
from app.core.config import get_settings
from app.core.constants import PLATFORM_SAFELY_SCOPED_NOTICE
from app.core.security import hash_password
from app.database.session import check_database_health, get_session_factory
from app.models.entities import User
from app.repositories.investigation_repo import ensure_reference_topology
from app.schemas.investigation import HealthResponse


def _bootstrap_env_admin_if_configured() -> None:
    """Optionally bootstrap initial admin from server-side environment variables only."""
    settings = get_settings()
    email = settings.bootstrap_admin_email.strip().lower()
    password = settings.bootstrap_admin_password.strip()
    if not email or not password:
        return
    try:
        with get_session_factory()() as db:
            existing = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
            if existing is None:
                db.add(
                    User(
                        email=email,
                        full_name=settings.bootstrap_admin_name.strip() or "Administrator",
                        district="Chennai",
                        role="admin",
                        password_hash=hash_password(password),
                        is_active=True,
                    )
                )
            ensure_reference_topology(db)
            db.commit()
    except Exception:  # noqa: BLE001 — defer gracefully if DB is not yet migrated
        return


@asynccontextmanager
async def lifespan(_: FastAPI):
    _bootstrap_env_admin_if_configured()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "Versioned REST API for Cyber Sentinel AI backed by PostgreSQL & SQLAlchemy. "
            "No live NCRP or police database connectivity."
        ),
        lifespan=lifespan,
    )

    # Strict CORS allowlist — never wildcard '*' with authenticated endpoints
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @app.middleware("http")
    async def add_security_headers(request: Request, call_next) -> Response:
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Cache-Control"] = "no-store"
        return response

    @app.get("/health", response_model=HealthResponse, tags=["System Health"])
    @app.get("/api/v1/health", response_model=HealthResponse, tags=["System Health"])
    def health() -> HealthResponse:
        ok, db_state = check_database_health()
        return HealthResponse(
            status="ok" if ok else "degraded",
            service=settings.app_name,
            version=settings.app_version,
            database=db_state,
            disclaimer=PLATFORM_SAFELY_SCOPED_NOTICE,
        )

    app.include_router(api_v1_router)
    return app


app = create_app()
