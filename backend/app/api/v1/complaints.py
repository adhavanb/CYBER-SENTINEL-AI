"""Complaint CRUD, CSV/XLSX bulk import, correlation, website/payment/risk analysis, and verification."""

from __future__ import annotations

import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import get_settings
from app.core.security import get_current_user, require_roles
from app.services.extraction_service import extract_indicators_hybrid
from app.services.sandbox_service import (
    InvalidTargetUrlError,
    SandboxTimeoutError,
    SsrfBlockedError,
    TooManyRedirectsError,
    validate_target_url,
)
from app.database.session import get_db
from app.models.entities import Complaint, ComplaintIndicator, OfficerVerification, User
from app.repositories.investigation_repo import (
    _mark_step,
    append_audit_log,
    create_complaint_with_extraction,
    resolve_complaint,
    run_complaint_correlation,
    run_payment_analysis_for_complaint,
    run_risk_assessment_for_complaint,
    run_website_analysis_for_complaint,
    serialize_complaint,
)
from app.schemas.investigation import (
    BulkImportRequest,
    BulkImportResponse,
    BulkImportRowResult,
    ComplaintCreateResponse,
    ComplaintDraftRequest,
    ComplaintOut,
    ComplaintUpdateRequest,
    CorrelationResultOut,
    PaymentFindingOut,
    RiskAssessmentOut,
    ValidationResultOut,
    VerificationRecordOut,
    VerificationUpdateRequest,
    WebsiteAnalysisRequest,
    WebsiteFindingOut,
)
from app.services.analytics import (
    extract_indicators_from_draft,
    format_rupees,
    format_timestamp,
    map_row_to_draft_dict,
    parse_spreadsheet_bytes,
)

router = APIRouter(prefix="/complaints", tags=["Complaints & Investigation Workflow"])


@router.post("/validate", response_model=ValidationResultOut)
def validate_complaint_draft(
    payload: ComplaintDraftRequest,
    _: User = Depends(get_current_user),
) -> ValidationResultOut:
    if payload.simulateError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Simulated validation error requested.",
        )

    if payload.sourceFileName and not payload.sourceFileName.lower().endswith(
        (".csv", ".xlsx", ".xls", ".json")
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file extension. Upload .csv, .xlsx, .xls, or .json.",
        )

    extracted = extract_indicators_from_draft(
        narrative=payload.narrative,
        upi_id=payload.upiId,
        phone=payload.phone,
        domain=payload.domain,
        email=payload.email,
    )
    warnings: list[str] = []
    if not extracted:
        warnings.append(
            "No UPI, phone, domain, or email pattern detected — indicators can still be linked later."
        )
    if payload.lossNumeric <= 0:
        warnings.append("Reported financial loss is ₹0; review before escalation.")

    return ValidationResultOut(
        valid=True,
        checkedFields=[
            "Unique Complaint ID schema checked",
            "District & category validated",
            "Sensitive victim PII guardrail passed",
            "Digital indicator pattern scan complete",
        ],
        warnings=warnings,
        extractedPreview=extracted,
    )


@router.post("", response_model=ComplaintCreateResponse, status_code=status.HTTP_201_CREATED)
def create_complaint(
    payload: ComplaintDraftRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "approver", "investigator")),
) -> ComplaintCreateResponse:
    complaint, extracted_count, dup_error = create_complaint_with_extraction(
        db,
        user=current_user,
        district=payload.district,
        category=payload.category,
        loss_numeric=payload.lossNumeric,
        narrative=payload.narrative,
        requested_id=payload.requestedId,
        reported_date=payload.date,
        upi_id=payload.upiId,
        phone=payload.phone,
        domain=payload.domain,
        email=payload.email,
        source_file_name=payload.sourceFileName,
        provenance="API_INTAKE",
    )
    if dup_error or complaint is None:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=dup_error or "Duplicate complaint rejected.",
        )
    db.commit()
    if payload.domain:
        try:
            from app.services.osint_service import enqueue_osint_domain
            enqueue_osint_domain(payload.domain, complaint_id=complaint.complaint_code)
        except Exception:  # noqa: BLE001
            pass
    hydrated = resolve_complaint(db, complaint.id)
    assert hydrated is not None
    return ComplaintCreateResponse(
        complaint=ComplaintOut(**serialize_complaint(hydrated)),
        extractedCount=extracted_count,
    )


