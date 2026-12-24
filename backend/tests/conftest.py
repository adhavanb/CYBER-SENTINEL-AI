"""Pytest fixtures connected to real PostgreSQL test database."""

from __future__ import annotations

import os
from collections.abc import Generator
from pathlib import Path
from urllib.parse import urlparse

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text


def _load_test_database_url() -> str:
    """Load TEST_DATABASE_URL from env or backend/.env, never hardcoding credentials."""
    url = os.environ.get("TEST_DATABASE_URL", "").strip()
    if not url:
        env_file = Path(__file__).resolve().parents[1] / ".env"
        if env_file.exists():
            for line in env_file.read_text(encoding="utf-8").splitlines():
                stripped = line.strip()
                if stripped and not stripped.startswith("#") and "=" in stripped:
                    key, _, val = stripped.partition("=")
                    if key.strip() == "TEST_DATABASE_URL" and val.strip():
                        url = val.strip()
                        break
    if not url:
        raise RuntimeError(
            "TEST_DATABASE_URL must be set in the environment or backend/.env."
        )
    db_name = urlparse(url).path.lstrip("/")
    if not db_name or db_name == "cyber_sentinel":
        raise RuntimeError(
            f"Refusing to run pytest against development database ({db_name!r}). "
            "TEST_DATABASE_URL must target a separate test database (e.g. cyber_sentinel_test)."
        )
    return url


TEST_DATABASE_URL = _load_test_database_url()
os.environ["DATABASE_URL"] = TEST_DATABASE_URL

from app.database.base import Base  # noqa: E402
from app.database.session import configure_database, get_engine  # noqa: E402
from app.main import create_app  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def setup_test_database() -> Generator[None, None, None]:
    engine = configure_database(TEST_DATABASE_URL)
    Base.metadata.create_all(bind=engine)
    yield
    engine.dispose()


@pytest.fixture(autouse=True)
def clean_tables() -> Generator[None, None, None]:
    """Truncate all domain tables cleanly between tests so every test starts isolated."""
    engine = get_engine()
    table_names = [table.name for table in reversed(Base.metadata.sorted_tables)]
    with engine.begin() as conn:
        conn.execute(
            text(f"TRUNCATE TABLE {', '.join(table_names)} RESTART IDENTITY CASCADE")
        )
    yield


@pytest.fixture()
def client() -> Generator[TestClient, None, None]:
    app = create_app()
    with TestClient(app) as test_client:
        yield test_client
