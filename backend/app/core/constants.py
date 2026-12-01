"""Shared domain constants matching the Cyber Sentinel AI frontend contract."""

from __future__ import annotations

SYNTHETIC_DEMO_BANNER = (
    "SYNTHETIC DEMO DATA — FICTIONAL INFORMATION, NOT REAL POLICE EVIDENCE."
)

PLATFORM_SAFELY_SCOPED_NOTICE = (
    "No live NCRP integration, police database connectivity, bank/UPI gateway "
    "verification, or automated takedown execution exists in this system. "
    "Technical and behavioural relationships are investigative leads only and "
    "require independent officer verification."
)

VERIFICATION_STATUSES: tuple[str, ...] = (
    "Simulated — Unverified",
    "Pending Officer Review",
    "Officer Verified (Demo)",
    "Needs Review",
    "Rejected",
)

WORKFLOW_STEP_IDS: tuple[str, ...] = (
    "upload",
    "validation",
    "extraction",
    "correlation",
    "website",
    "payment",
    "risk",
    "fraud-network",
    "behavioural-similarity",
    "intelligence-network",
    "evidence",
    "verification",
    "report",
)

ROLES: tuple[str, ...] = (
    "admin",
    "approver",
    "investigator",
    "analyst",
)

# Forbidden victim PII keys that are rejected/stripped from complaint payloads
FORBIDDEN_PII_KEYS: frozenset[str] = frozenset(
    {
        "victim_name",
        "victimname",
        "complainant_name",
        "complainantname",
        "aadhaar",
        "aadhaar_number",
        "pan",
        "pan_number",
        "bank_account",
        "bank_account_number",
        "home_address",
        "residential_address",
        "victim_phone",
        "victim_mobile",
    }
)

INDICATOR_RELATION_MAP: dict[str, tuple[str, str, str]] = {
    "UPI ID": ("SHARED_UPI", "High", "strong"),
    "Phone": ("SHARED_PHONE", "High", "strong"),
    "Domain/URL": ("SHARED_HOSTING", "Medium", "weak"),
    "Email": ("SHARED_PHONE", "Medium", "weak"),
    "Social Handle": ("SHARED_PHONE", "Medium", "weak"),
    "IP Address": ("SHARED_IP", "Low", "weak"),
    "Nameserver": ("SHARED_HOSTING", "Low", "weak"),
    "SSL Certificate": ("SAME_SSL_CERT", "Medium", "weak"),
    "Payment Gateway": ("SHARED_GATEWAY", "Low", "weak"),
}
