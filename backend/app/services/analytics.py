"""Pure domain analytics, indicator extraction, spreadsheet parsing, and report synthesis."""

from __future__ import annotations

import csv
import hashlib
import io
import ipaddress
import re
from datetime import datetime, timedelta, timezone
from typing import Any
from urllib.parse import urlparse

import openpyxl

from app.core.constants import (
    INDICATOR_RELATION_MAP,
    PLATFORM_SAFELY_SCOPED_NOTICE,
    SYNTHETIC_DEMO_BANNER,
)

UPI_REGEX = re.compile(r"\b[a-z0-9._-]+@upi(?:\.[a-z0-9-]+)?\b", re.IGNORECASE)
PHONE_REGEX = re.compile(r"\+91\s?\d{5}\s?\d{5}")
DOMAIN_REGEX = re.compile(
    r"\b[a-z0-9-]+(?:\.[a-z0-9-]+)+\.(?:net|org|invalid|com|in)\b",
    re.IGNORECASE,
)
EMAIL_REGEX = re.compile(
    r"\b[a-z0-9._%+-]+@[a-z0-9.-]+\.(?:invalid|org|com|net)\b",
    re.IGNORECASE,
)


def format_rupees(amount: float) -> str:
    """Format INR currency in Indian grouping matching frontend formatRupees."""
    rounded = int(round(amount))
    if rounded <= 0:
        return "₹0"
    digits = str(rounded)
    if len(digits) <= 3:
        return f"₹{digits}"
    last_three = digits[-3:]
    rest = digits[:-3]
    groups: list[str] = []
    while len(rest) > 2:
        groups.append(rest[-2:])
        rest = rest[:-2]
    if rest:
        groups.append(rest)
    groups.reverse()
    return f"₹{','.join(groups)},{last_three}"


IST = timezone(timedelta(hours=5, minutes=30))


def format_timestamp(dt: datetime | None) -> str:
    if dt is None:
        dt = datetime.now(timezone.utc)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(IST).strftime("%d %b %Y, %I:%M %p IST")


def build_complaint_fingerprint(
    *,
    district: str,
    category: str,
    loss_numeric: float,
    narrative: str,
) -> str:
    """Stable SHA-256 duplicate detection fingerprint across district, category, loss, and narrative."""
    norm_narrative = " ".join(narrative.strip().lower().split())[:200]
    raw = f"{district.strip().lower()}|{category.strip().lower()}|{int(round(loss_numeric))}|{norm_narrative}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def compute_evidence_sha256(seed: str) -> str:
    return hashlib.sha256(seed.encode("utf-8")).hexdigest()


def relation_spec_for_indicator(node_type: str) -> tuple[str, str, str]:
    return INDICATOR_RELATION_MAP.get(node_type, ("SHARED_HOSTING", "Medium", "weak"))


def extract_indicators_from_draft(
    *,
    narrative: str,
    upi_id: str | None = None,
    phone: str | None = None,
    domain: str | None = None,
    email: str | None = None,
) -> list[dict[str, str]]:
    """Deterministic indicator extraction matching frontend extractIndicatorsFromText."""
    found: list[dict[str, str]] = []
    seen: set[str] = set()

    def add(value: str | None, node_type: str) -> None:
        if not value:
            return
        cleaned = value.strip()
        if not cleaned:
            return
        key = f"{node_type}:{cleaned.lower()}"
        if key in seen:
            return
        seen.add(key)
        found.append({"value": cleaned, "nodeType": node_type})

    add(upi_id, "UPI ID")
    add(phone, "Phone")
    add(domain, "Domain/URL")
    add(email, "Email")

    for match in UPI_REGEX.findall(narrative):
        add(match, "UPI ID")
    for match in PHONE_REGEX.findall(narrative):
        add(match, "Phone")
    for match in DOMAIN_REGEX.findall(narrative):
        if "@" not in match:
            add(match, "Domain/URL")
    for match in EMAIL_REGEX.findall(narrative):
        if "@upi" not in match.lower():
            add(match, "Email")

    return found


