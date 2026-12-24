"""Strict Pydantic v2 request and response schemas aligned with frontend contracts."""

from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.core.constants import FORBIDDEN_PII_KEYS

VerificationStatusLiteral = Literal[
    "Simulated — Unverified",
    "Pending Officer Review",
    "Officer Verified (Demo)",
    "Needs Review",
    "Rejected",
]

RoleLiteral = Literal["admin", "approver", "investigator", "analyst"]

IndicatorNodeTypeLiteral = Literal[
    "UPI ID",
    "Phone",
    "Domain/URL",
    "Email",
    "Social Handle",
    "IP Address",
    "Nameserver",
    "SSL Certificate",
    "Payment Gateway",
]


def _reject_pii_fields(values: Any) -> Any:
    if isinstance(values, dict):
        lowered = {str(k).strip().lower() for k in values.keys()}
        found = lowered.intersection(FORBIDDEN_PII_KEYS)
        if found:
            raise ValueError(
                f"Sensitive victim PII field(s) rejected for data protection: {', '.join(sorted(found))}"
            )
    return values


# ---------------------------------------------------------------------------
# Health & Auth / RBAC Schemas
# ---------------------------------------------------------------------------


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    service: str
    version: str
    database: str
    mode: Literal["FASTAPI_BACKEND"] = "FASTAPI_BACKEND"
    disclaimer: str


class AuthBootstrapRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(default="Cyber Crime Wing Administrator", min_length=2, max_length=160)
    district: str = Field(default="Chennai", min_length=2, max_length=120)


class AuthLoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: str | None = Field(default=None, min_length=3, max_length=255)
    identifier: str | None = Field(default=None, min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=128)

    @model_validator(mode="after")
    def _require_email_or_identifier(self) -> "AuthLoginRequest":
        if not (self.email or self.identifier):
            raise ValueError("Either 'email' or 'identifier' is required.")
        return self


class UserCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=160)
    role: RoleLiteral = "investigator"
    district: str = Field(default="Chennai", min_length=2, max_length=120)
    badge_number: str | None = Field(default=None, max_length=64)


class UserOut(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    district: str
    badge_number: str | None = None
    is_active: bool


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    user: UserOut


class AuthStatusResponse(BaseModel):
    bootstrap_required: bool
    user_count: int


# ---------------------------------------------------------------------------
# Complaint & Workflow Schemas (camelCase aliases match frontend contracts)
# ---------------------------------------------------------------------------


class ComplaintDraftRequest(BaseModel):
    model_config = ConfigDict(extra="allow")

    requestedId: str | None = Field(default=None, max_length=48)
    date: str | None = Field(default=None, max_length=48)
    district: str = Field(min_length=2, max_length=120)
    category: str = Field(min_length=2, max_length=160)
    lossNumeric: float = Field(ge=0)
    narrative: str = Field(min_length=12, max_length=8000)
    upiId: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=64)
    domain: str | None = Field(default=None, max_length=255)
    email: str | None = Field(default=None, max_length=255)
    sourceFileName: str | None = Field(default=None, max_length=255)
    simulateError: bool = False

    @model_validator(mode="before")
    @classmethod
    def check_no_victim_pii(cls, values: Any) -> Any:
        return _reject_pii_fields(values)


class ComplaintUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    district: str | None = Field(default=None, min_length=2, max_length=120)
    category: str | None = Field(default=None, min_length=2, max_length=160)
    lossNumeric: float | None = Field(default=None, ge=0)
    status: Literal["New", "Under investigation", "Awaiting evidence", "Resolved"] | None = None
    priority: Literal["High", "Medium", "Low"] | None = None
    assignedTo: str | None = Field(default=None, min_length=2, max_length=160)
    narrative: str | None = Field(default=None, min_length=12, max_length=8000)
    note: str | None = Field(default=None, min_length=2, max_length=2000)


class ExtractedIndicatorPreview(BaseModel):
    value: str
    nodeType: IndicatorNodeTypeLiteral


class ValidationResultOut(BaseModel):
    valid: bool
    checkedFields: list[str]
    warnings: list[str]
    extractedPreview: list[ExtractedIndicatorPreview]


class WebsiteFindingOut(BaseModel):
    url: str
    domain: str
    httpStatus: str
    redirectChain: str
    sslStatus: str
    suspiciousForms: int
    ipAddress: str
    nameserver: str
    registrar: str
    urgencySignals: list[str]
    reviewedAt: str
    findingOrigin: VerificationStatusLiteral


class PaymentFindingOut(BaseModel):
    id: str
    referenceType: str
    value: str
    gatewayName: str
    reportedAmount: str
    repeatedCount: int
    verificationStatus: VerificationStatusLiteral


class RiskFactorOut(BaseModel):
    label: str
    score: int
    severity: Literal["High", "Medium", "Low"]
    evidenceSource: str
    confidence: Literal["High", "Medium", "Low"]