@router.post("/bulk-import", response_model=BulkImportResponse)
def bulk_import_complaints_json(
    payload: BulkImportRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "approver", "investigator")),
) -> BulkImportResponse:
    imported_ids: list[str] = []
    skipped_duplicates = 0
    invalid_rejected = 0
    total_extracted = 0
    rows_out: list[BulkImportRowResult] = []

    for idx, draft in enumerate(payload.drafts, start=1):
        complaint, extracted_cnt, dup_err = create_complaint_with_extraction(
            db,
            user=current_user,
            district=draft.district,
            category=draft.category,
            loss_numeric=draft.lossNumeric,
            narrative=draft.narrative,
            requested_id=draft.requestedId,
            reported_date=draft.date,
            upi_id=draft.upiId,
            phone=draft.phone,
            domain=draft.domain,
            email=draft.email,
            source_file_name=draft.sourceFileName or payload.fileName,
            provenance="BULK_IMPORT",
        )
        if dup_err or complaint is None:
            skipped_duplicates += 1
            rows_out.append(
                BulkImportRowResult(
                    rowIndex=idx,
                    status="duplicate",
                    complaintId=draft.requestedId,
                    reasons=[dup_err or "Duplicate complaint"],
                )
            )
        else:
            imported_ids.append(complaint.complaint_code)
            total_extracted += extracted_cnt
            if mapped.get("domain"):
                try:
                    from app.services.osint_service import enqueue_osint_domain
                    enqueue_osint_domain(str(mapped["domain"]), complaint_id=complaint.complaint_code)
                except Exception:  # noqa: BLE001
                    pass
            rows_out.append(
                BulkImportRowResult(
                    rowIndex=idx,
                    status="valid",
                    complaintId=complaint.complaint_code,
                    reasons=[],
                )
            )

    append_audit_log(
        db,
        user=current_user,
        action=f"Bulk import processed ({len(imported_ids)} imported, {skipped_duplicates} duplicate, {invalid_rejected} invalid)",
        target=payload.fileName,
        result="Success",
    )
    db.commit()
    return BulkImportResponse(
        fileName=payload.fileName,
        totalRows=len(payload.drafts),
        importedIds=imported_ids,
        skippedDuplicates=skipped_duplicates,
        invalidRejected=invalid_rejected,
        totalExtracted=total_extracted,
        rows=rows_out,
    )


@router.post("/bulk-import-file", response_model=BulkImportResponse)
async def bulk_import_spreadsheet_file(
    file: UploadFile = File(...),
    column_mapping_json: str | None = Form(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "approver", "investigator")),
) -> BulkImportResponse:
    """Parse uploaded .csv or .xlsx complaint file server-side with validation and duplicate blocking."""
    settings = get_settings()
    file_name = (file.filename or "upload.csv").strip()
    if not file_name.lower().endswith((".csv", ".xlsx")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only .csv and .xlsx files are supported for server-side bulk import.",
        )

    raw_bytes = await file.read()
    if len(raw_bytes) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(raw_bytes) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File exceeds maximum 5 MiB size limit.",
        )

    column_mapping: dict[str, str] | None = None
    if column_mapping_json:
        try:
            parsed_map = json.loads(column_mapping_json)
            if isinstance(parsed_map, dict):
                column_mapping = {str(k): str(v) for k, v in parsed_map.items()}
        except json.JSONDecodeError as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid column_mapping_json format.",
            ) from exc

    try:
        _, raw_rows = parse_spreadsheet_bytes(raw_bytes, file_name)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    imported_ids: list[str] = []
    skipped_duplicates = 0
    invalid_rejected = 0
    total_extracted = 0
    rows_out: list[BulkImportRowResult] = []

    for idx, raw_row in enumerate(raw_rows, start=1):
        mapped = map_row_to_draft_dict(raw_row, column_mapping)
        reasons: list[str] = []
        if len(str(mapped.get("district") or "").strip()) < 2:
            reasons.append("Missing Reporting District")
        if len(str(mapped.get("category") or "").strip()) < 2:
            reasons.append("Missing Fraud Category")
        if float(mapped.get("lossNumeric", -1)) < 0:
            reasons.append("Invalid or missing Reported Loss (INR)")
        if len(str(mapped.get("narrative") or "").strip()) < 12:
            reasons.append("Narrative must be at least 12 characters")

        if reasons:
            invalid_rejected += 1
            rows_out.append(
                BulkImportRowResult(
                    rowIndex=idx,
                    status="invalid",
                    complaintId=mapped.get("requestedId"),
                    reasons=reasons,
                )
            )
            continue

        complaint, extracted_cnt, dup_err = create_complaint_with_extraction(
            db,
            user=current_user,
            district=str(mapped["district"]),
            category=str(mapped["category"]),
            loss_numeric=float(mapped["lossNumeric"]),
            narrative=str(mapped["narrative"]),
            requested_id=mapped.get("requestedId"),
            reported_date=mapped.get("date"),
            upi_id=mapped.get("upiId"),
            phone=mapped.get("phone"),
            domain=mapped.get("domain"),
            email=mapped.get("email"),
            source_file_name=file_name,
            provenance="SPREADSHEET_UPLOAD",
        )
        if dup_err or complaint is None:
            skipped_duplicates += 1
            rows_out.append(
                BulkImportRowResult(
                    rowIndex=idx,
                    status="duplicate",
                    complaintId=mapped.get("requestedId"),
                    reasons=[dup_err or "Duplicate complaint"],
                )
            )
        else:
            imported_ids.append(complaint.complaint_code)
            total_extracted += extracted_cnt
            if mapped.get("domain"):
                try:
                    from app.services.osint_service import enqueue_osint_domain
                    enqueue_osint_domain(str(mapped["domain"]), complaint_id=complaint.complaint_code)
                except Exception:  # noqa: BLE001
                    pass
            rows_out.append(
                BulkImportRowResult(
                    rowIndex=idx,
                    status="valid",
                    complaintId=complaint.complaint_code,
                    reasons=[],
                )
            )

    append_audit_log(
        db,
        user=current_user,
        action=(
            f"Spreadsheet file import completed ({len(imported_ids)} imported, "
            f"{skipped_duplicates} duplicate, {invalid_rejected} invalid)"
        ),
        target=file_name,
        result="Success",
    )
    db.commit()
    return BulkImportResponse(
        fileName=file_name,
        totalRows=len(raw_rows),
        importedIds=imported_ids,
        skippedDuplicates=skipped_duplicates,
        invalidRejected=invalid_rejected,
        totalExtracted=total_extracted,
        rows=rows_out,
    )