def validate_offline_website_url(raw_url: str) -> tuple[str, str]:
    """Validate and normalize URL strictly offline without performing outbound HTTP requests.

    Blocks non-http(s) schemes and private/loopback IP literals to defend against SSRF
    even if future active sandboxes are introduced.
    """
    cleaned = raw_url.strip()
    if not cleaned:
        raise ValueError("URL or domain cannot be empty.")

    normalized = cleaned if re.match(r"^https?://", cleaned, re.IGNORECASE) else f"https://{cleaned}"
    parsed = urlparse(normalized)
    if parsed.scheme.lower() not in {"http", "https"} or not parsed.hostname:
        raise ValueError("Invalid URL format. Provide an http(s) URL or valid hostname.")

    host = parsed.hostname.lower()
    if host in {"localhost", "127.0.0.1", "0.0.0.0", "::1"} or host.endswith(".local"):
        raise ValueError("Loopback or local network addresses are blocked for security.")

    try:
        ip_obj = ipaddress.ip_address(host)
        if ip_obj.is_private or ip_obj.is_loopback or ip_obj.is_link_local or ip_obj.is_reserved:
            raise ValueError("Private, link-local, or reserved IP targets are blocked.")
    except ValueError as exc:
        if "blocked" in str(exc):
            raise
        # Not an IP literal; verify hostname has at least one dot
        if "." not in host:
            raise ValueError("Hostname must include a valid domain suffix.") from exc

    return normalized, host


def build_offline_website_analysis(raw_url: str) -> dict[str, Any]:
    """Produce deterministic offline website analysis metadata (never contacts live external sites)."""
    normalized, host = validate_offline_website_url(raw_url)
    return {
        "url": normalized,
        "domain": host,
        "http_status": "200 · Offline sandbox analysis (no live site contacted)",
        "redirect_chain": (
            "1 hop → signin-check.example.invalid" if "portal" in host else "Direct (0 hops)"
        ),
        "ssl_status": "Certificate metadata queued · independent verification required",
        "suspicious_forms": 2 if any(k in host for k in ("portal", "login", "trade", "verify")) else 1,
        "ip_address": "192.0.2.41",
        "nameserver": "ns1.demo-host.invalid",
        "registrar": "Offline Registrar Snapshot (Unverified)",
        "urgency_signals": [
            "Time-limited deposit or verification prompt detected (offline ruleset)",
            "Credential / UPI payment collection pattern flagged (no external crawl performed)",
        ],
        "finding_origin": "Simulated — Unverified",
    }


def compute_deterministic_risk(
    *,
    complaint_code: str,
    loss_numeric: float,
    indicator_overlap_counts: list[int],
    has_high_upi_or_phone_overlap: bool,
    has_website: bool,
    website_domain: str | None,
    verified_evidence_count: int,
    first_evidence_label: str | None,
    complaint_verification_status: str,
) -> dict[str, Any]:
    """Deterministic risk calculation aligned with frontend computeRiskScore."""
    max_overlap = max(indicator_overlap_counts, default=1)
    indicator_count = len(indicator_overlap_counts)
    payment_risk = min(95, (68 if has_high_upi_or_phone_overlap else 44) + max_overlap * 4)
    website_risk = 76 if has_website else 42
    composite_score = min(
        95,
        round(payment_risk * 0.55 + website_risk * 0.30 + min(15, indicator_count * 4)),
    )
    confidence_pct = min(
        92,
        54 + verified_evidence_count * 10 + (12 if has_high_upi_or_phone_overlap else 0),
    )
    category = (
        "Elevated" if composite_score >= 70 else "Moderate" if composite_score >= 45 else "Low"
    )
    loss_score = 80 if loss_numeric >= 200000 else 60 if loss_numeric >= 50000 else 35
    loss_severity = "High" if loss_numeric >= 200000 else "Medium" if loss_numeric >= 50000 else "Low"

    factors = [
        {
            "label": f"Cross-complaint indicator reuse (max {max_overlap} case{'' if max_overlap == 1 else 's'})",
            "score": payment_risk,
            "severity": "High" if payment_risk >= 75 else "Medium" if payment_risk >= 50 else "Low",
            "evidenceSource": first_evidence_label or "Pending evidence annexure",
            "confidence": "High" if has_high_upi_or_phone_overlap else "Medium",
        },
        {
            "label": (
                "Suspicious website / domain infrastructure signals"
                if has_website
                else "No website capture submitted yet"
            ),
            "score": website_risk,
            "severity": "Medium" if has_website else "Low",
            "evidenceSource": (
                f"{website_domain} · Offline analysis" if website_domain else "Website step pending"
            ),
            "confidence": "Medium" if has_website else "Low",
        },
        {
            "label": f"Reported loss tier ({format_rupees(loss_numeric)})",
            "score": loss_score,
            "severity": loss_severity,
            "evidenceSource": f"{complaint_code} · Complaint intake",
            "confidence": "Medium",
        },
    ]

    origin = (
        "Officer Verified (Demo)"
        if complaint_verification_status == "Officer Verified (Demo)"
        else "Simulated — Unverified"
    )
    return {
        "composite_score": composite_score,
        "website_risk": website_risk,
        "payment_risk": payment_risk,
        "confidence_pct": confidence_pct,
        "category": category,
        "factors": factors,
        "origin": origin,
    }


