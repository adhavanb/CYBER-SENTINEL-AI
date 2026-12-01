"""Comprehensive end-to-end backend tests against real PostgreSQL 15 + FastAPI."""

from __future__ import annotations

import io
import os
import subprocess
from pathlib import Path

import openpyxl
from fastapi.testclient import TestClient


BACKEND_DIR = Path(__file__).resolve().parents[1]


def _bootstrap_admin_and_users(client: TestClient) -> dict[str, dict[str, str]]:
    """Bootstrap admin, create investigator and analyst users, and return Bearer headers."""
    boot = client.post(
        "/api/v1/auth/bootstrap",
        json={
            "email": "admin@tnpolice-demo.invalid",
            "password": "AdminSecurePassword!2026",
            "full_name": "SP. Priya Nair",
            "district": "Chennai",
        },
    )
    assert boot.status_code == 201, boot.text
    admin_token = boot.json()["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    inv_res = client.post(
        "/api/v1/auth/users",
        headers=admin_headers,
        json={
            "email": "karthik@tnpolice-demo.invalid",
            "password": "OfficerPassword!2026",
            "full_name": "SI. Karthik R",
            "role": "investigator",
            "district": "Erode",
            "badge_number": "TN-CCW-401",
        },
    )
    assert inv_res.status_code == 201, inv_res.text

    analyst_res = client.post(
        "/api/v1/auth/users",
        headers=admin_headers,
        json={
            "email": "analyst@tnpolice-demo.invalid",
            "password": "AnalystPassword!2026",
            "full_name": "Anitha S (Analyst)",
            "role": "analyst",
            "district": "Coimbatore",
        },
    )
    assert analyst_res.status_code == 201, analyst_res.text

    inv_login = client.post(
        "/api/v1/auth/login",
        json={"email": "karthik@tnpolice-demo.invalid", "password": "OfficerPassword!2026"},
    )
    assert inv_login.status_code == 200
    inv_headers = {"Authorization": f"Bearer {inv_login.json()['access_token']}"}

    analyst_login = client.post(
        "/api/v1/auth/login",
        json={"email": "analyst@tnpolice-demo.invalid", "password": "AnalystPassword!2026"},
    )
    assert analyst_login.status_code == 200
    analyst_headers = {"Authorization": f"Bearer {analyst_login.json()['access_token']}"}

    return {
        "admin": admin_headers,
        "investigator": inv_headers,
        "analyst": analyst_headers,
    }


def test_database_connectivity_and_health_endpoint(client: TestClient) -> None:
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"
    assert body["mode"] == "FASTAPI_BACKEND"
    assert "No live NCRP" in body["disclaimer"]


def test_alembic_migrations_downgrade_and_upgrade_cleanly() -> None:
    alembic_bin = BACKEND_DIR / ".venv" / "bin" / "alembic"
    env = {**os.environ, "DATABASE_URL": os.environ["DATABASE_URL"]}
    down = subprocess.run(
        [str(alembic_bin), "-c", str(BACKEND_DIR / "alembic.ini"), "downgrade", "base"],
        capture_output=True,
        text=True,
        env=env,
        check=False,
    )
    assert down.returncode == 0, down.stderr

    up = subprocess.run(
        [str(alembic_bin), "-c", str(BACKEND_DIR / "alembic.ini"), "upgrade", "head"],
        capture_output=True,
        text=True,
        env=env,
        check=False,
    )
    assert up.returncode == 0, up.stderr