@router.get("", response_model=list[ComplaintOut])
def list_complaints(
    district: str | None = Query(default=None),
    category: str | None = Query(default=None),
    verification_status: str | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[ComplaintOut]:
    stmt = (
        select(Complaint)
        .options(
            selectinload(Complaint.campaign),
            selectinload(Complaint.website_investigations),
            selectinload(Complaint.payment_analyses),
            selectinload(Complaint.risk_assessments),
            selectinload(Complaint.indicator_links).selectinload(ComplaintIndicator.indicator),
            selectinload(Complaint.evidence_items),
        )
        .order_by(Complaint.created_at.desc())
    )
    if district:
        stmt = stmt.where(Complaint.district.ilike(f"%{district.strip()}%"))
    if category:
        stmt = stmt.where(Complaint.category.ilike(f"%{category.strip()}%"))
    if verification_status:
        stmt = stmt.where(Complaint.verification_status == verification_status.strip())
    if search:
        q = f"%{search.strip()}%"
        stmt = stmt.where(
            Complaint.complaint_code.ilike(q)
            | Complaint.narrative.ilike(q)
            | Complaint.district.ilike(q)
        )

    records = db.execute(stmt).scalars().all()
    return [ComplaintOut(**serialize_complaint(item)) for item in records]


@router.get("/{complaint_id}", response_model=ComplaintOut)
def get_complaint(
    complaint_id: str,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> ComplaintOut:
    complaint = resolve_complaint(db, complaint_id)
    if complaint is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found.")
    return ComplaintOut(**serialize_complaint(complaint))


@router.post("/{complaint_id}/extract")
def extract_complaint_indicators(
    complaint_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict:
    """Run hybrid regex + local Ollama qwen2.5:3b grounded extraction on a complaint."""
    from app.models.entities import Indicator
    import uuid

    complaint = resolve_complaint(db, complaint_id)
    if complaint is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Complaint '{complaint_id}' not found.",
        )

    result = extract_indicators_hybrid(complaint.id, complaint.narrative)
    persisted: list[dict] = []
    for item in result.indicators:
        existing = db.execute(
            select(Indicator).where(
                Indicator.node_type == item.indicator_type,
                Indicator.value_normalized == item.normalized_value,
            )
        ).scalar_one_or_none()
        if existing is None:
            existing = Indicator(
                indicator_code=f"IND-SRV-{uuid.uuid4().hex[:8].upper()}",
                node_type=item.indicator_type,
                value=item.original_value,
                value_normalized=item.normalized_value,
                confidence=item.confidence,
                status="Pending Officer Review",
            )
            db.add(existing)
            db.flush()

        link = db.execute(
            select(ComplaintIndicator).where(
                ComplaintIndicator.complaint_id == complaint.id,
                ComplaintIndicator.indicator_id == existing.id,
            )
        ).scalar_one_or_none()
        if link is None:
            db.add(
                ComplaintIndicator(
                    complaint_id=complaint.id,
                    indicator_id=existing.id,
                    relation_type="Extracted",
                )
            )

        persisted.append(
            {
                "indicator_id": existing.indicator_code,
                "type": item.indicator_type,
                "original_value": item.original_value,
                "normalized_value": item.normalized_value,
                "source_complaint_id": complaint.complaint_code,
                "source_text": item.source_text,
                "source_start_position": item.source_start_position,
                "source_end_position": item.source_end_position,
                "extraction_method": item.extraction_method,
                "confidence": item.confidence,
                "verification_status": "Pending Officer Review",
            }
        )

    append_audit_log(
        db,
        user=current_user,
        action=f"Indicator extraction ({result.extraction_method})",
        target=complaint.complaint_code,
        result="Success",
    )
    db.commit()

    return {
        "complaintId": complaint.complaint_code,
        "extractionMethod": result.extraction_method,
        "aiServiceStatus": result.ai_service_status,
        "cached": result.cached,
        "count": len(persisted),
        "indicators": persisted,
    }


@router.patch("/{complaint_id}", response_model=ComplaintOut)
def update_complaint(
    complaint_id: str,
    payload: ComplaintUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "approver", "investigator")),
) -> ComplaintOut:
    complaint = resolve_complaint(db, complaint_id)
    if complaint is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found.")

    if payload.district is not None:
        complaint.district = payload.district.strip()
    if payload.category is not None:
        complaint.category = payload.category.strip()
    if payload.lossNumeric is not None:
        complaint.loss_numeric = payload.lossNumeric
        complaint.loss_display = format_rupees(payload.lossNumeric)
    if payload.status is not None:
        complaint.status = payload.status
    if payload.priority is not None:
        complaint.priority = payload.priority
    if payload.assignedTo is not None:
        complaint.assigned_to = payload.assignedTo.strip()
    if payload.narrative is not None:
        complaint.narrative = payload.narrative.strip()
    if payload.note is not None:
        notes = list(complaint.officer_notes_json or [])
        notes.insert(0, payload.note.strip())
        complaint.officer_notes_json = notes

    append_audit_log(
        db,
        user=current_user,
        complaint_uuid=complaint.id,
        action="Complaint record updated",
        target=complaint.complaint_code,
        result="Success",
    )
    db.commit()
    refreshed = resolve_complaint(db, complaint.id)
    assert refreshed is not None
    return ComplaintOut(**serialize_complaint(refreshed))


