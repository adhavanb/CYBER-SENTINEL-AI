"""Pytest fixtures connected to real PostgreSQL test database."""

from __future__ import annotations

import os
from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text

TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL",
    "postgresql+psycopg://cyber_sentinel:cyber_sentinel@127.0.0.1:5432/cyber_sentinel_test",
)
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
