"""Phase 5 tests: SSRF protection, 3-redirect limit, DNS rebinding, screenshot SHA-256, audit."""

from __future__ import annotations

import hashlib
import socket
from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.api.v1.auth import reset_auth_security_state
from app.database.session import get_session_factory
from app.models.entities import AuditLog
from app.services.sandbox_service import (
    InvalidTargetUrlError,
    MAX_REDIRECTS,
    SsrfBlockedError,
    TooManyRedirectsError,
    save_screenshot_with_sha256,
    validate_redirect_hop,
    validate_target_url,
)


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


def _create_complaint(client: TestClient, headers: dict[str, str]) -> str:
    res = client.post(
        "/api/v1/complaints",
        headers=headers,
        json={
            "district": "Chennai",
            "category": "Phishing",
            "lossNumeric": 10000,
            "narrative": "Victim received phishing link https://example.com",
            "intakeChannel": "Cyber Crime Portal",
        },
    )
    assert res.status_code == 201
    body = res.json()
    return body["complaint"]["id"] if "complaint" in body else body["id"]


def test_ssrf_blocking_and_audit_logging(client: TestClient) -> None:
    headers = _auth_headers(client)
    cid = _create_complaint(client, headers)

    blocked_urls = [
        "http://127.0.0.1:8000/api/v1/health",
        "http://localhost:5432",
        "http://[::1]/",
        "http://10.0.0.1/admin",
        "http://172.16.0.1/",
        "http://192.168.1.1/",
        "http://169.254.169.254/latest/meta-data/",
    ]
    for url in blocked_urls:
        res = client.post(
            f"/api/v1/complaints/{cid}/website-analysis",
            headers=headers,
            json={"url": url},
        )
        assert res.status_code == 403, f"Expected 403 for {url}, got {res.status_code}"

    # Unsupported protocols & embedded credentials -> 422
    for bad_url in [
        "file:///etc/passwd",
        "gopher://127.0.0.1:6379/",
        "https://user:pass@example.com/",
    ]:
        res = client.post(
            f"/api/v1/complaints/{cid}/website-analysis",
            headers=headers,
            json={"url": bad_url},
        )
        assert res.status_code == 422, f"Expected 422 for {bad_url}, got {res.status_code}"

    # Verify audit_logs recorded website.ssrf_blocked
    with get_session_factory()() as db:
        actions = [a.action for a in db.execute(select(AuditLog)).scalars().all()]
        assert "website.ssrf_blocked" in actions


def test_redirect_limit_3_dns_rebinding_and_screenshot_sha256(tmp_path: Path) -> None:
    assert MAX_REDIRECTS == 3

    # Redirect > 3 hops blocked
    with pytest.raises(TooManyRedirectsError):
        validate_redirect_hop("https://example.com/hop4", current_hops=3)

    # Redirect to private IP blocked
    with pytest.raises(SsrfBlockedError):
        validate_redirect_hop("http://169.254.169.254/latest/meta-data/", current_hops=1)

    # DNS rebinding: public-looking domain resolving to 127.0.0.1
    fake_addrinfo = [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("127.0.0.1", 0))]
    with patch("app.services.sandbox_service.socket.getaddrinfo", return_value=fake_addrinfo):
        with pytest.raises(SsrfBlockedError):
            validate_target_url("https://rebind-attack.example.com")

    # Screenshot SHA-256 verification
    sample_png = b"\x89PNG\r\n\x1a\nfake-screenshot-bytes"
    ref, sha = save_screenshot_with_sha256(sample_png, storage_dir=tmp_path)
    assert ref.startswith("private://screenshots/scr_")
    assert sha == hashlib.sha256(sample_png).hexdigest()
    assert len(sha) == 64