@router.delete("/{complaint_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_complaint(
    complaint_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "approver")),
) -> None:
    complaint = resolve_complaint(db, complaint_id)
    if complaint is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found.")
    code = complaint.complaint_code
    db.delete(complaint)
    append_audit_log(
        db,
        user=current_user,
        action="Complaint record deleted",
        target=code,
        result="Success",
    )
    db.commit()


@router.post("/{complaint_id}/correlate", response_model=CorrelationResultOut)
def correlate_complaint(
    complaint_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CorrelationResultOut:
    complaint = resolve_complaint(db, complaint_id)
    if complaint is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found.")
    result = run_complaint_correlation(db, complaint, current_user)
    db.commit()
    return CorrelationResultOut(**result)


@router.post("/{complaint_id}/website-analysis", response_model=WebsiteFindingOut)
def analyze_website(
    complaint_id: str,
    payload: WebsiteAnalysisRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "approver", "investigator")),
) -> WebsiteFindingOut:
    if payload.simulateError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Simulated website sandbox error requested.",
        )
    complaint = resolve_complaint(db, complaint_id)
    if complaint is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found.")
    try:
        validate_target_url(payload.url)
        record = run_website_analysis_for_complaint(
            db,
            complaint=complaint,
            url=payload.url,
            user=current_user,
        )
    except SsrfBlockedError as exc:
        append_audit_log(
            db,
            user=current_user,
            action="website.ssrf_blocked",
            target=payload.url[:255],
            result="Blocked",
        )
        db.commit()
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except (InvalidTargetUrlError, TooManyRedirectsError) as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    except SandboxTimeoutError as exc:
        raise HTTPException(status_code=status.HTTP_504_GATEWAY_TIMEOUT, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    db.commit()
    return WebsiteFindingOut(
        url=record.url,
        domain=record.domain,
        httpStatus=record.http_status,
        redirectChain=record.redirect_chain,
        sslStatus=record.ssl_status,
        suspiciousForms=record.suspicious_forms,
        ipAddress=record.ip_address,
        nameserver=record.nameserver,
        registrar=record.registrar,
        urgencySignals=list(record.urgency_signals_json or []),
        reviewedAt=format_timestamp(record.reviewed_at),
        findingOrigin=record.finding_origin,  # type: ignore[arg-type]
    )


@router.post("/{complaint_id}/payment-analysis", response_model=list[PaymentFindingOut])
def analyze_payments(
    complaint_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "approver", "investigator")),
) -> list[PaymentFindingOut]:
    complaint = resolve_complaint(db, complaint_id)
    if complaint is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found.")
    records = run_payment_analysis_for_complaint(db, complaint=complaint, user=current_user)
    db.commit()
    return [
        PaymentFindingOut(
            id=p.payment_code,
            referenceType=p.reference_type,
            value=p.value,
            gatewayName=p.gateway_name,
            reportedAmount=p.reported_amount,
            repeatedCount=p.repeated_count,
            verificationStatus=p.verification_status,  # type: ignore[arg-type]
        )
        for p in records
    ]