def parse_spreadsheet_bytes(file_bytes: bytes, file_name: str) -> tuple[list[str], list[dict[str, str]]]:
    """Parse CSV or XLSX uploads safely in memory without external shell commands."""
    lower = file_name.lower()
    if lower.endswith(".csv"):
        text = file_bytes.decode("utf-8-sig", errors="replace")
        reader = csv.DictReader(io.StringIO(text))
        headers = [h.strip() for h in (reader.fieldnames or []) if h and h.strip()]
        rows: list[dict[str, str]] = []
        for raw_row in reader:
            cleaned = {
                str(k).strip(): (str(v).strip() if v is not None else "")
                for k, v in raw_row.items()
                if k is not None and str(k).strip()
            }
            if any(cleaned.values()):
                rows.append(cleaned)
        return headers, rows

    if lower.endswith(".xlsx"):
        wb = openpyxl.load_workbook(io.BytesIO(file_bytes), read_only=True, data_only=True)
        try:
            sheet = wb.active
            if sheet is None:
                return [], []
            raw_rows = list(sheet.iter_rows(values_only=True))
            if not raw_rows:
                return [], []
            headers = [str(cell).strip() if cell is not None else "" for cell in raw_rows[0]]
            headers = [h for h in headers if h]
            rows = []
            for row_vals in raw_rows[1:]:
                record: dict[str, str] = {}
                for idx, header in enumerate(headers):
                    val = row_vals[idx] if idx < len(row_vals) else None
                    record[header] = str(val).strip() if val is not None else ""
                if any(record.values()):
                    rows.append(record)
            return headers, rows
        finally:
            wb.close()

    raise ValueError("Unsupported file format. Only .csv and .xlsx files are accepted.")


def normalize_numeric_loss(raw: str | float | int | None) -> float | None:
    if raw is None:
        return None
    if isinstance(raw, (int, float)):
        return float(raw) if raw >= 0 else None
    cleaned = re.sub(r"[₹,\s]|inr", "", str(raw), flags=re.IGNORECASE)
    if not cleaned:
        return None
    try:
        val = float(cleaned)
        return val if val >= 0 else None
    except ValueError:
        return None


def map_row_to_draft_dict(row: dict[str, str], column_mapping: dict[str, str] | None = None) -> dict[str, Any]:
    """Map raw spreadsheet row to ComplaintDraftRequest fields using explicit or heuristic mapping."""
    lower_lookup = {k.lower(): v for k, v in row.items()}

    def pick(target_key: str, aliases: tuple[str, ...]) -> str:
        if column_mapping and column_mapping.get(target_key):
            col_name = column_mapping[target_key]
            return row.get(col_name, "").strip()
        for alias in aliases:
            if alias in lower_lookup and lower_lookup[alias].strip():
                return lower_lookup[alias].strip()
        return ""

    loss_val = normalize_numeric_loss(
        pick("loss", ("lossinr", "loss_inr", "loss", "lossnumeric", "reported_loss", "amount"))
    )
    return {
        "requestedId": pick("complaintId", ("caseref", "complaint_id", "complaintid", "case_id", "id")) or None,
        "date": pick("date", ("date", "reported_date", "incident_date")) or None,
        "district": pick("district", ("reportingdistrict", "district", "city", "jurisdiction")),
        "category": pick("category", ("scamcategory", "category", "fraud_category", "crime_type")),
        "lossNumeric": loss_val if loss_val is not None else -1,
        "narrative": pick("narrative", ("casesummary", "narrative", "summary", "description")),
        "upiId": pick("upiId", ("upihandle", "upi_id", "upi", "upiid")) or None,
        "phone": pick("phone", ("contactphone", "phone", "mobile", "contact_phone")) or None,
        "domain": pick("domain", ("portaldomain", "domain", "url", "website")) or None,
        "email": pick("email", ("emailref", "email", "contact_email")) or None,
    }