def test_authentication_bootstrap_lock_and_rbac_authorization(client: TestClient) -> None:
    # Unauthenticated request rejected with 401
    unauth = client.get("/api/v1/complaints")
    assert unauth.status_code == 401

    status_before = client.get("/api/v1/auth/status").json()
    assert status_before["bootstrap_required"] is True

    headers = _bootstrap_admin_and_users(client)

    # Second bootstrap attempt must fail with 409 Conflict
    second_boot = client.post(
        "/api/v1/auth/bootstrap",
        json={
            "email": "attacker@example.invalid",
            "password": "AnotherPassword!2026",
            "full_name": "Unauthorized",
        },
    )
    assert second_boot.status_code == 409

    # Wrong password rejected with 401
    bad_login = client.post(
        "/api/v1/auth/login",
        json={"email": "karthik@tnpolice-demo.invalid", "password": "wrong-password"},
    )
    assert bad_login.status_code == 401

    # Investigator cannot manage users (admin-only -> 403)
    inv_users = client.get("/api/v1/auth/users", headers=headers["investigator"])
    assert inv_users.status_code == 403

    # Analyst cannot create complaints (403)
    analyst_create = client.post(
        "/api/v1/complaints",
        headers=headers["analyst"],
        json={
            "district": "Chennai",
            "category": "Investment scam",
            "lossNumeric": 100000,
            "narrative": "Analyst should not be permitted to create complaints directly.",
        },
    )
    assert analyst_create.status_code == 403

    # Investigator creates complaint, cannot delete it (403), admin can delete it (204)
    created = client.post(
        "/api/v1/complaints",
        headers=headers["investigator"],
        json={
            "requestedId": "DEMO-CC-0601",
            "district": "Erode",
            "category": "Investment scam",
            "lossNumeric": 240000,
            "narrative": "Fictional complainant paid ₹2,40,000 to demo.sender@upi.invalid after call from +91 90000 00142.",
        },
    )
    assert created.status_code == 201
    assert client.delete("/api/v1/complaints/DEMO-CC-0601", headers=headers["investigator"]).status_code == 403
    assert client.delete("/api/v1/complaints/DEMO-CC-0601", headers=headers["admin"]).status_code == 204