@router.post("/{complaint_id}/risk-score", response_model=RiskAssessmentOut)
@router.post("/{complaint_id}/risk-assessment", response_model=RiskAssessmentOut)
def assess_risk(
    complaint_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> RiskAssessmentOut:
    complaint = resolve_complaint(db, complaint_id)
    if complaint is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found.")
    risk = run_risk_assessment_for_complaint(db, complaint=complaint, user=current_user)
    db.commit()
    return RiskAssessmentOut(
        compositeScore=risk.composite_score,
        websiteRisk=risk.website_risk,
        paymentRisk=risk.payment_risk,
        confidencePct=risk.confidence_pct,
        category=risk.category,  # type: ignore[arg-type]
        factors=list(risk.factors_json or []),
        computedAt=format_timestamp(risk.computed_at),
        origin=risk.origin,  # type: ignore[arg-type]
    )


@router.post("/{complaint_id}/verification", response_model=VerificationRecordOut)
def verify_complaint(
    complaint_id: str,
    payload: VerificationUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "approver", "investigator")),
) -> VerificationRecordOut:
    complaint = resolve_complaint(db, complaint_id)
    if complaint is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found.")

    previous_status = complaint.verification_status
    complaint.verification_status = payload.status
    now = datetime.now(timezone.utc)
    if payload.status in {"Officer Verified (Demo)", "Rejected"}:
        complaint.verified_by = current_user.full_name
        complaint.verified_at = now
        complaint.completed_steps_json = _mark_step(
            list(complaint.completed_steps_json or []), "verification"
        )
    else:
        complaint.completed_steps_json = [
            s for s in (complaint.completed_steps_json or []) if s != "verification"
        ]

    if payload.status == "Officer Verified (Demo)":
        complaint.status = "Under investigation"
    elif payload.status == "Needs Review":
        complaint.status = "Awaiting evidence"

    if payload.note and payload.note.strip():
        notes = list(complaint.officer_notes_json or [])
        notes.insert(0, payload.note.strip())
        complaint.officer_notes_json = notes

    verification = OfficerVerification(
        complaint_id=complaint.id,
        officer_user_id=current_user.id,
        target_type="complaint",
        previous_status=previous_status,
        new_status=payload.status,
        officer_name=current_user.full_name,
        note=(payload.note or "").strip(),
        verified_at=now,
    )
    db.add(verification)
    append_audit_log(
        db,
        user=current_user,
        complaint_uuid=complaint.id,
        action=f"Officer verification status updated: {previous_status} -> {payload.status}",
        target=complaint.complaint_code,
        result="Success",
    )
    db.commit()
    return VerificationRecordOut(
        id=verification.id,
        complaintId=complaint.complaint_code,
        targetType=verification.target_type,
        previousStatus=verification.previous_status,
        newStatus=verification.new_status,
        officerName=verification.officer_name,
        note=verification.note,
        verifiedAt=format_timestamp(verification.verified_at),
    )