def build_investigation_report_text(
    *,
    report_code: str,
    report_type: str,
    complaint_code: str,
    date_recorded: str,
    intake_channel: str,
    district: str,
    category: str,
    loss_display: str,
    campaign_code: str,
    case_status: str,
    priority: str,
    verification_status: str,
    verified_by: str | None,
    verified_at: str | None,
    narrative: str,
    indicators: list[dict[str, Any]],
    website_finding: dict[str, Any] | None,
    payment_findings: list[dict[str, Any]],
    risk_assessment: dict[str, Any] | None,
    evidence_items: list[dict[str, Any]],
    graph_summary: dict[str, Any],
    related_complaint_codes: list[str],
) -> str:
    """Compile structured 9-section Investigation Report matching frontend report format."""
    indicator_lines = (
        "\n".join(
            f"- [{i['nodeType']}] {i['value']} | Risk: {i['risk']} | Confidence: {i['confidence']} | "
            f"Status: {i['verificationStatus']} | Linked cases: {', '.join(i['sourceComplaintIds'])}"
            for i in indicators
        )
        if indicators
        else "- No digital indicators extracted for this complaint yet."
    )
    evidence_lines = (
        "\n".join(
            f"- {e['id']} ({e['type']}) | Title: {e['title']} | Custody: {e['custodyStatus']} | "
            f"Verification: {e['verificationStatus']} | SHA-256: {e['sha256']}"
            for e in evidence_items
        )
        if evidence_items
        else "- No evidence items registered yet."
    )
    payment_lines = (
        "\n".join(
            f"- {p['referenceType']}: {p['value']} | Channel: {p['gatewayName']} | "
            f"Loss: {p['reportedAmount']} | Linked Cases: {p['repeatedCount']} | Status: {p['verificationStatus']}"
            for p in payment_findings
        )
        if payment_findings
        else "- No payment references compiled yet."
    )
    website_block = (
        "\n".join(
            [
                f"URL: {website_finding['url']} | Domain: {website_finding['domain']}",
                f"HTTP: {website_finding['httpStatus']} | Redirects: {website_finding['redirectChain']}",
                f"IP: {website_finding['ipAddress']} | NS: {website_finding['nameserver']} | SSL: {website_finding['sslStatus']}",
                f"Standing: {website_finding['findingOrigin']} (Reviewed {website_finding['reviewedAt']})",
            ]
        )
        if website_finding
        else f"No website snapshot recorded for {complaint_code}."
    )
    risk_block = (
        "\n".join(
            [
                f"Composite Risk Score: {risk_assessment['compositeScore']}/100 ({risk_assessment['category']})",
                f"Website Risk: {risk_assessment['websiteRisk']}/100 | Payment Risk: {risk_assessment['paymentRisk']}/100 | Confidence: {risk_assessment['confidencePct']}%",
                f"Origin: {risk_assessment['origin']} | Computed: {risk_assessment['computedAt']}",
            ]
        )
        if risk_assessment
        else "Provisional Risk Score: Not yet computed."
    )

    verified_clause = (
        f" (by {verified_by} at {verified_at})"
        if verified_by
        else " — Requires independent officer verification"
    )

    return "\n".join(
        [
            SYNTHETIC_DEMO_BANNER,
            f"{report_type.upper()} — CYBER SENTINEL AI (FASTAPI + POSTGRESQL BACKEND)",
            f"Notice: {PLATFORM_SAFELY_SCOPED_NOTICE}",
            "",
            "1. COMPLAINT INFORMATION & VERIFICATION STANDING",
            f"Report ID: {report_code}",
            f"Complaint ID: {complaint_code}",
            f"Date Recorded: {date_recorded} | Intake Channel: {intake_channel}",
            f"District: {district} | Category: {category} | Reported Loss: {loss_display}",
            f"Campaign Cluster: {campaign_code} | Case Status: {case_status} | Priority: {priority}",
            f"Officer Verification Status: {verification_status}{verified_clause}",
            "",
            "2. CASE SUMMARY",
            narrative,
            "",
            f"3. EXTRACTED DIGITAL INDICATORS ({len(indicators)})",
            indicator_lines,
            "",
            "4. WEBSITE ANALYSIS (OFFLINE)",
            website_block,
            "",
            "5. PAYMENT ANALYSIS",
            payment_lines,
            "",
            "6. PROVISIONAL RISK ASSESSMENT",
            risk_block,
            "",
            "7. GRAPH RELATIONSHIP SUMMARY",
            f"- Fraud Network Graph: {graph_summary.get('fraudNetworkSummary', 'Synchronized with PostgreSQL')}",
            f"- Behavioural Similarity Graph: {graph_summary.get('behaviouralSimilaritySummary', 'Campaign edges persisted in PostgreSQL')}",
            f"- Intelligence Network Graph: {graph_summary.get('intelligenceNetworkSummary', 'Layered regional hierarchy (National inactive)')}",
            f"- Related Complaints: {', '.join(related_complaint_codes) if related_complaint_codes else 'None'}",
            "",
            f"8. EVIDENCE INVENTORY ({len(evidence_items)})",
            evidence_lines,
            "",
            "9. INVESTIGATION LIMITATIONS & OFFICER SAFEGUARD",
            f"- {SYNTHETIC_DEMO_BANNER}",
            f"- {PLATFORM_SAFELY_SCOPED_NOTICE}",
            "- Independent legal verification and official evidentiary preservation remain mandatory.",
        ]
    )
