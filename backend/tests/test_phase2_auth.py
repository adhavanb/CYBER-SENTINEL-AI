"""Phase 2 security & authentication tests: Argon2id, JWT, JTI revocation, lockout, RBAC, audit."""

from __future__ import annotations

import base64
import hashlib
import secrets

from fastapi.testclient import TestClient
from sqlalchemy import select

from app.api.v1.auth import reset_auth_security_state
from app.core.security import create_access_token, hash_password, verify_password
from app.database.session import get_session_factory
from app.models.entities import AuditLog, User


def _legacy_scrypt_hash(password: str) -> str:
    salt = secrets.token_bytes(16)
    derived = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=2**14, r=8, p=1, dklen=32)
    return (
        f"scrypt${2**14}$8$1$"
        f"{base64.b64encode(salt).decode('ascii')}$"
        f"{base64.b64encode(derived).decode('ascii')}"
    )


def test_argon2id_hashing_and_legacy_scrypt_rehash(client: TestClient) -> None:
    reset_auth_security_state()
    hashed = hash_password("StrongOfficerPass!2026")
    assert hashed.startswith("$argon2id$")
    assert verify_password("StrongOfficerPass!2026", hashed)
    assert not verify_password("WrongPass!2026", hashed)

    # Seed user with legacy scrypt hash and verify transparent rehash on login
    with get_session_factory()() as db:
        db.add(
            User(
                email="legacy@tnpolice-demo.invalid",
                full_name="SI. Karthik R",
                district="Erode",
                role="investigator",
                password_hash=_legacy_scrypt_hash("LegacyPass!2026"),
                is_active=True,
            )
        )
        db.commit()

    res = client.post(
        "/api/v1/auth/login",
        json={"email": "legacy@tnpolice-demo.invalid", "password": "LegacyPass!2026"},
    )
    assert res.status_code == 200

    # Also verify frontend {"identifier": ...} contract works
    id_res = client.post(
        "/api/v1/auth/login",
        json={"identifier": "legacy@tnpolice-demo.invalid", "password": "LegacyPass!2026"},
    )
    assert id_res.status_code == 200

    with get_session_factory()() as db:
        user = db.execute(
            select(User).where(User.email == "legacy@tnpolice-demo.invalid")
        ).scalar_one()
        assert user.password_hash.startswith("$argon2id$")


def test_login_lockout_jwt_revocation_rbac_and_audit(client: TestClient) -> None:
    reset_auth_security_state()
    # Bootstrap admin
    boot = client.post(
        "/api/v1/auth/bootstrap",
        json={
            "email": "admin@tnpolice-demo.invalid",
            "password": "AdminSecurePassword!2026",
            "full_name": "SP. Priya Nair",
            "district": "Chennai",
        },
    )
    assert boot.status_code == 201
    admin_token = boot.json()["access_token"]

    # Create investigator
    inv_res = client.post(
        "/api/v1/auth/users",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "email": "karthik.r@tnpolice-demo.invalid",
            "password": "OfficerPassword!2026",
            "full_name": "SI. Karthik R",
            "role": "investigator",
            "district": "Erode",
            "badge_number": "TN-CCW-1042",
        },
    )
    assert inv_res.status_code == 201

    # 1. Wrong password x5 -> account lockout
    for _ in range(5):
        bad = client.post(
            "/api/v1/auth/login",
            json={"email": "karthik.r@tnpolice-demo.invalid", "password": "WrongPassword!"},
        )
        assert bad.status_code == 401

    locked = client.post(
        "/api/v1/auth/login",
        json={"email": "karthik.r@tnpolice-demo.invalid", "password": "OfficerPassword!2026"},
    )
    assert locked.status_code == 401
    assert "locked" in locked.json()["detail"].lower()

    # 2. Admin /me & RBAC check
    me_res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {admin_token}"})
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "admin@tnpolice-demo.invalid"

    # 3. Invalid & expired JWT rejection
    assert client.get("/api/v1/auth/me", headers={"Authorization": "Bearer invalid.jwt.token"}).status_code == 401
    expired_token, _ = create_access_token(
        subject="00000000-0000-0000-0000-000000000000",
        email="admin@tnpolice-demo.invalid",
        full_name="SP. Priya Nair",
        role="admin",
        expires_minutes=-1,
    )
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {expired_token}"}).status_code == 401

    # 4. Logout & JTI revocation
    out = client.post("/api/v1/auth/logout", headers={"Authorization": f"Bearer {admin_token}"})
    assert out.status_code == 200
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {admin_token}"}).status_code == 401

    # 5. Audit log generation
    with get_session_factory()() as db:
        actions = [row.action for row in db.execute(select(AuditLog)).scalars().all()]
        assert "auth.login.locked" in actions
        assert "Officer signed out (JWT revoked)" in actions
