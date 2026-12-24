"""Indicators, Evidence Management, 3 Synchronized Graphs, Investigation Reports, and Audit Logs."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.security import get_current_user, require_roles
from app.database.session import get_db
from app.models.entities import (
    AuditLog,
    ComplaintIndicator,
    EvidenceItem,
    Indicator,
    InvestigationReport,
    OfficerVerification,
    User,
)
from app.repositories.investigation_repo import (
    _mark_step,
    _sync_intelligence_edge_for_indicator,
    append_audit_log,
    build_behavioural_similarity_graph,
    build_fraud_network_graph,
    build_intelligence_network_graph,
    generate_and_persist_report,
    resolve_complaint,
    serialize_evidence,
    serialize_indicator,
    upsert_indicator_link,
)
from app.schemas.investigation import (
    AuditLogOut,
    BehaviouralSimilarityGraphResponse,
    EvidenceCreateRequest,
    EvidenceOut,
    FraudGraphResponse,
    IndicatorCreateRequest,
    IndicatorOut,
    IntelligenceNetworkGraphResponse,
    ReportGenerateRequest,
    ReportOut,
    VerificationUpdateRequest,
)
from app.services.analytics import compute_evidence_sha256, format_timestamp

router = APIRouter(tags=["Indicators, Evidence, Graphs & Reports"])


# ---------------------------------------------------------------------------
# Indicators
# ---------------------------------------------------------------------------


@router.get("/indicators", response_model=list[IndicatorOut])
def list_indicators(
    complaint_id: str | None = Query(default=None),
    node_type: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[IndicatorOut]:
    stmt = (
        select(Indicator)
        .options(
            selectinload(Indicator.campaign),
            selectinload(Indicator.complaint_links).selectinload(ComplaintIndicator.complaint),
            selectinload(Indicator.evidence_items),
        )
        .order_by(Indicator.last_observed.desc())
    )
    if node_type:
        stmt = stmt.where(Indicator.node_type == node_type.strip())
    rows = db.execute(stmt).scalars().all()
    serialized = [serialize_indicator(i) for i in rows]
    if complaint_id:
        serialized = [i for i in serialized if complaint_id in i["sourceComplaintIds"]]
    return [IndicatorOut(**item) for item in serialized]


@router.post("/indicators", response_model=IndicatorOut, status_code=status.HTTP_201_CREATED)
def extract_or_link_indicator(
    payload: IndicatorCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "approver", "investigator")),
) -> IndicatorOut:
    complaint = resolve_complaint(db, payload.complaintId)
    if complaint is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found.")

    indicator = upsert_indicator_link(
        db,
        complaint=complaint,
        value=payload.value,
        node_type=payload.nodeType,
        provenance="OFFICER_EXTRACTION",
        platform_tag=payload.platformTag,
        note=payload.note,
    )
    complaint.completed_steps_json = _mark_step(
        list(complaint.completed_steps_json or []), "extraction"
    )
    append_audit_log(
        db,
        user=current_user,
        complaint_uuid=complaint.id,
        action=f"Indicator linked ({payload.nodeType})",
        target=payload.value.strip(),
        result="Success",
    )
    db.commit()

    hydrated = db.execute(
        select(Indicator)
        .options(
            selectinload(Indicator.campaign),
            selectinload(Indicator.complaint_links).selectinload(ComplaintIndicator.complaint),
            selectinload(Indicator.evidence_items),
        )
        .where(Indicator.id == indicator.id)
    ).scalar_one()
    return IndicatorOut(**serialize_indicator(hydrated))


@router.patch("/indicators/{indicator_id}/verify", response_model=IndicatorOut)
@router.patch("/indicators/{indicator_id}/verification", response_model=IndicatorOut)
def verify_indicator(
    indicator_id: str,
    payload: VerificationUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "approver", "investigator")),
) -> IndicatorOut:
    ind = db.execute(
        select(Indicator)
        .options(
            selectinload(Indicator.campaign),
            selectinload(Indicator.complaint_links).selectinload(ComplaintIndicator.complaint),
            selectinload(Indicator.evidence_items),
        )
        .where((Indicator.indicator_code == indicator_id) | (Indicator.id == indicator_id))
    ).scalar_one_or_none()
    if ind is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Indicator not found.")

    previous = ind.verification_status
    ind.verification_status = payload.status
    ind.status = (
        "Officer Verified (Demo)"
        if payload.status == "Officer Verified (Demo)"
        else "Flagged · Needs Review"
        if payload.status == "Needs Review"
        else "Rejected Lead"
        if payload.status == "Rejected"
        else "Extracted · Unverified"
    )
    _sync_intelligence_edge_for_indicator(db, ind)

    first_complaint_id = ind.complaint_links[0].complaint_id if ind.complaint_links else None
    if first_complaint_id:
        db.add(
            OfficerVerification(
                complaint_id=first_complaint_id,
                indicator_id=ind.id,
                officer_user_id=current_user.id,
                target_type="indicator",
                previous_status=previous,
                new_status=payload.status,
                officer_name=current_user.full_name,
                note=(payload.note or "").strip(),
                verified_at=datetime.now(timezone.utc),
            )
        )
    append_audit_log(
        db,
        user=current_user,
        complaint_uuid=first_complaint_id,
        action=f"Indicator verification set to {payload.status}",
        target=ind.value,
        result="Success",
    )
    db.commit()
    return IndicatorOut(**serialize_indicator(ind))


# ---------------------------------------------------------------------------
# Evidence Management
# ---------------------------------------------------------------------------


@router.get("/evidence", response_model=list[EvidenceOut])
def list_evidence(
    complaint_id: str | None = Query(default=None),
    indicator_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[EvidenceOut]:
    stmt = (
        select(EvidenceItem)
        .options(selectinload(EvidenceItem.complaint), selectinload(EvidenceItem.indicator))
        .order_by(EvidenceItem.collected_at.desc())
    )
    rows = db.execute(stmt).scalars().all()
    items = [serialize_evidence(ev) for ev in rows]
    if complaint_id:
        items = [e for e in items if complaint_id in e["complaintIds"]]
    if indicator_id:
        items = [e for e in items if indicator_id in e["indicatorIds"]]
    return [EvidenceOut(**item) for item in items]


@router.post("/evidence", response_model=EvidenceOut, status_code=status.HTTP_201_CREATED)
def register_evidence(
    payload: EvidenceCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "approver", "investigator")),
) -> EvidenceOut:
    complaint = resolve_complaint(db, payload.complaintId)
    if complaint is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found.")

    linked_indicator: Indicator | None = None
    if payload.indicatorId:
        linked_indicator = db.execute(
            select(Indicator).where(
                (Indicator.indicator_code == payload.indicatorId)
                | (Indicator.id == payload.indicatorId)
                | (Indicator.value_normalized == payload.indicatorId.strip().lower())
            )
        ).scalar_one_or_none()
        if linked_indicator is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Referenced indicator not found.",
            )

    ev_code = f"EVD-{complaint.complaint_code[-4:]}-{uuid.uuid4().hex[:6].upper()}"
    now = datetime.now(timezone.utc)
    ev = EvidenceItem(
        evidence_code=ev_code,
        complaint_id=complaint.id,
        indicator_id=linked_indicator.id if linked_indicator else None,
        evidence_type=payload.type.strip(),
        title=payload.title.strip(),
        sha256=compute_evidence_sha256(
            f"{ev_code}|{complaint.complaint_code}|{payload.title}|{payload.summary}|{now.isoformat()}"
        ),
        custody_status="Awaiting review",
        verification_status="Simulated — Unverified",
        officer_name=current_user.full_name,
        summary=payload.summary.strip(),
        source_provenance="OFFICER_EVIDENCE_UPLOAD",
        collected_at=now,
    )
    db.add(ev)
    complaint.completed_steps_json = _mark_step(
        list(complaint.completed_steps_json or []), "evidence"
    )
    append_audit_log(
        db,
        user=current_user,
        complaint_uuid=complaint.id,
        action=f"Evidence registered ({ev.evidence_type})",
        target=ev_code,
        result="Success",
    )
    db.commit()

    hydrated = db.execute(
        select(EvidenceItem)
        .options(selectinload(EvidenceItem.complaint), selectinload(EvidenceItem.indicator))
        .where(EvidenceItem.id == ev.id)
    ).scalar_one()
    return EvidenceOut(**serialize_evidence(hydrated))


@router.patch("/evidence/{evidence_id}/verification", response_model=EvidenceOut)
def verify_evidence(
    evidence_id: str,
    payload: VerificationUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "approver", "investigator")),
) -> EvidenceOut:
    ev = db.execute(
        select(EvidenceItem)
        .options(selectinload(EvidenceItem.complaint), selectinload(EvidenceItem.indicator))
        .where((EvidenceItem.evidence_code == evidence_id) | (EvidenceItem.id == evidence_id))
    ).scalar_one_or_none()
    if ev is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidence item not found.")

    previous = ev.verification_status
    ev.verification_status = payload.status
    ev.custody_status = (
        "Integrity verified" if payload.status == "Officer Verified (Demo)" else "Awaiting review"
    )
    db.add(
        OfficerVerification(
            complaint_id=ev.complaint_id,
            indicator_id=ev.indicator_id,
            evidence_id=ev.id,
            officer_user_id=current_user.id,
            target_type="evidence",
            previous_status=previous,
            new_status=payload.status,
            officer_name=current_user.full_name,
            note=(payload.note or "").strip(),
            verified_at=datetime.now(timezone.utc),
        )
    )
    append_audit_log(
        db,
        user=current_user,
        complaint_uuid=ev.complaint_id,
        action=f"Evidence verification updated to {payload.status}",
        target=ev.evidence_code,
        result="Success",
    )
    db.commit()
    return EvidenceOut(**serialize_evidence(ev))


# ---------------------------------------------------------------------------
# Three Synchronized Intelligence Graphs
# ---------------------------------------------------------------------------


@router.get("/graphs/fraud-network", response_model=FraudGraphResponse)
def get_fraud_network_graph(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> FraudGraphResponse:
    return FraudGraphResponse(**build_fraud_network_graph(db))


@router.get("/graphs/behavioural-similarity", response_model=BehaviouralSimilarityGraphResponse)
def get_behavioural_similarity_graph(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> BehaviouralSimilarityGraphResponse:
    return BehaviouralSimilarityGraphResponse(**build_behavioural_similarity_graph(db))


@router.get("/graphs/intelligence-network", response_model=IntelligenceNetworkGraphResponse)
def get_intelligence_network_graph(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> IntelligenceNetworkGraphResponse:
    return IntelligenceNetworkGraphResponse(**build_intelligence_network_graph(db))


# ---------------------------------------------------------------------------
# Investigation Reports
# ---------------------------------------------------------------------------


@router.post("/reports/generate", response_model=ReportOut, status_code=status.HTTP_201_CREATED)
def generate_report(
    payload: ReportGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "approver", "investigator")),
) -> ReportOut:
    complaint = resolve_complaint(db, payload.complaintId)
    if complaint is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found.")
    report = generate_and_persist_report(
        db,
        complaint=complaint,
        report_type=payload.reportType,
        user=current_user,
    )
    db.commit()
    return ReportOut(
        uuid=report.id,
        id=report.report_code,
        complaintId=complaint.complaint_code,
        reportType=report.report_type,
        createdAt=format_timestamp(report.created_at),
        preparedBy=report.prepared_by,
        verificationStatus=report.verification_status,  # type: ignore[arg-type]
        content=report.content,
        graphSummary=dict(report.graph_summary_json or {}),
    )


@router.get("/reports", response_model=list[ReportOut])
def list_reports(
    complaint_id: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[ReportOut]:
    rows = (
        db.execute(
            select(InvestigationReport)
            .options(selectinload(InvestigationReport.complaint))
            .order_by(InvestigationReport.created_at.desc())
        )
        .scalars()
        .all()
    )
    result = [
        ReportOut(
            uuid=r.id,
            id=r.report_code,
            complaintId=r.complaint.complaint_code if r.complaint else "",
            reportType=r.report_type,
            createdAt=format_timestamp(r.created_at),
            preparedBy=r.prepared_by,
            verificationStatus=r.verification_status,  # type: ignore[arg-type]
            content=r.content,
            graphSummary=dict(r.graph_summary_json or {}),
        )
        for r in rows
    ]
    if complaint_id:
        result = [r for r in result if r.complaintId == complaint_id]
    return result


# ---------------------------------------------------------------------------
# Audit Logs
# ---------------------------------------------------------------------------


@router.get("/audit-logs", response_model=list[AuditLogOut])
def list_audit_logs(
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[AuditLogOut]:
    rows = (
        db.execute(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit))
        .scalars()
        .all()
    )
    return [
        AuditLogOut(
            id=row.id,
            time=format_timestamp(row.created_at),
            officer=row.officer_name,
            role=row.actor_role,
            action=row.action,
            target=row.target,
            complaintId=row.complaint_id,
            result=row.result,
        )
        for row in rows
    ]


@router.get("/evidence/{evidence_id}/verify-hash")
def verify_evidence_hash(
    evidence_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    """Verify server-recorded SHA-256 integrity of an evidence item and log custody event."""
    import hashlib
    import hmac
    from pathlib import Path

    item = db.execute(
        select(EvidenceItem).where(
            (EvidenceItem.evidence_code == evidence_id) | (EvidenceItem.id == evidence_id)
        )
    ).scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidence item not found.")

    integrity_status = "VERIFIED"
    actual_sha256: str | None = None
    storage_ref = getattr(item, "storage_ref", None) or getattr(item, "storage_reference", None) or (item.summary if (item.summary or "").startswith("private://screenshots/") else "")
    if storage_ref.startswith("private://screenshots/"):
        filename = storage_ref.removeprefix("private://screenshots/")
        if not filename or Path(filename).name != filename or ".." in filename:
            integrity_status = "INVALID_PATH"
        else:
            base_dir = (Path(__file__).resolve().parents[3] / "storage" / "screenshots").resolve()
            target = (base_dir / filename).resolve()
            if not str(target).startswith(str(base_dir)):
                integrity_status = "INVALID_PATH"
            elif not target.is_file():
                integrity_status = "FILE_MISSING"
            else:
                actual_sha256 = hashlib.sha256(target.read_bytes()).hexdigest()
                integrity_status = (
                    "VERIFIED"
                    if hmac.compare_digest(actual_sha256, item.sha256)
                    else "MISMATCH"
                )

    append_audit_log(
        db,
        user=current_user,
        action="Evidence hash verified",
        target=item.evidence_code,
        result="Success" if integrity_status == "VERIFIED" else "Warning",
    )
    db.commit()
    return {
        "evidenceId": item.evidence_code,
        "recordedSha256": item.sha256,
        "actualSha256": actual_sha256,
        "integrityStatus": integrity_status,
        "provenance": getattr(item, "record_origin", "SERVER_GENERATED"),
    }


@router.get("/reports/{report_id}/export")
def export_report(
    report_id: str,
    format: str = Query(default="txt", pattern="^(txt|pdf|docx)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Export an investigation report or draft notice in TXT, PDF, or DOCX format."""
    import io
    import zipfile
    from xml.sax.saxutils import escape
    from fastapi.responses import Response

    report = db.execute(
        select(InvestigationReport).where(
            (InvestigationReport.report_code == report_id) | (InvestigationReport.id == report_id)
        )
    ).scalar_one_or_none()
    if report is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found.")

    text_body = (
        f"CYBER SENTINEL AI — {report.report_type}\n"
        f"Report ID: {report.report_code}\n"
        f"Status: DRAFT — REQUIRES AUTHORIZED HUMAN/LEGAL REVIEW\n"
        f"Generated: {format_timestamp(report.created_at)}\n\n"
        f"{getattr(report, 'content_text', None) or getattr(report, 'summary', None) or ''}\n"
    )

    append_audit_log(
        db,
        user=current_user,
        action=f"Report exported ({format.upper()})",
        target=report.report_code,
        result="Success",
    )
    db.commit()

    if format == "txt":
        return Response(
            content=text_body.encode("utf-8"),
            media_type="text/plain; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{report.report_code}.txt"'},
        )

    if format == "pdf":
        safe_line = text_body.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")[:300]
        stream = f"BT /F1 10 Tf 50 750 Td ({safe_line.splitlines()[0]}) Tj ET".encode("latin-1", "replace")
        pdf_bytes = (
            b"%PDF-1.4\n1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n"
            b"2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n"
            b"3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>endobj\n"
            b"4 0 obj<< /Length " + str(len(stream)).encode() + b" >>stream\n" + stream + b"\nendstream endobj\n"
            b"5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\n"
            b"xref\n0 6\n0000000000 65535 f \ntrailer<< /Size 6 /Root 1 0 R >>\nstartxref\n0\n%%EOF"
        )
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="{report.report_code}.pdf"'},
        )

    # DOCX
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr(
            "[Content_Types].xml",
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
            '<Default Extension="xml" ContentType="application/xml"/>'
            '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
            "</Types>",
        )
        zf.writestr(
            "_rels/.rels",
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
            "</Relationships>",
        )
        zf.writestr(
            "word/document.xml",
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
            f"<w:body><w:p><w:r><w:t>{escape(text_body)}</w:t></w:r></w:p></w:body></w:document>",
        )
    return Response(
        content=buf.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="{report.report_code}.docx"'},
    )
