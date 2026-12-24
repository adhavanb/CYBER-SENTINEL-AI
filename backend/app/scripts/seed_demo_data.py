"""Idempotent CLI seed loader for the 4 demo officers in SYNTHETIC_SEED_DATA.json."""

from __future__ import annotations

import json
import os
from pathlib import Path

from sqlalchemy import select

from app.core.security import hash_password
from app.database.session import get_session_factory
from app.models.entities import User

SEED_FILE = Path(__file__).resolve().parents[3] / "backend-handoff" / "SYNTHETIC_SEED_DATA.json"


def seed_demo_officers() -> int:
    """Seed the 4 synthetic demo officers using SEED_DEMO_OFFICER_PASSWORD from env."""
    password = os.environ.get("SEED_DEMO_OFFICER_PASSWORD", "").strip()
    if not password:
        raise RuntimeError("SEED_DEMO_OFFICER_PASSWORD environment variable must be set.")
    if not SEED_FILE.exists():
        raise FileNotFoundError(f"Seed file not found: {SEED_FILE}")

    data = json.loads(SEED_FILE.read_text(encoding="utf-8"))
    officers = data.get("officers", [])
    created = 0
    with get_session_factory()() as db:
        for off in officers:
            email = str(off["email"]).strip().lower()
            existing = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
            if existing is None:
                db.add(
                    User(
                        id=str(off["id"]),
                        email=email,
                        full_name=str(off["name"]),
                        badge_number=off.get("badgeNumber"),
                        district=str(off.get("district", "Chennai")),
                        role=str(off.get("role", "investigator")),
                        password_hash=hash_password(password),
                        is_active=True,
                    )
                )
                created += 1
        db.commit()
    return created


if __name__ == "__main__":
    count = seed_demo_officers()
    print(f"Seeded {count} demo officer(s).")