def test_complaint_crud_pii_protection_and_duplicate_detection(client: TestClient) -> None:
    headers = _bootstrap_admin_and_users(client)

    # Sensitive victim PII field rejected by strict validation
    pii_res = client.post(
        "/api/v1/complaints",
        headers=headers["investigator"],
        json={
            "district": "Madurai",
            "category": "Investment scam",
            "lossNumeric": 75000,
            "narrative": "Complaint payload attempting to include forbidden victim PII.",
            "victimName": "Real Victim Name",
        },
    )
    assert pii_res.status_code == 422

    # Create valid complaint
    payload = {
        "requestedId": "DEMO-CC-0701",
        "district": "Coimbatore",
        "category": "Investment scam",
        "lossNumeric": 185000,
        "upiId": "demo.sender@upi.invalid",
        "phone": "+91 90000 00142",
        "domain": "portal-review.example.net",
        "narrative": "Fictional complainant transferred ₹1,85,000 to demo.sender@upi.invalid via portal-review.example.net.",
    }
    res = client.post("/api/v1/complaints", headers=headers["investigator"], json=payload)
    assert res.status_code == 201
    body = res.json()
    assert body["complaint"]["id"] == "DEMO-CC-0701"
    assert body["extractedCount"] == 3

    # Duplicate by requestedId rejected (409)
    dup_id = client.post("/api/v1/complaints", headers=headers["investigator"], json=payload)
    assert dup_id.status_code == 409

    # Duplicate by normalized content fingerprint (different ID) rejected (409)
    dup_fp_payload = {**payload, "requestedId": "DEMO-CC-0702"}
    dup_fp = client.post("/api/v1/complaints", headers=headers["investigator"], json=dup_fp_payload)
    assert dup_fp.status_code == 409

    # Read & Update complaint
    get_res = client.get("/api/v1/complaints/DEMO-CC-0701", headers=headers["investigator"])
    assert get_res.status_code == 200
    assert get_res.json()["district"] == "Coimbatore"

    patch_res = client.patch(
        "/api/v1/complaints/DEMO-CC-0701",
        headers=headers["investigator"],
        json={"status": "Under investigation", "note": "Initial UPI reference reviewed."},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "Under investigation"
    assert "Initial UPI reference reviewed." in patch_res.json()["officerNotes"]


def test_csv_and_xlsx_bulk_import_duplicate_and_invalid_handling(client: TestClient) -> None:
    headers = _bootstrap_admin_and_users(client)

    csv_content = "\n".join(
        [
            "CaseRef,ReportingDistrict,ScamCategory,LossINR,CaseSummary,UPIHandle,ContactPhone,PortalDomain",
            'DEMO-CC-0801,Chennai,Investment scam,220000,"Synthetic trading alert from +91 90000 00142 directing transfer to demo.sender@upi.invalid",demo.sender@upi.invalid,+91 90000 00142,portal-review.example.net',
            'DEMO-CC-0802,Madurai,Trading fraud,145000,"Synthetic VIP trading portal link directing transfer to demo.sender@upi.invalid",demo.sender@upi.invalid,+91 90000 00199,trade-vip.example.invalid',
            'DEMO-CC-0801,Chennai,Investment scam,220000,"Duplicate case reference row that must be blocked by server-side deduplication",demo.sender@upi.invalid,+91 90000 00142,portal-review.example.net',
            'DEMO-CC-0803,,Investment scam,-50,"Too short",,,',
        ]
    ).encode("utf-8")

    csv_res = client.post(
        "/api/v1/complaints/bulk-import-file",
        headers=headers["investigator"],
        files={"file": ("synthetic-batch.csv", csv_content, "text/csv")},
    )
    assert csv_res.status_code == 200, csv_res.text
    csv_body = csv_res.json()
    assert csv_body["importedIds"] == ["DEMO-CC-0801", "DEMO-CC-0802"]
    assert csv_body["skippedDuplicates"] == 1
    assert csv_body["invalidRejected"] == 1
    assert csv_body["totalExtracted"] >= 5

    # Also test real binary .xlsx upload via openpyxl
    wb = openpyxl.Workbook()
    ws = wb.active
    assert ws is not None
    ws.append(["CaseRef", "ReportingDistrict", "ScamCategory", "LossINR", "CaseSummary", "UPIHandle"])
    ws.append(
        [
            "DEMO-CC-0804",
            "Salem",
            "Impersonation fraud",
            98000,
            "Synthetic XLSX executive impersonation transfer to demo.sender@upi.invalid.",
            "demo.sender@upi.invalid",
        ]
    )
    buf = io.BytesIO()
    wb.save(buf)
    wb.close()

    xlsx_res = client.post(
        "/api/v1/complaints/bulk-import-file",
        headers=headers["investigator"],
        files={
            "file": (
                "synthetic-batch.xlsx",
                buf.getvalue(),
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
    )
    assert xlsx_res.status_code == 200, xlsx_res.text
    assert xlsx_res.json()["importedIds"] == ["DEMO-CC-0804"]


def test_end_to_end_workflow_graphs_evidence_risk_verification_and_report(client: TestClient) -> None:
    headers = _bootstrap_admin_and_users(client)

    # Create two linked complaints sharing demo.sender@upi.invalid
    for cid, dist in [("DEMO-CC-0901", "Erode"), ("DEMO-CC-0902", "Coimbatore")]:
        res = client.post(
            "/api/v1/complaints",
            headers=headers["investigator"],
            json={
                "requestedId": cid,
                "district": dist,
                "category": "Investment scam",
                "lossNumeric": 260000,
                "upiId": "demo.sender@upi.invalid",
                "phone": "+91 90000 00142",
                "domain": "portal-review.example.net",
                "narrative": f"Fictional case {cid} paid ₹2,60,000 to demo.sender@upi.invalid after visiting portal-review.example.net.",
            },
        )
        assert res.status_code == 201

    # Indicator relationships: demo.sender@upi.invalid linked to both complaints
    inds = client.get("/api/v1/indicators", headers=headers["investigator"]).json()
    upi_ind = next(i for i in inds if i["value"] == "demo.sender@upi.invalid")
    assert set(upi_ind["sourceComplaintIds"]) == {"DEMO-CC-0901", "DEMO-CC-0902"}

    # Step 4 Correlation
    corr = client.post("/api/v1/complaints/DEMO-CC-0901/correlate", headers=headers["investigator"])
    assert corr.status_code == 200
    assert "DEMO-CC-0902" in corr.json()["relatedComplaintIds"]
    assert "demo.sender@upi.invalid" in corr.json()["sharedIndicators"]

    # Step 5 Website analysis: blocks loopback SSRF target, accepts public synthetic domain
    ssrf_attempt = client.post(
        "/api/v1/complaints/DEMO-CC-0901/website-analysis",
        headers=headers["investigator"],
        json={"url": "http://127.0.0.1:8080/internal"},
    )
    assert ssrf_attempt.status_code == 400

    site = client.post(
        "/api/v1/complaints/DEMO-CC-0901/website-analysis",
        headers=headers["investigator"],
        json={"url": "https://portal-review.example.net/login"},
    )
    assert site.status_code == 200
    assert site.json()["domain"] == "portal-review.example.net"

    # Step 6 Payment analysis & Step 7 Risk assessment persistence
    pay = client.post("/api/v1/complaints/DEMO-CC-0901/payment-analysis", headers=headers["investigator"])
    assert pay.status_code == 200
    assert pay.json()[0]["repeatedCount"] == 2

    risk = client.post("/api/v1/complaints/DEMO-CC-0901/risk-assessment", headers=headers["investigator"])
    assert risk.status_code == 200
    assert risk.json()["compositeScore"] >= 70
    assert risk.json()["category"] == "Elevated"

    # Step 11 Evidence creation & indicator linkage + verification
    ev = client.post(
        "/api/v1/evidence",
        headers=headers["investigator"],
        json={
            "complaintId": "DEMO-CC-0901",
            "indicatorId": upi_ind["id"],
            "type": "UPI Payment Receipt",
            "title": "Fictional UPI receipt screenshot",
            "summary": "Synthetic receipt linking DEMO-CC-0901 to demo.sender@upi.invalid.",
        },
    )
    assert ev.status_code == 201
    ev_id = ev.json()["id"]
    assert upi_ind["id"] in ev.json()["indicatorIds"]
    assert len(ev.json()["sha256"]) == 64

    ev_verify = client.patch(
        f"/api/v1/evidence/{ev_id}/verification",
        headers=headers["investigator"],
        json={"status": "Officer Verified (Demo)", "note": "Hash verified"},
    )
    assert ev_verify.status_code == 200
    assert ev_verify.json()["custodyStatus"] == "Integrity verified"

    # Steps 8, 9, 10 — All 3 synchronized intelligence graphs
    fraud_graph = client.get("/api/v1/graphs/fraud-network", headers=headers["analyst"]).json()
    node_labels = {n["label"] for n in fraud_graph["nodes"]}
    assert {"DEMO-CC-0901", "DEMO-CC-0902", "demo.sender@upi.invalid"}.issubset(node_labels)
    assert any(e["relationType"] == "SHARED_UPI" and e["strength"] == "strong" for e in fraud_graph["edges"])

    sim_graph = client.get("/api/v1/graphs/behavioural-similarity", headers=headers["analyst"]).json()
    assert any(e["timingEvidence"] == "Unavailable" and "NOT AVAILABLE" in e["timingStatusNote"] for e in sim_graph["edges"])

    intel_graph = client.get("/api/v1/graphs/intelligence-network", headers=headers["analyst"]).json()
    assert intel_graph["nationalIntegrationActive"] is False
    assert any(n["level"] == "National" and n["isActive"] is False for n in intel_graph["nodes"])
    assert any(f["indicator"] == "demo.sender@upi.invalid" for f in intel_graph["crossLevelFlows"])

    # Step 12 Officer Verification (RBAC check: analyst blocked, investigator allowed across statuses)
    assert (
        client.post(
            "/api/v1/complaints/DEMO-CC-0901/verification",
            headers=headers["analyst"],
            json={"status": "Officer Verified (Demo)"},
        ).status_code
        == 403
    )
    for st in ["Needs Review", "Rejected", "Officer Verified (Demo)"]:
        v_res = client.post(
            "/api/v1/complaints/DEMO-CC-0901/verification",
            headers=headers["investigator"],
            json={"status": st, "note": f"Reviewed as {st}"},
        )
        assert v_res.status_code == 200
        assert v_res.json()["newStatus"] == st

    # Verify risk assessment and verification persisted on reload
    reloaded = client.get("/api/v1/complaints/DEMO-CC-0901", headers=headers["investigator"]).json()
    assert reloaded["verificationStatus"] == "Officer Verified (Demo)"
    assert reloaded["riskAssessment"]["compositeScore"] >= 70
    assert reloaded["websiteFinding"]["domain"] == "portal-review.example.net"

    # Step 13 Report Generation persisted in PostgreSQL
    rep = client.post(
        "/api/v1/reports/generate",
        headers=headers["investigator"],
        json={"complaintId": "DEMO-CC-0901", "reportType": "Investigation report"},
    )
    assert rep.status_code == 201
    rep_body = rep.json()
    assert "SYNTHETIC DEMO DATA" in rep_body["content"]
    assert "7. GRAPH RELATIONSHIP SUMMARY" in rep_body["content"]
    assert "9. INVESTIGATION LIMITATIONS" in rep_body["content"]
    assert "DEMO-CC-0902" in rep_body["content"]
    assert rep_body["verificationStatus"] == "Officer Verified (Demo)"

    # Audit logs recorded across all actions
    audits = client.get("/api/v1/audit-logs", headers=headers["admin"]).json()
    assert len(audits) >= 10
