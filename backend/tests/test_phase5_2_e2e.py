"""Phase 5.2 tests: Egress proxy DNS-pinning, production fail-closed DNS, and FastAPI E2E."""

from __future__ import annotations

import socket
import sys
from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app.api.v1.auth import reset_auth_security_state
from app.core.config import get_settings
from app.database.session import get_session_factory
from app.models.entities import AuditLog, WebsiteInvestigation
from app.services.sandbox_service import InvalidTargetUrlError, resolve_and_validate_host

SANDBOX_DIR = Path(__file__).resolve().parents[1] / "sandbox"
if str(SANDBOX_DIR) not in sys.path:
    sys.path.insert(0, str(SANDBOX_DIR))

from egress_proxy import resolve_and_pin  # noqa: E402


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


def test_egress_proxy_blocks_private_and_rebinding() -> None:
    for host in ("localhost", "127.0.0.1", "10.0.0.1", "172.16.0.1", "192.168.1.1", "169.254.169.254", "::1"):
        with pytest.raises(PermissionError):
            resolve_and_pin(host, 443)

    # DNS rebinding in egress proxy
    fake = [(socket.AF_INET, socket.SOCK_STREAM, 6, "", ("127.0.0.1", 0))]
    with patch("egress_proxy.socket.getaddrinfo", return_value=fake):
        with pytest.raises(PermissionError):
            resolve_and_pin("rebind.example.com", 443)


def test_production_dns_fails_closed() -> None:
    settings = get_settings()
    orig_env = settings.app_env
    try:
        settings.app_env = "production"
        with patch("app.services.sandbox_service.socket.getaddrinfo", side_effect=socket.gaierror("NXDOMAIN")):
            with pytest.raises(InvalidTargetUrlError):
                resolve_and_validate_host("nonexistent.example.net")
    finally:
        settings.app_env = orig_env


def test_fastapi_website_analysis_e2e_persistence(client: TestClient) -> None:
    headers = _auth_headers(client)
    c_res = client.post(
        "/api/v1/complaints",
        headers=headers,
        json={
            "district": "Chennai",
            "category": "Phishing",
            "lossNumeric": 15000,
            "narrative": "Phishing site https://example.com",
            "intakeChannel": "Cyber Crime Portal",
        },
    )
    assert c_res.status_code == 201
    cid = c_res.json()["complaint"]["id"] if "complaint" in c_res.json() else c_res.json()["id"]

    res = client.post(
        f"/api/v1/complaints/{cid}/website-analysis",
        headers=headers,
        json={"url": "https://example.com"},
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["url"] == "https://example.com"
    assert body["domain"] == "example.com"

    with get_session_factory()() as db:
        invs = db.execute(select(WebsiteInvestigation)).scalars().all()
        assert len(invs) >= 1
        actions = [a.action for a in db.execute(select(AuditLog)).scalars().all()]
        assert any("website" in a.lower() for a in actions)