class RiskAssessmentOut(BaseModel):
    compositeScore: int
    websiteRisk: int
    paymentRisk: int
    confidencePct: int
    category: Literal["Elevated", "Moderate", "Low"]
    factors: list[RiskFactorOut]
    computedAt: str
    origin: VerificationStatusLiteral


class ComplaintOut(BaseModel):
    uuid: str
    id: str
    date: str
    district: str
    category: str
    loss: str
    lossNumeric: float
    status: str
    priority: str
    assignedTo: str
    campaignId: str
    narrative: str
    intakeChannel: str
    completedSteps: list[str]
    verificationStatus: VerificationStatusLiteral
    verifiedBy: str | None = None
    verifiedAt: str | None = None
    officerNotes: list[str]
    websiteFinding: WebsiteFindingOut | None = None
    paymentFindings: list[PaymentFindingOut]
    riskAssessment: RiskAssessmentOut | None = None


class ComplaintCreateResponse(BaseModel):
    complaint: ComplaintOut
    extractedCount: int


class BulkImportRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    fileName: str = Field(default="bulk-import.csv", max_length=255)
    drafts: list[ComplaintDraftRequest] = Field(min_length=1, max_length=500)


class BulkImportRowResult(BaseModel):
    rowIndex: int
    status: Literal["valid", "duplicate", "invalid"]
    complaintId: str | None = None
    reasons: list[str] = Field(default_factory=list)


class BulkImportResponse(BaseModel):
    fileName: str
    totalRows: int
    importedIds: list[str]
    skippedDuplicates: int
    invalidRejected: int
    totalExtracted: int
    rows: list[BulkImportRowResult]


# ---------------------------------------------------------------------------
# Indicator, Correlation, Analysis, Evidence, Verification, Reports
# ---------------------------------------------------------------------------


class IndicatorCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    complaintId: str = Field(min_length=2, max_length=64)
    value: str = Field(min_length=2, max_length=255)
    nodeType: IndicatorNodeTypeLiteral
    platformTag: str | None = Field(default=None, max_length=48)
    note: str | None = Field(default=None, max_length=1000)


class IndicatorOut(BaseModel):
    uuid: str
    id: str
    value: str
    nodeType: str
    platformTag: str | None = None
    sourceComplaintIds: list[str]
    campaignId: str
    risk: str
    confidence: str
    status: str
    verificationStatus: VerificationStatusLiteral
    firstObserved: str
    lastObserved: str
    note: str
    evidenceIds: list[str]


class CorrelationResultOut(BaseModel):
    complaintId: str
    matchedCampaignId: str
    matchedCampaignName: str
    relatedComplaintIds: list[str]
    sharedIndicators: list[str]
    regionalTierMatched: Literal["Local", "District", "State", "Inter-State"]
    summary: str


class WebsiteAnalysisRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    url: str = Field(min_length=3, max_length=512)
    simulateError: bool = False


class EvidenceCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    complaintId: str = Field(min_length=2, max_length=64)
    indicatorId: str | None = Field(default=None, max_length=64)
    type: str = Field(min_length=2, max_length=80)
    title: str = Field(min_length=2, max_length=255)
    summary: str = Field(min_length=4, max_length=4000)


class EvidenceOut(BaseModel):
    uuid: str
    id: str
    type: str
    title: str
    complaintIds: list[str]
    indicatorIds: list[str]
    collectedAt: str
    sha256: str
    custodyStatus: str
    verificationStatus: VerificationStatusLiteral
    officer: str
    summary: str


class VerificationUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: VerificationStatusLiteral
    note: str | None = Field(default=None, max_length=2000)


class VerificationRecordOut(BaseModel):
    id: str
    complaintId: str
    targetType: str
    previousStatus: str
    newStatus: str
    officerName: str
    note: str
    verifiedAt: str


class ReportGenerateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    complaintId: str = Field(min_length=2, max_length=64)
    reportType: str = Field(default="Investigation report", min_length=2, max_length=120)


class ReportOut(BaseModel):
    uuid: str
    id: str
    complaintId: str
    reportType: str
    createdAt: str
    preparedBy: str
    verificationStatus: VerificationStatusLiteral
    content: str
    graphSummary: dict[str, Any]


class AuditLogOut(BaseModel):
    id: str
    time: str
    officer: str
    role: str
    action: str
    target: str
    complaintId: str | None = None
    result: str


# ---------------------------------------------------------------------------
# Three Synchronized Graph Responses
# ---------------------------------------------------------------------------


class FraudGraphResponse(BaseModel):
    nodes: list[dict[str, Any]]
    edges: list[dict[str, Any]]
    campaigns: list[dict[str, Any]]
    disclaimer: str


class BehaviouralSimilarityGraphResponse(BaseModel):
    campaigns: list[dict[str, Any]]
    edges: list[dict[str, Any]]
    disclaimer: str


class IntelligenceNetworkGraphResponse(BaseModel):
    nodes: list[dict[str, Any]]
    edges: list[dict[str, Any]]
    crossLevelFlows: list[dict[str, Any]]
    nationalIntegrationActive: bool = False
    disclaimer: str
