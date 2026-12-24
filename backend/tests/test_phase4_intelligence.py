"""Phase 4 tests: Correlation, Payment Analysis, Risk Scoring, and 3 Intelligence Graphs."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.api.v1.auth import reset_auth_security_state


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


def _create_complaint(client: TestClient, headers: dict[str, str], narrative: str, district: str = "Chennai") -> str:
    res = client.post(
        "/api/v1/complaints",
        headers=headers,
        json={
            "district": district,
            "category": "UPI Fraud",
            "lossNumeric": 45000,
            "narrative": narrative,
            "intakeChannel": "Cyber Crime Portal",
        },
    )
    assert res.status_code == 201, res.text
    body = res.json()
    return body["complaint"]["id"] if "complaint" in body else body["id"]


def test_phase4_correlation_payment_risk_and_graphs(client: TestClient) -> None:
    # Unauthenticated access rejected
    assert client.get("/api/v1/graphs/fraud-network").status_code == 401
    assert client.get("/api/v1/graphs/behavioural-similarity").status_code == 401
    assert client.get("/api/v1/graphs/intelligence-network").status_code == 401

    headers = _auth_headers(client)
    c1 = _create_complaint(
        client,
        headers,
        "Victim paid Rs 45000 to sharedfraud@ybl and called +919876543210.",
        district="Chennai",
    )
    c2 = _create_complaint(
        client,
        headers,
        "Second victim also paid to sharedfraud@ybl via +919876543210.",
        district="Coimbatore",
    )

    # 1. Correlation
    corr = client.post(f"/api/v1/complaints/{c1}/correlate", headers=headers)
    assert corr.status_code == 200, corr.text
    corr_body = corr.json()
    assert "complaintId" in corr_body
    assert "matchedCampaignId" in corr_body

    # 2. Payment Analysis
    pay = client.post(f"/api/v1/complaints/{c1}/payment-analysis", headers=headers)
    assert pay.status_code == 200, pay.text
    assert isinstance(pay.json(), list)

    # 3. Risk Score (canonical /risk-score)
    risk = client.post(f"/api/v1/complaints/{c1}/risk-score", headers=headers)
    assert risk.status_code == 200, risk.text
    r_body = risk.json()
    assert 0 <= r_body["compositeScore"] <= 100
    assert "factors" in r_body

    # 4. Fraud Network Graph
    fg = client.get("/api/v1/graphs/fraud-network", headers=headers)
    assert fg.status_code == 200, fg.text
    fg_body = fg.json()
    assert "nodes" in fg_body and "edges" in fg_body

    # 5. Behavioural Similarity Graph
    bs = client.get("/api/v1/graphs/behavioural-similarity", headers=headers)
    assert bs.status_code == 200, bs.text
    assert "campaigns" in bs.json() and "edges" in bs.json()

    # 6. Intelligence Network Graph (L1-L5 with L5 National disabled)
    ig = client.get("/api/v1/graphs/intelligence-network", headers=headers)
    assert ig.status_code == 200, ig.text
    ig_body = ig.json()
    assert "nodes" in ig_body
    national_nodes = [n for n in ig_body["nodes"] if "National" in str(n.get("label", "")) or n.get("level") == "National"]
    if national_nodes:
        assert any(n.get("isActive") is False or n.get("disabled") is True for n in national_nodes)

    # 7. Canonical /indicators/{id}/verify
    inds = client.get("/api/v1/indicators", headers=headers).json()
    if inds:
        ind_id = inds[0]["id"]
        ver = client.patch(
            f"/api/v1/indicators/{ind_id}/verify",
            headers=headers,
            json={"status": "Officer Verified (Demo)", "note": "Verified in Phase 4 test"},
        )
        assert ver.status_code == 200, ver.text
