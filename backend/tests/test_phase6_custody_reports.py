"""Phase 6 tests: Evidence custody, SHA-256 verification, reports, PDF/DOCX/TXT exports, audit logs."""

from __future__ import annotations

import io
import zipfile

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


def test_phase6_evidence_custody_reports_exports_and_audit(client: TestClient) -> None:
    # Unauthenticated access rejected
    assert client.get("/api/v1/evidence").status_code == 401
    assert client.get("/api/v1/reports").status_code == 401
    assert client.get("/api/v1/audit-logs").status_code == 401

    headers = _auth_headers(client)
    c_res = client.post(
        "/api/v1/complaints",
        headers=headers,
        json={
            "district": "Chennai",
            "category": "Investment scam",
            "lossNumeric": 75000,
            "narrative": "Victim paid Rs 75000 to scam@ybl via https://example.com",
            "intakeChannel": "Cyber Crime Portal",
        },
    )
    assert c_res.status_code == 201
    cid = c_res.json()["complaint"]["id"] if "complaint" in c_res.json() else c_res.json()["id"]

    # 1. Register evidence (server SHA-256)
    ev_res = client.post(
        "/api/v1/evidence",
        headers=headers,
        json={
            "complaintId": cid,
            "type": "Screenshot",
            "title": "Landing page screenshot",
            "summary": "Captured landing page screenshot",
        },
    )
    assert ev_res.status_code == 201, ev_res.text
    ev_body = ev_res.json()
    ev_id = ev_body["id"]
    assert len(ev_body["sha256"]) == 64

    # 2. Verify evidence hash
    vh = client.get(f"/api/v1/evidence/{ev_id}/verify-hash", headers=headers)
    assert vh.status_code == 200
    assert vh.json()["integrityStatus"] == "VERIFIED"
    assert vh.json()["recordedSha256"] == ev_body["sha256"]

    # 3. Officer verification on evidence
    ver = client.patch(
        f"/api/v1/evidence/{ev_id}/verification",
        headers=headers,
        json={"status": "Officer Verified (Demo)", "note": "Hash confirmed"},
    )
    assert ver.status_code == 200

    # 4. Generate Investigation report & Section 94 BNSS Notice
    for r_type in ("Investigation report", "Section 94 BNSS Notice", "Draft preservation notice"):
        rep = client.post(
            "/api/v1/reports/generate",
            headers=headers,
            json={"complaintId": cid, "reportType": r_type},
        )
        assert rep.status_code == 201, rep.text
        rep_id = rep.json()["id"]

        # 5. Export TXT, PDF, DOCX
        txt = client.get(f"/api/v1/reports/{rep_id}/export?format=txt", headers=headers)
        assert txt.status_code == 200
        assert "DRAFT" in txt.text

        pdf = client.get(f"/api/v1/reports/{rep_id}/export?format=pdf", headers=headers)
        assert pdf.status_code == 200
        assert pdf.content.startswith(b"%PDF-1.4")

        docx = client.get(f"/api/v1/reports/{rep_id}/export?format=docx", headers=headers)
        assert docx.status_code == 200
        with zipfile.ZipFile(io.BytesIO(docx.content)) as zf:
            assert "word/document.xml" in zf.namelist()

    # 6. Audit logs
    logs = client.get("/api/v1/audit-logs", headers=headers)
    assert logs.status_code == 200
    actions = [entry["action"] for entry in logs.json()]
    assert "Evidence hash verified" in actions
    assert any("Report exported" in a for a in actions)
