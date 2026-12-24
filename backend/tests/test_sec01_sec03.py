"""Targeted security tests for SEC-01 (fail-closed JWT secret) and SEC-03 (evidence file re-hash)."""

from __future__ import annotations

import hashlib
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.api.v1.auth import reset_auth_security_state
from app.core.config import get_jwt_signing_key, get_settings
from app.database.session import get_session_factory
from app.models.entities import EvidenceItem


def _auth_headers(client: TestClient) -> dict[str, str]:
    reset_auth_security_state()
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
    return {"Authorization": f"Bearer {boot.json()['access_token']}"}


def test_sec01_jwt_secret_fails_closed_in_production(monkeypatch: pytest.MonkeyPatch) -> None:
    settings = get_settings()
    orig_env = settings.app_env
    orig_key = settings.jwt_secret_key
    try:
        monkeypatch.delenv("JWT_SECRET_KEY", raising=False)
        settings.app_env = "production"
        settings.jwt_secret_key = ""
        with pytest.raises(RuntimeError, match="JWT_SECRET_KEY"):
            get_jwt_signing_key()

        settings.jwt_secret_key = "test-prod-secret-value-not-logged"
        assert get_jwt_signing_key() == "test-prod-secret-value-not-logged"

        settings.app_env = "development"
        settings.jwt_secret_key = ""
        assert len(get_jwt_signing_key()) > 16
    finally:
        settings.app_env = orig_env
        settings.jwt_secret_key = orig_key


def test_sec03_evidence_hash_recomputes_stored_file_bytes(client: TestClient) -> None:
    # Unauthorized access rejected
    assert client.get("/api/v1/evidence/EVD-0001/verify-hash").status_code == 401

    headers = _auth_headers(client)
    c_res = client.post(
        "/api/v1/complaints",
        headers=headers,
        json={
            "district": "Chennai",
            "category": "Phishing",
            "lossNumeric": 10000,
            "narrative": "Phishing https://example.com",
            "intakeChannel": "Cyber Crime Portal",
        },
    )
    assert c_res.status_code == 201
    cid = c_res.json()["complaint"]["id"] if "complaint" in c_res.json() else c_res.json()["id"]

    ev_res = client.post(
        "/api/v1/evidence",
        headers=headers,
        json={
            "complaintId": cid,
            "type": "Screenshot",
            "title": "Test screenshot",
            "summary": "Hash test",
        },
    )
    assert ev_res.status_code == 201
    ev_id = ev_res.json()["id"]

    storage_dir = Path(__file__).resolve().parents[1] / "storage" / "screenshots"
    storage_dir.mkdir(parents=True, exist_ok=True)
    test_file = storage_dir / "sec03_test.png"
    sample_bytes = b"\x89PNG\r\n\x1a\nsec03-valid"
    test_file.write_bytes(sample_bytes)
    expected_sha = hashlib.sha256(sample_bytes).hexdigest()

    try:
        with get_session_factory()() as db:
            item = db.query(EvidenceItem).filter(EvidenceItem.evidence_code == ev_id).one()
            item.summary = "private://screenshots/sec03_test.png"
            item.sha256 = expected_sha
            db.commit()

        # 1. Valid unchanged evidence
        r_ok = client.get(f"/api/v1/evidence/{ev_id}/verify-hash", headers=headers)
        assert r_ok.status_code == 200
        assert r_ok.json()["integrityStatus"] == "VERIFIED"
        assert r_ok.json()["actualSha256"] == expected_sha

        # 2. Modified evidence -> MISMATCH
        test_file.write_bytes(b"\x89PNG\r\n\x1a\nsec03-TAMPERED")
        r_bad = client.get(f"/api/v1/evidence/{ev_id}/verify-hash", headers=headers)
        assert r_bad.status_code == 200
        assert r_bad.json()["integrityStatus"] == "MISMATCH"

        # 3. Missing evidence file -> FILE_MISSING
        test_file.unlink()
        r_miss = client.get(f"/api/v1/evidence/{ev_id}/verify-hash", headers=headers)
        assert r_miss.status_code == 200
        assert r_miss.json()["integrityStatus"] == "FILE_MISSING"

        # 4. Path traversal -> INVALID_PATH
        with get_session_factory()() as db:
            item = db.query(EvidenceItem).filter(EvidenceItem.evidence_code == ev_id).one()
            item.summary = "private://screenshots/../../.env"
            db.commit()
        r_trav = client.get(f"/api/v1/evidence/{ev_id}/verify-hash", headers=headers)
        assert r_trav.status_code == 200
        assert r_trav.json()["integrityStatus"] == "INVALID_PATH"
    finally:
        if test_file.exists():
            test_file.unlink()
