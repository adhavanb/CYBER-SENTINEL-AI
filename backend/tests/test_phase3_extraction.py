"""Phase 3 tests: Hybrid regex + local Ollama qwen2.5:3b grounded extraction."""

from __future__ import annotations

from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import select

from app.api.v1.auth import reset_auth_security_state
from app.database.session import get_session_factory
from app.models.entities import AuditLog, ComplaintIndicator
from app.services.extraction_service import (
    clear_extraction_cache,
    extract_indicators_hybrid,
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


def _create_complaint(client: TestClient, headers: dict[str, str], narrative: str) -> str:
    res = client.post(
        "/api/v1/complaints",
        headers=headers,
        json={
            "district": "Chennai",
            "category": "UPI Fraud",
            "lossNumeric": 25000,
            "narrative": narrative,
            "intakeChannel": "Cyber Crime Portal",
        },
    )
    assert res.status_code == 201, res.text
    body = res.json()
    return body["complaint"]["id"] if "complaint" in body else body["id"]


def test_live_ollama_english_tamil_tanglish_and_cache(client: TestClient) -> None:
    clear_extraction_cache()
    headers = _auth_headers(client)

    # A. English complaint
    cid_en = _create_complaint(
        client,
        headers,
        "Victim sent Rs 15000 to fraudpay99@ybl via https://fake-kyc-portal.in and called +91 9876543210.",
    )
    r_en = client.post(f"/api/v1/complaints/{cid_en}/extract", headers=headers)
    assert r_en.status_code == 200
    body_en = r_en.json()
    assert body_en["count"] >= 3
    vals_en = {i["normalized_value"] for i in body_en["indicators"]}
    assert "fraudpay99@ybl" in vals_en
    assert "+919876543210" in vals_en

    # Cache hit on second call
    r_en_cached = client.post(f"/api/v1/complaints/{cid_en}/extract", headers=headers)
    assert r_en_cached.status_code == 200
    assert r_en_cached.json()["cached"] is True

    # B. Tamil Unicode complaint
    cid_ta = _create_complaint(
        client,
        headers,
        "புகார்தாரர் quickpay99@ybl என்ற UPI முகவரிக்கு 25000 ரூபாய் அனுப்பினார். எண் 9876543211.",
    )
    r_ta = client.post(f"/api/v1/complaints/{cid_ta}/extract", headers=headers)
    assert r_ta.status_code == 200
    vals_ta = {i["normalized_value"] for i in r_ta.json()["indicators"]}
    assert "quickpay99@ybl" in vals_ta
    assert "+919876543211" in vals_ta

    # C. Tanglish complaint
    cid_tg = _create_complaint(
        client,
        headers,
        "Enaku +919840011223 la irundhu call vanthuchu, merchant.desk@okicici ku panam anupinen.",
    )
    r_tg = client.post(f"/api/v1/complaints/{cid_tg}/extract", headers=headers)
    assert r_tg.status_code == 200
    vals_tg = {i["normalized_value"] for i in r_tg.json()["indicators"]}
    assert "merchant.desk@okicici" in vals_tg
    assert "+919840011223" in vals_tg


def test_edge_cases_hallucination_rejection_and_ollama_fallback(client: TestClient) -> None:
    clear_extraction_cache()
    headers = _auth_headers(client)

    # D, E, H: Multiple UPIs, URLs, phones, repeated identifiers (deterministic)
    with patch("app.services.extraction_service._call_ollama", return_value=([], "available")):
        res_multi = extract_indicators_hybrid(
            "c-multi",
            "Paid to alpha@ybl and beta@okaxis and alpha@ybl again. Link http://scam.example.com",
            use_cache=False,
        )
        upis = [i.normalized_value for i in res_multi.indicators if i.indicator_type == "UPI ID"]
        assert upis.count("alpha@ybl") == 1
        assert "beta@okaxis" in upis

        # F, G: No extractable indicators / misleading text
        res_none = extract_indicators_hybrid(
            "c-none",
            "Someone knocked on my door yesterday and asked about my bank.",
            use_cache=False,
        )
        assert res_none.indicators == []

    # I: Ollama unavailable -> REGEX_ONLY fallback
    with patch("app.services.extraction_service._call_ollama", return_value=([], "unavailable")):
        cid_fb = _create_complaint(client, headers, "Transfer to fallback99@ybl failed.")
        r_fb = client.post(f"/api/v1/complaints/{cid_fb}/extract", headers=headers)
        assert r_fb.status_code == 200
        assert r_fb.json()["extractionMethod"] == "REGEX_ONLY"
        assert r_fb.json()["aiServiceStatus"] == "unavailable"

    # J: Hallucination rejection gate (LLM invents indicator not in narrative)
    fake_llm = (
        [{"type": "UPI ID", "value": "invented@ybl", "source_text": "invented@ybl", "confidence": 0.99}],
        "available",
    )
    with patch("app.services.extraction_service._call_ollama", return_value=fake_llm):
        res_halluc = extract_indicators_hybrid(
            "c-halluc",
            "Only real99@okicici is in this text.",
            use_cache=False,
        )
        vals = {i.normalized_value for i in res_halluc.indicators}
        assert "invented@ybl" not in vals
        assert "real99@okicici" in vals

    # Verify PostgreSQL persistence & audit logs
    with get_session_factory()() as db:
        assert len(db.execute(select(ComplaintIndicator)).scalars().all()) >= 1
        actions = [a.action for a in db.execute(select(AuditLog)).scalars().all()]
        assert any("Indicator extraction" in a for a in actions)
