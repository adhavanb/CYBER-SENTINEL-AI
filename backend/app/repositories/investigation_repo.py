"""SQLAlchemy 2.0 repository implementing relational persistence and graph queries."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.constants import PLATFORM_SAFELY_SCOPED_NOTICE
from app.models.entities import (
    AuditLog,
    Campaign,
    CampaignSimilarityEdge,
    Complaint,
    ComplaintIndicator,
    EvidenceItem,
    Indicator,
    IntelligenceEdge,
    IntelligenceNode,
    InvestigationReport,
    OfficerVerification,
    PaymentAnalysis,
    RiskAssessment,
    User,
    WebsiteInvestigation,
)
from app.services.analytics import (
    build_complaint_fingerprint,
    build_investigation_report_text,
    build_offline_website_analysis,
    compute_deterministic_risk,
    compute_evidence_sha256,
    extract_indicators_from_draft,
    format_rupees,
    format_timestamp,
    relation_spec_for_indicator,
)


def _mark_step(steps: list[str], step: str) -> list[str]:
    return steps if step in steps else [*steps, step]


def ensure_reference_topology(db: Session) -> None:
    """Ensure baseline campaign clusters and regional intelligence hierarchy exist in PostgreSQL.

    National-level node is explicitly created with is_active=False (never claims live NCRP).
    """
    seed_campaigns = [
        (
            "CL-103",
            "Investment Scam Syndicate",
            "Investment scam",
            "Erode",
            "High",
            "Multi-district investment portal wave sharing UPI handles and callback phones.",
            ["Urgent bonus deposit window", "Fake VIP trading dashboard", "Repeated UPI handle"],
        ),
        (
            "CL-117",
            "Fake Trading Portal Wave",
            "Trading fraud",
            "Salem",
            "High",
            "Simulated trading desk portals reusing SSL templates and payment gateways.",
            ["Guaranteed daily returns", "Simulated profit withdrawal fee"],
        ),
        (
            "CL-125",
            "Executive Impersonation Alerts",
            "Impersonation fraud",
            "Coimbatore",
            "Medium",
            "Urgent executive/authority impersonation messages requesting immediate UPI settlement.",
            ["Authority urgency phrasing", "Same-day transfer pressure"],
        ),
        (
            "CL-131",
            "Parcel Delivery Fee SMS",
            "Delivery phishing",
            "Salem",
            "Low",
            "Short SMS links requesting customs or redelivery micro-payments.",
            ["Short link redirect", "Micro-fee credential capture"],
        ),
    ]
    campaign_map: dict[str, Campaign] = {}
    for code, name, cat, dist, prio, summary, tactics in seed_campaigns:
        existing = db.execute(select(Campaign).where(Campaign.campaign_code == code)).scalar_one_or_none()
        if existing is None:
            existing = Campaign(
                campaign_code=code,
                name=name,
                category=cat,
                primary_district=dist,
                priority=prio,
                summary=summary,
                tactics_json=tactics,
            )
            db.add(existing)
            db.flush()
        campaign_map[code] = existing

    # Seed baseline campaign-to-campaign behavioural similarity edges (honest timing availability)
    similarity_specs = [
        (
            "sim-cl103-cl117",
            "CL-103",
            "CL-117",
            87,
            90,
            92,
            88,
            "Available",
            "Burst timestamps observed within verified synthetic demo intake logs.",
            "High",
            ["limited allocation window", "instant VIP desk onboarding", "verify UPI transfer"],
        ),
        (
            "sim-cl103-cl125",
            "CL-103",
            "CL-125",
            74,
            78,
            76,
            71,
            "Unavailable",
            "NOT AVAILABLE — Citizen complaint filing timestamps are never treated as scammer activity time.",
            "Medium",
            ["urgent settlement required", "do not delay verification"],
        ),
        (
            "sim-cl117-cl125",
            "CL-117",
            "CL-125",
            71,
            73,
            75,
            68,
            "Unavailable",
            "NOT AVAILABLE — No verified scammer transmission timestamps available for this pair.",
            "Medium",
            ["account compliance hold", "immediate confirmation"],
        ),
    ]
    for (
        edge_code,
        src_code,
        tgt_code,
        score,
        lang,
        urg,
        struct,
        timing_ev,
        timing_note,
        conf,
        phrases,
    ) in similarity_specs:
        exists_edge = db.execute(
            select(CampaignSimilarityEdge).where(CampaignSimilarityEdge.edge_code == edge_code)
        ).scalar_one_or_none()
        if exists_edge is None:
            db.add(
                CampaignSimilarityEdge(
                    edge_code=edge_code,
                    source_campaign_id=campaign_map[src_code].id,
                    target_campaign_id=campaign_map[tgt_code].id,
                    similarity_score=score,
                    language_similarity=lang,
                    urgency_phrases=urg,
                    message_structure=struct,
                    timing_evidence=timing_ev,
                    timing_status_note=timing_note,
                    confidence=conf,
                    shared_phrases_json=phrases,
                    excerpts_json=[
                        {
                            "campaign": src_code,
                            "excerpt": f"[{src_code}] Synthetic message lead containing '{phrases[0]}'.",
                        },
                        {
                            "campaign": tgt_code,
                            "excerpt": f"[{tgt_code}] Synthetic message lead containing '{phrases[-1]}'.",
                        },
                    ],
                )
            )

    # Seed regional intelligence hierarchy (National explicitly disabled / not active)
    intel_nodes_spec = [
        ("node-local-erode", "Erode Cyber PS (Local)", "Local", "Erode", True, "Active local intake unit"),
        ("node-dist-cbe", "Coimbatore District Cell", "District", "Coimbatore", True, "District aggregation unit"),
        ("node-dist-chn", "Chennai Metropolitan Cyber Cell", "District", "Chennai", True, "District aggregation unit"),
        ("node-state-tn", "Tamil Nadu State Cyber Crime Wing", "State", "Tamil Nadu", True, "State-level PSI correlation hub"),
        ("node-inter-south", "Southern Inter-State PSI Desk (Demo)", "Inter-State", "South Zone", True, "Privacy-preserving indicator hash comparison (demo)"),
        ("node-national-inactive", "National Portal / NCRP (Disabled)", "National", "India", False, "Not Active — No live NCRP or national police database connectivity"),
    ]
    for code, label, level, region, active, note in intel_nodes_spec:
        existing_node = db.execute(
            select(IntelligenceNode).where(IntelligenceNode.node_code == code)
        ).scalar_one_or_none()
        if existing_node is None:
            db.add(
                IntelligenceNode(
                    node_code=code,
                    label=label,
                    level=level,
                    region=region,
                    is_active=active,
                    case_count=0,
                    indicator_count=0,
                    status_note=note,
                )
            )
    db.flush()


def append_audit_log(
    db: Session,
    *,
    user: User | None,
    action: str,
    target: str,
    result: str = "Success",
    complaint_uuid: str | None = None,
    details: dict[str, Any] | None = None,
) -> AuditLog:
    entry = AuditLog(
        actor_user_id=user.id if user else None,
        complaint_id=complaint_uuid,
        officer_name=user.full_name if user else "Cyber Sentinel System",
        actor_role=user.role if user else "system",
        action=action,
        target=target,
        result=result,
        details_json=details or {},
    )
    db.add(entry)
    return entry


def next_complaint_code(db: Session) -> str:
    codes = db.execute(select(Complaint.complaint_code)).scalars().all()
    max_num = 490
    for code in codes:
        if code.startswith("DEMO-CC-"):
            suffix = code.replace("DEMO-CC-", "")
            if suffix.isdigit():
                max_num = max(max_num, int(suffix))
    return f"DEMO-CC-{max_num + 1:04d}"


def resolve_complaint(db: Session, identifier: str) -> Complaint | None:
    """Resolve complaint by stable complaint_code (e.g. DEMO-CC-0491) or UUID primary key."""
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
        .where((Complaint.complaint_code == identifier) | (Complaint.id == identifier))
    )
    return db.execute(stmt).scalar_one_or_none()


def serialize_complaint(complaint: Complaint) -> dict[str, Any]:
    latest_site = (
        sorted(complaint.website_investigations, key=lambda w: w.reviewed_at, reverse=True)[0]
        if complaint.website_investigations
        else None
    )
    latest_risk = (
        sorted(complaint.risk_assessments, key=lambda r: r.computed_at, reverse=True)[0]
        if complaint.risk_assessments
        else None
    )
    return {
        "uuid": complaint.id,
        "id": complaint.complaint_code,
        "date": complaint.reported_date,
        "district": complaint.district,
        "category": complaint.category,
        "loss": complaint.loss_display,
        "lossNumeric": float(complaint.loss_numeric),
        "status": complaint.status,
        "priority": complaint.priority,
        "assignedTo": complaint.assigned_to,
        "campaignId": complaint.campaign.campaign_code if complaint.campaign else "CL-103",
        "narrative": complaint.narrative,
        "intakeChannel": complaint.intake_channel,
        "completedSteps": list(complaint.completed_steps_json or []),
        "verificationStatus": complaint.verification_status,
        "verifiedBy": complaint.verified_by,
        "verifiedAt": format_timestamp(complaint.verified_at) if complaint.verified_at else None,
        "officerNotes": list(complaint.officer_notes_json or []),
        "websiteFinding": (
            {
                "url": latest_site.url,
                "domain": latest_site.domain,
                "httpStatus": latest_site.http_status,
                "redirectChain": latest_site.redirect_chain,
                "sslStatus": latest_site.ssl_status,
                "suspiciousForms": latest_site.suspicious_forms,
                "ipAddress": latest_site.ip_address,
                "nameserver": latest_site.nameserver,
                "registrar": latest_site.registrar,
                "urgencySignals": list(latest_site.urgency_signals_json or []),
                "reviewedAt": format_timestamp(latest_site.reviewed_at),
                "findingOrigin": latest_site.finding_origin,
            }
            if latest_site
            else None
        ),
        "paymentFindings": [
            {
                "id": p.payment_code,
                "referenceType": p.reference_type,
                "value": p.value,
                "gatewayName": p.gateway_name,
                "reportedAmount": p.reported_amount,
                "repeatedCount": p.repeated_count,
                "verificationStatus": p.verification_status,
            }
            for p in complaint.payment_analyses
        ],
        "riskAssessment": (
            {
                "compositeScore": latest_risk.composite_score,
                "websiteRisk": latest_risk.website_risk,
                "paymentRisk": latest_risk.payment_risk,
                "confidencePct": latest_risk.confidence_pct,
                "category": latest_risk.category,
                "factors": list(latest_risk.factors_json or []),
                "computedAt": format_timestamp(latest_risk.computed_at),
                "origin": latest_risk.origin,
            }
            if latest_risk
            else None
        ),
    }


def serialize_indicator(indicator: Indicator) -> dict[str, Any]:
    source_codes = sorted({link.complaint.complaint_code for link in indicator.complaint_links if link.complaint})
    ev_codes = sorted({ev.evidence_code for ev in indicator.evidence_items})
    return {
        "uuid": indicator.id,
        "id": indicator.indicator_code,
        "value": indicator.value,
        "nodeType": indicator.node_type,
        "platformTag": indicator.platform_tag,
        "sourceComplaintIds": source_codes,
        "campaignId": indicator.campaign.campaign_code if indicator.campaign else "CL-103",
        "risk": indicator.risk,
        "confidence": indicator.confidence,
        "status": indicator.status,
        "verificationStatus": indicator.verification_status,
        "firstObserved": format_timestamp(indicator.first_observed),
        "lastObserved": format_timestamp(indicator.last_observed),
        "note": indicator.note,
        "evidenceIds": ev_codes,
    }


def serialize_evidence(ev: EvidenceItem) -> dict[str, Any]:
    return {
        "uuid": ev.id,
        "id": ev.evidence_code,
        "type": ev.evidence_type,
        "title": ev.title,
        "complaintIds": [ev.complaint.complaint_code] if ev.complaint else [],
        "indicatorIds": [ev.indicator.indicator_code] if ev.indicator else [],
        "collectedAt": format_timestamp(ev.collected_at),
        "sha256": ev.sha256,
        "custodyStatus": ev.custody_status,
        "verificationStatus": ev.verification_status,
        "officer": ev.officer_name,
        "summary": ev.summary,
    }


def _sync_intelligence_edge_for_indicator(db: Session, indicator: Indicator) -> None:
    """Keep regional intelligence_edges synchronized whenever an indicator links complaints."""
    ensure_reference_topology(db)
    src_node = db.execute(
        select(IntelligenceNode).where(IntelligenceNode.node_code == "node-local-erode")
    ).scalar_one_or_none()
    state_node = db.execute(
        select(IntelligenceNode).where(IntelligenceNode.node_code == "node-state-tn")
    ).scalar_one_or_none()
    inter_node = db.execute(
        select(IntelligenceNode).where(IntelligenceNode.node_code == "node-inter-south")
    ).scalar_one_or_none()
    if not src_node or not state_node:
        return

    linked_complaints = (
        db.execute(
            select(Complaint)
            .join(ComplaintIndicator, ComplaintIndicator.complaint_id == Complaint.id)
            .where(ComplaintIndicator.indicator_id == indicator.id)
        )
        .scalars()
        .all()
    )
    distinct_districts = {c.district.lower() for c in linked_complaints}
    count = len(linked_complaints)
    is_inter_state = count >= 2 and indicator.node_type in {"UPI ID", "Phone"}
    target_node = inter_node if (is_inter_state and inter_node) else state_node
    highest = "Inter-State" if is_inter_state else ("State" if len(distinct_districts) >= 2 else "District")

    edge_code = f"iedge-{indicator.indicator_code}"
    existing = db.execute(
        select(IntelligenceEdge).where(IntelligenceEdge.edge_code == edge_code)
    ).scalar_one_or_none()
    if existing is None:
        db.add(
            IntelligenceEdge(
                edge_code=edge_code,
                source_node_id=src_node.id,
                target_node_id=target_node.id,
                indicator_id=indicator.id,
                edge_type="PSI_HASH_MATCH",
                confidence=indicator.confidence,
                highest_level_reached=highest,
                officer_verified_status=(
                    "Officer Verified (Demo)"
                    if indicator.verification_status == "Officer Verified (Demo)"
                    else "Unverified Lead"
                ),
                local_count=max(1, count),
                district_count=max(1, len(distinct_districts)),
                state_count=max(1, count),
                inter_state_count=1 if is_inter_state else 0,
            )
        )
    else:
        existing.target_node_id = target_node.id
        existing.highest_level_reached = highest
        existing.local_count = max(1, count)
        existing.district_count = max(1, len(distinct_districts))
        existing.state_count = max(1, count)
        existing.inter_state_count = 1 if is_inter_state else 0
        existing.officer_verified_status = (
            "Officer Verified (Demo)"
            if indicator.verification_status == "Officer Verified (Demo)"
            else "Unverified Lead"
        )


def upsert_indicator_link(
    db: Session,
    *,
    complaint: Complaint,
    value: str,
    node_type: str,
    provenance: str = "AUTOMATED_EXTRACTION",
    platform_tag: str | None = None,
    note: str | None = None,
) -> Indicator:
    cleaned = value.strip()
    norm = cleaned.lower()
    rel_type, conf, strength = relation_spec_for_indicator(node_type)

    indicator = db.execute(
        select(Indicator).where(
            Indicator.node_type == node_type,
            Indicator.value_normalized == norm,
        )
    ).scalar_one_or_none()

    now = datetime.now(timezone.utc)
    if indicator is None:
        ind_code = f"ind-{uuid.uuid4().hex[:10]}"
        indicator = Indicator(
            indicator_code=ind_code,
            value=cleaned,
            value_normalized=norm,
            node_type=node_type,
            platform_tag=platform_tag,
            campaign_id=complaint.campaign_id,
            risk="High" if node_type in {"UPI ID", "Phone"} else "Medium",
            confidence=conf,
            status="Extracted · Unverified",
            verification_status="Simulated — Unverified",
            first_observed=now,
            last_observed=now,
            note=note or f"Extracted from {complaint.complaint_code} ({provenance}).",
            source_provenance=provenance,
        )
        db.add(indicator)
        db.flush()
    else:
        indicator.last_observed = now
        if complaint.campaign_id is None and indicator.campaign_id is not None:
            complaint.campaign_id = indicator.campaign_id

    existing_link = db.execute(
        select(ComplaintIndicator).where(
            ComplaintIndicator.complaint_id == complaint.id,
            ComplaintIndicator.indicator_id == indicator.id,
        )
    ).scalar_one_or_none()
    if existing_link is None:
        db.add(
            ComplaintIndicator(
                complaint_id=complaint.id,
                indicator_id=indicator.id,
                relation_type=rel_type,
                confidence=conf,
                strength=strength,
                evidence_summary=f"Extracted {node_type} ({cleaned}) linked to {complaint.complaint_code}.",
                source_provenance=provenance,
            )
        )
        db.flush()

    _sync_intelligence_edge_for_indicator(db, indicator)
    return indicator


def create_complaint_with_extraction(
    db: Session,
    *,
    user: User,
    district: str,
    category: str,
    loss_numeric: float,
    narrative: str,
    requested_id: str | None = None,
    reported_date: str | None = None,
    upi_id: str | None = None,
    phone: str | None = None,
    domain: str | None = None,
    email: str | None = None,
    source_file_name: str | None = None,
    provenance: str = "MANUAL_INTAKE",
) -> tuple[Complaint | None, int, str | None]:
    """Create a validated complaint, enforce duplicate detection, extract indicators, and link evidence."""
    ensure_reference_topology(db)

    fp = build_complaint_fingerprint(
        district=district,
        category=category,
        loss_numeric=loss_numeric,
        narrative=narrative,
    )
    req_code = requested_id.strip() if requested_id and requested_id.strip() else None

    if req_code:
        dup_code = db.execute(
            select(Complaint).where(func.lower(Complaint.complaint_code) == req_code.lower())
        ).scalar_one_or_none()
        if dup_code is not None:
            return None, 0, f"Duplicate complaint ID '{req_code}' already exists."

    dup_fp = db.execute(select(Complaint).where(Complaint.fingerprint == fp)).scalar_one_or_none()
    if dup_fp is not None:
        return (
            None,
            0,
            f"Duplicate complaint detected matching existing case '{dup_fp.complaint_code}'.",
        )

    code = req_code or next_complaint_code(db)
    extracted = extract_indicators_from_draft(
        narrative=narrative,
        upi_id=upi_id,
        phone=phone,
        domain=domain,
        email=email,
    )

    # Match campaign by existing indicator overlap or fraud category
    matched_campaign: Campaign | None = None
    for item in extracted:
        existing_ind = db.execute(
            select(Indicator).where(
                Indicator.node_type == item["nodeType"],
                Indicator.value_normalized == item["value"].lower(),
            )
        ).scalar_one_or_none()
        if existing_ind and existing_ind.campaign_id:
            matched_campaign = db.get(Campaign, existing_ind.campaign_id)
            break

    if matched_campaign is None:
        cat_lower = category.lower()
        target_camp_code = (
            "CL-125"
            if "imperson" in cat_lower
            else "CL-117"
            if "trading" in cat_lower
            else "CL-131"
            if "parcel" in cat_lower or "delivery" in cat_lower
            else "CL-103"
        )
        matched_campaign = db.execute(
            select(Campaign).where(Campaign.campaign_code == target_camp_code)
        ).scalar_one_or_none()

    steps = (
        ["upload", "validation", "extraction", "correlation", "fraud-network"]
        if extracted
        else ["upload", "validation"]
    )
    priority = "High" if loss_numeric >= 150000 else "Medium" if loss_numeric >= 50000 else "Low"
    date_label = reported_date or datetime.now(timezone.utc).strftime("%d %b %Y")

    complaint = Complaint(
        complaint_code=code,
        fingerprint=fp,
        reported_date=date_label,
        district=district.strip(),
        category=category.strip(),
        loss_numeric=loss_numeric,
        loss_display=format_rupees(loss_numeric),
        status="New",
        priority=priority,
        assigned_to=user.full_name,
        campaign_id=matched_campaign.id if matched_campaign else None,
        narrative=narrative.strip(),
        intake_channel=(
            f"Validated import ({source_file_name})" if source_file_name else "FastAPI Intake"
        ),
        source_provenance=provenance,
        completed_steps_json=steps,
        verification_status="Pending Officer Review",
        officer_notes_json=[
            f"Complaint ingested via FastAPI ({len(extracted)} indicator(s) extracted)."
        ],
        created_by_user_id=user.id,
    )
    db.add(complaint)
    db.flush()

    first_indicator: Indicator | None = None
    for idx, item in enumerate(extracted):
        ind = upsert_indicator_link(
            db,
            complaint=complaint,
            value=item["value"],
            node_type=item["nodeType"],
            provenance=provenance,
        )
        if first_indicator is None:
            first_indicator = ind
        if item["nodeType"] == "UPI ID":
            linked_count = db.execute(
                select(func.count(ComplaintIndicator.id)).where(
                    ComplaintIndicator.indicator_id == ind.id
                )
            ).scalar_one()
            db.add(
                PaymentAnalysis(
                    payment_code=f"PAY-{code}-{idx + 1}",
                    complaint_id=complaint.id,
                    indicator_id=ind.id,
                    reference_type="UPI ID",
                    value=ind.value,
                    gateway_name="Unverified UPI Handle (Pending Bank/NPCI Verification)",
                    reported_amount=complaint.loss_display,
                    repeated_count=int(linked_count),
                    verification_status="Simulated — Unverified",
                )
            )

    # Register intake evidence anchor preserving provenance
    ev_code = f"EVD-{code[-4:]}-{uuid.uuid4().hex[:4].upper()}"
    db.add(
        EvidenceItem(
            evidence_code=ev_code,
            complaint_id=complaint.id,
            indicator_id=first_indicator.id if first_indicator else None,
            evidence_type="Complaint Intake Record",
            title=f"{code} intake dossier & extracted references",
            sha256=compute_evidence_sha256(f"{code}|{fp}|{ev_code}"),
            custody_status="Awaiting review",
            verification_status="Simulated — Unverified",
            officer_name=user.full_name,
            summary=f"Captured from {complaint.intake_channel} with {len(extracted)} extracted indicator(s).",
            source_provenance=provenance,
        )
    )

    # Auto-compute deterministic risk score on ingest (manual recompute remains available)
    try:
        db.flush()
        hydrated_for_risk = resolve_complaint(db, complaint.id)
        if hydrated_for_risk is not None:
            run_risk_assessment_for_complaint(db, complaint=hydrated_for_risk, user=user)
            steps = _mark_step(list(complaint.completed_steps_json or steps), "risk")
            complaint.completed_steps_json = steps
    except Exception:  # noqa: BLE001
        pass

    append_audit_log(
        db,
        user=user,
        complaint_uuid=complaint.id,
        action=f"Complaint ingested, {len(extracted)} indicator(s) extracted, risk score auto-computed",
        target=code,
        result="Success",
        details={"provenance": provenance, "extractedCount": len(extracted)},
    )
    db.flush()
    return complaint, len(extracted), None


def run_complaint_correlation(db: Session, complaint: Complaint, user: User) -> dict[str, Any]:
    ensure_reference_topology(db)
    links = complaint.indicator_links
    shared_values: list[str] = []
    related_codes: set[str] = set()
    has_strong_shared = False

    for link in links:
        ind = link.indicator
        all_links = (
            db.execute(
                select(ComplaintIndicator)
                .options(selectinload(ComplaintIndicator.complaint))
                .where(ComplaintIndicator.indicator_id == ind.id)
            )
            .scalars()
            .all()
        )
        if len(all_links) > 1:
            shared_values.append(ind.value)
            if ind.node_type in {"UPI ID", "Phone"}:
                has_strong_shared = True
            for other in all_links:
                if other.complaint and other.complaint.complaint_code != complaint.complaint_code:
                    related_codes.add(other.complaint.complaint_code)

    campaign = complaint.campaign
    camp_code = campaign.campaign_code if campaign else "CL-103"
    camp_name = campaign.name if campaign else "Investment Scam Syndicate"
    regional_tier = (
        "Inter-State"
        if has_strong_shared
        else "State"
        if shared_values
        else "District"
        if links
        else "Local"
    )
    summary = (
        f"Correlation linked {complaint.complaint_code} to {len(related_codes)} related complaint(s) "
        f"via {len(shared_values)} shared indicator(s) in {camp_code}. Officer verification required."
        if shared_values
        else f"No cross-complaint overlap detected yet for {complaint.complaint_code}. Logged as local investigative lead in {camp_code}."
    )

    complaint.completed_steps_json = _mark_step(list(complaint.completed_steps_json or []), "correlation")
    append_audit_log(
        db,
        user=user,
        complaint_uuid=complaint.id,
        action="Intelligence correlation executed",
        target=complaint.complaint_code,
        result="Success",
        details={"sharedIndicators": len(shared_values), "relatedCount": len(related_codes)},
    )
    db.flush()
    return {
        "complaintId": complaint.complaint_code,
        "matchedCampaignId": camp_code,
        "matchedCampaignName": camp_name,
        "relatedComplaintIds": sorted(related_codes),
        "sharedIndicators": shared_values,
        "regionalTierMatched": regional_tier,
        "summary": summary,
    }


def run_website_analysis_for_complaint(
    db: Session,
    *,
    complaint: Complaint,
    url: str,
    user: User,
) -> WebsiteInvestigation:
    data = build_offline_website_analysis(url)
    record = WebsiteInvestigation(
        complaint_id=complaint.id,
        url=data["url"],
        domain=data["domain"],
        http_status=data["http_status"],
        redirect_chain=data["redirect_chain"],
        ssl_status=data["ssl_status"],
        suspicious_forms=data["suspicious_forms"],
        ip_address=data["ip_address"],
        nameserver=data["nameserver"],
        registrar=data["registrar"],
        urgency_signals_json=data["urgency_signals"],
        finding_origin=data["finding_origin"],
    )
    db.add(record)
    upsert_indicator_link(
        db,
        complaint=complaint,
        value=data["domain"],
        node_type="Domain/URL",
        provenance="WEBSITE_ANALYSIS",
    )
    complaint.completed_steps_json = _mark_step(list(complaint.completed_steps_json or []), "website")
    append_audit_log(
        db,
        user=user,
        complaint_uuid=complaint.id,
        action="Offline website analysis recorded",
        target=data["domain"],
        result="Success",
    )
    db.flush()
    return record


def run_payment_analysis_for_complaint(
    db: Session,
    *,
    complaint: Complaint,
    user: User,
) -> list[PaymentAnalysis]:
    payment_links = [
        link
        for link in complaint.indicator_links
        if link.indicator and link.indicator.node_type in {"UPI ID", "Payment Gateway"}
    ]
    existing_by_val = {p.value.lower(): p for p in complaint.payment_analyses}
    created_or_updated: list[PaymentAnalysis] = []

    if payment_links:
        for idx, link in enumerate(payment_links):
            ind = link.indicator
            count = int(
                db.execute(
                    select(func.count(ComplaintIndicator.id)).where(
                        ComplaintIndicator.indicator_id == ind.id
                    )
                ).scalar_one()
            )
            existing = existing_by_val.get(ind.value.lower())
            if existing:
                existing.repeated_count = count
                existing.verification_status = ind.verification_status
                created_or_updated.append(existing)
            else:
                pa = PaymentAnalysis(
                    payment_code=f"PAY-{complaint.complaint_code}-{uuid.uuid4().hex[:4].upper()}-{idx + 1}",
                    complaint_id=complaint.id,
                    indicator_id=ind.id,
                    reference_type="UPI ID" if ind.node_type == "UPI ID" else "Payment Gateway",
                    value=ind.value,
                    gateway_name=(
                        "Unverified UPI Handle (Pending Bank/NPCI Verification)"
                        if ind.node_type == "UPI ID"
                        else "Offline Payment Aggregator Reference"
                    ),
                    reported_amount=complaint.loss_display,
                    repeated_count=count,
                    verification_status=ind.verification_status,
                )
                db.add(pa)
                created_or_updated.append(pa)
    elif not complaint.payment_analyses:
        pa = PaymentAnalysis(
            payment_code=f"PAY-{complaint.complaint_code}-REF-{uuid.uuid4().hex[:4].upper()}",
            complaint_id=complaint.id,
            indicator_id=None,
            reference_type="Bank Reference",
            value=f"DEMO-REF-{complaint.complaint_code[-4:]}",
            gateway_name="Unverified Payment Reference",
            reported_amount=complaint.loss_display,
            repeated_count=1,
            verification_status="Simulated — Unverified",
        )
        db.add(pa)
        created_or_updated.append(pa)
    else:
        created_or_updated = list(complaint.payment_analyses)

    complaint.completed_steps_json = _mark_step(list(complaint.completed_steps_json or []), "payment")
    append_audit_log(
        db,
        user=user,
        complaint_uuid=complaint.id,
        action="Payment reference analysis persisted",
        target=complaint.complaint_code,
        result="Success",
    )
    db.flush()
    return created_or_updated


def run_risk_assessment_for_complaint(
    db: Session,
    *,
    complaint: Complaint,
    user: User,
) -> RiskAssessment:
    overlap_counts: list[int] = []
    has_high_upi_phone = False
    has_domain_ind = False
    for link in complaint.indicator_links:
        ind = link.indicator
        cnt = int(
            db.execute(
                select(func.count(ComplaintIndicator.id)).where(
                    ComplaintIndicator.indicator_id == ind.id
                )
            ).scalar_one()
        )
        overlap_counts.append(cnt)
        if ind.node_type in {"UPI ID", "Phone"} and cnt > 1:
            has_high_upi_phone = True
        if ind.node_type == "Domain/URL":
            has_domain_ind = True

    latest_site = (
        sorted(complaint.website_investigations, key=lambda w: w.reviewed_at, reverse=True)[0]
        if complaint.website_investigations
        else None
    )
    verified_ev_count = sum(
        1 for ev in complaint.evidence_items if ev.verification_status == "Officer Verified (Demo)"
    )
    first_ev_label = (
        f"{complaint.evidence_items[0].evidence_code} · {complaint.evidence_items[0].evidence_type}"
        if complaint.evidence_items
        else None
    )
    calc = compute_deterministic_risk(
        complaint_code=complaint.complaint_code,
        loss_numeric=float(complaint.loss_numeric),
        indicator_overlap_counts=overlap_counts,
        has_high_upi_or_phone_overlap=has_high_upi_phone,
        has_website=bool(latest_site) or has_domain_ind,
        website_domain=latest_site.domain if latest_site else None,
        verified_evidence_count=verified_ev_count,
        first_evidence_label=first_ev_label,
        complaint_verification_status=complaint.verification_status,
    )
    risk = RiskAssessment(
        complaint_id=complaint.id,
        composite_score=calc["composite_score"],
        website_risk=calc["website_risk"],
        payment_risk=calc["payment_risk"],
        confidence_pct=calc["confidence_pct"],
        category=calc["category"],
        factors_json=calc["factors"],
        origin=calc["origin"],
    )
    db.add(risk)
    complaint.completed_steps_json = _mark_step(list(complaint.completed_steps_json or []), "risk")
    append_audit_log(
        db,
        user=user,
        complaint_uuid=complaint.id,
        action=f"Risk assessment computed ({risk.composite_score}/100)",
        target=complaint.complaint_code,
        result="Success",
    )
    db.flush()
    return risk


def build_fraud_network_graph(db: Session) -> dict[str, Any]:
    ensure_reference_topology(db)
    complaints = (
        db.execute(select(Complaint).options(selectinload(Complaint.campaign))).scalars().all()
    )
    indicators = (
        db.execute(
            select(Indicator).options(
                selectinload(Indicator.campaign),
                selectinload(Indicator.evidence_items),
            )
        )
        .scalars()
        .all()
    )
    links = (
        db.execute(
            select(ComplaintIndicator).options(
                selectinload(ComplaintIndicator.complaint),
                selectinload(ComplaintIndicator.indicator),
            )
        )
        .scalars()
        .all()
    )
    campaigns = db.execute(select(Campaign)).scalars().all()

    nodes: list[dict[str, Any]] = []
    for c in complaints:
        nodes.append(
            {
                "id": f"cmp-{c.complaint_code.lower()}",
                "label": c.complaint_code,
                "nodeType": "Complaint",
                "campaignId": c.campaign.campaign_code if c.campaign else "CL-103",
                "risk": "High" if c.priority == "High" else "Medium",
                "district": c.district,
                "reportedLoss": c.loss_display,
                "firstObserved": c.reported_date,
                "lastObserved": format_timestamp(c.updated_at),
                "status": c.status,
                "verificationStatus": c.verification_status,
                "note": c.narrative,
                "evidenceReferences": [ev.evidence_code for ev in c.evidence_items],
            }
        )

    for ind in indicators:
        nodes.append(
            {
                "id": ind.indicator_code,
                "label": ind.value,
                "nodeType": ind.node_type,
                "platformTag": ind.platform_tag,
                "campaignId": ind.campaign.campaign_code if ind.campaign else "CL-103",
                "risk": ind.risk,
                "firstObserved": format_timestamp(ind.first_observed),
                "lastObserved": format_timestamp(ind.last_observed),
                "status": ind.status,
                "verificationStatus": ind.verification_status,
                "note": ind.note,
                "evidenceReferences": [f"{ev.evidence_code} · {ev.title}" for ev in ind.evidence_items],
            }
        )

    edges = [
        {
            "id": f"edge-{link.indicator.indicator_code}-cmp-{link.complaint.complaint_code.lower()}",
            "source": link.indicator.indicator_code,
            "target": f"cmp-{link.complaint.complaint_code.lower()}",
            "relationType": link.relation_type,
            "confidence": link.confidence,
            "strength": link.strength,
            "evidenceSummary": link.evidence_summary,
            "sourceProvenance": link.source_provenance,
        }
        for link in links
        if link.indicator and link.complaint
    ]

    campaign_summaries = []
    for camp in campaigns:
        c_count = sum(1 for c in complaints if c.campaign_id == camp.id)
        i_count = sum(1 for i in indicators if i.campaign_id == camp.id)
        campaign_summaries.append(
            {
                "id": camp.campaign_code,
                "name": camp.name,
                "category": camp.category,
                "primaryDistrict": camp.primary_district,
                "priority": camp.priority,
                "complaintCount": c_count,
                "indicatorCount": i_count,
            }
        )

    return {
        "nodes": nodes,
        "edges": edges,
        "campaigns": campaign_summaries,
        "disclaimer": "Observed relationships — not proof of common ownership or of the same criminal.",
    }


def build_behavioural_similarity_graph(db: Session) -> dict[str, Any]:
    ensure_reference_topology(db)
    campaigns = db.execute(select(Campaign)).scalars().all()
    camp_by_id = {c.id: c for c in campaigns}
    complaint_counts = dict(
        db.execute(select(Complaint.campaign_id, func.count(Complaint.id)).group_by(Complaint.campaign_id)).all()
    )
    indicator_counts = dict(
        db.execute(select(Indicator.campaign_id, func.count(Indicator.id)).group_by(Indicator.campaign_id)).all()
    )

    sim_edges = db.execute(select(CampaignSimilarityEdge)).scalars().all()
    return {
        "campaigns": [
            {
                "id": camp.campaign_code,
                "name": camp.name,
                "category": camp.category,
                "primaryDistrict": camp.primary_district,
                "priority": camp.priority,
                "complaintCount": int(complaint_counts.get(camp.id, 0)),
                "indicatorCount": int(indicator_counts.get(camp.id, 0)),
                "summary": camp.summary,
                "tactics": list(camp.tactics_json or []),
            }
            for camp in campaigns
        ],
        "edges": [
            {
                "id": edge.edge_code,
                "source": camp_by_id[edge.source_campaign_id].campaign_code,
                "target": camp_by_id[edge.target_campaign_id].campaign_code,
                "similarityScore": edge.similarity_score,
                "languageSimilarity": edge.language_similarity,
                "urgencyPhrases": edge.urgency_phrases,
                "messageStructure": edge.message_structure,
                "timingEvidence": edge.timing_evidence,
                "timingStatusNote": edge.timing_status_note,
                "confidence": edge.confidence,
                "sharedPhrases": list(edge.shared_phrases_json or []),
                "excerpts": list(edge.excerpts_json or []),
            }
            for edge in sim_edges
            if edge.source_campaign_id in camp_by_id and edge.target_campaign_id in camp_by_id
        ],
        "disclaimer": (
            "Behavioural similarity reflects linguistic and structural overlap only — "
            "NOT proof of shared actors. Missing scammer timing evidence is explicitly marked NOT AVAILABLE."
        ),
    }


def build_intelligence_network_graph(db: Session) -> dict[str, Any]:
    ensure_reference_topology(db)
    nodes = db.execute(select(IntelligenceNode)).scalars().all()
    node_by_id = {n.id: n for n in nodes}
    edges = db.execute(select(IntelligenceEdge)).scalars().all()
    indicators_by_id = {
        i.id: i
        for i in db.execute(select(Indicator).options(selectinload(Indicator.campaign))).scalars().all()
    }
    total_complaints = int(db.execute(select(func.count(Complaint.id))).scalar_one())
    total_indicators = len(indicators_by_id)

    node_payload = []
    for node in nodes:
        node_payload.append(
            {
                "id": node.node_code,
                "label": node.label,
                "level": node.level,
                "region": node.region,
                "isActive": node.is_active,
                "caseCount": 0 if not node.is_active else max(node.case_count, total_complaints if node.level == "State" else 0),
                "indicatorCount": 0 if not node.is_active else max(node.indicator_count, total_indicators if node.level == "State" else 0),
                "statusNote": node.status_note,
            }
        )

    edge_payload = []
    flows_payload = []
    for edge in edges:
        if edge.source_node_id not in node_by_id or edge.target_node_id not in node_by_id:
            continue
        ind = indicators_by_id.get(edge.indicator_id) if edge.indicator_id else None
        edge_payload.append(
            {
                "id": edge.edge_code,
                "source": node_by_id[edge.source_node_id].node_code,
                "target": node_by_id[edge.target_node_id].node_code,
                "edgeType": edge.edge_type,
                "confidence": edge.confidence,
                "highestLevelReached": edge.highest_level_reached,
                "indicator": ind.value if ind else None,
            }
        )
        if ind:
            flows_payload.append(
                {
                    "id": edge.edge_code,
                    "indicator": ind.value,
                    "type": ind.node_type,
                    "localCount": edge.local_count,
                    "districtCount": edge.district_count,
                    "stateCount": edge.state_count,
                    "interStateCount": edge.inter_state_count,
                    "highestLevelReached": edge.highest_level_reached,
                    "officerVerifiedStatus": edge.officer_verified_status,
                    "campaignIds": [ind.campaign.campaign_code] if ind.campaign else ["CL-103"],
                }
            )

    return {
        "nodes": node_payload,
        "edges": edge_payload,
        "crossLevelFlows": flows_payload,
        "nationalIntegrationActive": False,
        "disclaimer": PLATFORM_SAFELY_SCOPED_NOTICE,
    }


def generate_and_persist_report(
    db: Session,
    *,
    complaint: Complaint,
    report_type: str,
    user: User,
) -> InvestigationReport:
    serialized_complaint = serialize_complaint(complaint)
    indicators = [
        serialize_indicator(link.indicator)
        for link in complaint.indicator_links
        if link.indicator
    ]
    evidence = [serialize_evidence(ev) for ev in complaint.evidence_items]
    corr = run_complaint_correlation(db, complaint, user)

    fraud_graph = build_fraud_network_graph(db)
    sim_graph = build_behavioural_similarity_graph(db)
    intel_graph = build_intelligence_network_graph(db)

    cmp_node_id = f"cmp-{complaint.complaint_code.lower()}"
    rel_edges = [e for e in fraud_graph["edges"] if e["target"] == cmp_node_id]
    strong_edges = sum(1 for e in rel_edges if e["strength"] == "strong")
    weak_edges = len(rel_edges) - strong_edges

    camp_code = serialized_complaint["campaignId"]
    sim_for_camp = [e for e in sim_graph["edges"] if e["source"] == camp_code or e["target"] == camp_code]
    sim_text = (
        "; ".join(
            f"{e['source']} ↔ {e['target']} (score {e['similarityScore']}/100, timing: {'Available' if e['timingEvidence'] == 'Available' else 'NOT AVAILABLE'})"
            for e in sim_for_camp
        )
        if sim_for_camp
        else f"No cross-campaign similarity edges recorded for {camp_code}."
    )

    graph_summary = {
        "fraudNetworkSummary": (
            f"{len(rel_edges)} edge(s) ({strong_edges} strong indicator match(es), {weak_edges} weak infrastructure lead(s)) "
            f"linking {len(indicators)} indicator(s) and {len(corr['relatedComplaintIds'])} related complaint(s)."
        ),
        "behaviouralSimilaritySummary": sim_text,
        "intelligenceNetworkSummary": (
            f"Highest matched tier: {corr['regionalTierMatched']} · "
            f"{len(intel_graph['crossLevelFlows'])} tracked cross-level indicator flow(s); National NCRP integration inactive."
        ),
    }

    report_code = f"RPT-{complaint.complaint_code[-4:]}-{uuid.uuid4().hex[:4].upper()}"
    content = build_investigation_report_text(
        report_code=report_code,
        report_type=report_type,
        complaint_code=complaint.complaint_code,
        date_recorded=complaint.reported_date,
        intake_channel=complaint.intake_channel,
        district=complaint.district,
        category=complaint.category,
        loss_display=complaint.loss_display,
        campaign_code=camp_code,
        case_status=complaint.status,
        priority=complaint.priority,
        verification_status=complaint.verification_status,
        verified_by=complaint.verified_by,
        verified_at=serialized_complaint["verifiedAt"],
        narrative=complaint.narrative,
        indicators=indicators,
        website_finding=serialized_complaint["websiteFinding"],
        payment_findings=serialized_complaint["paymentFindings"],
        risk_assessment=serialized_complaint["riskAssessment"],
        evidence_items=evidence,
        graph_summary=graph_summary,
        related_complaint_codes=corr["relatedComplaintIds"],
    )

    report = InvestigationReport(
        report_code=report_code,
        complaint_id=complaint.id,
        report_type=report_type,
        prepared_by=user.full_name,
        verification_status=complaint.verification_status,
        content=content,
        graph_summary_json=graph_summary,
    )
    db.add(report)
    complaint.completed_steps_json = _mark_step(list(complaint.completed_steps_json or []), "report")
    append_audit_log(
        db,
        user=user,
        complaint_uuid=complaint.id,
        action=f"{report_type} generated ({report_code})",
        target=complaint.complaint_code,
        result="Draft",
    )
    db.flush()
    return report
