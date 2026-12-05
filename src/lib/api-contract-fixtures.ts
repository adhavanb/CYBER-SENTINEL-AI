/**
 * CYBER SENTINEL AI — Deterministic API Integration Test Fixtures (TEST-ONLY)
 *
 * Strictly for automated Vitest contract verification.
 * NEVER import into runtime UI components or present as live backend responses.
 */

export const TEST_FASTAPI_ORIGIN = "http://127.0.0.1:8000";

export const apiContractFixtures = {
  validHealth: {
    status: "ok" as const,
    service: "cyber-sentinel-fastapi",
    version: "1.0.0",
    database: "connected",
    authRequired: true,
  },

  validLogin: {
    access_token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.fixture.signature",
    token_type: "bearer",
    officer: {
      id: "off-karthik-r",
      name: "SI. Karthik R",
      badgeNumber: "TN-CCW-1042",
      designation: "Sub-Inspector of Police",
      role: "Investigating Officer" as const,
      unit: "Erode Cyber Crime PS",
      district: "Erode",
      email: "karthik.r@tnpolice-demo.invalid",
      sourceMode: "FASTAPI_BACKEND" as const,
    },
  },

  validComplaint: {
    id: "CC-2026-0901",
    date: "20 Apr 2026",
    district: "Chennai",
    category: "Investment scam",
    loss: "₹2,10,000",
    lossNumeric: 210000,
    status: "New" as const,
    priority: "High" as const,
    assignedTo: "SI. Karthik R",
    campaignId: "CL-103",
    narrative:
      "Telegram la @vip_desk_fixture message panni quickpay.fixture@okaxis ku ₹2,10,000 send panna sonnanga.",
    intakeChannel: "FastAPI Intake",
    completedSteps: ["upload", "validation"] as const,
    verificationStatus: "Pending Officer Review" as const,
    officerNotes: [],
    websiteFinding: null,
    paymentFindings: [],
    riskAssessment: null,
    recordOrigin: "SERVER_GENERATED" as const,
  },

  validWebsiteSafetyBlocked: {
    investigationId: "WEB-2026-0091",
    url: "http://169.254.169.254/latest/meta-data/",
    finalUrl: "http://169.254.169.254/latest/meta-data/",
    domain: "169.254.169.254",
    httpStatus: "403 · Blocked by SSRF Policy",
    redirectChain: "Blocked before egress",
    sslStatus: "Not inspected (blocked)",
    suspiciousForms: 0,
    ipAddress: "Blocked (link-local/metadata)",
    nameserver: "N/A",
    registrar: "N/A",
    urgencySignals: [],
    inspectionStatus: "safety_blocked" as const,
    safetyBlockReason:
      "Target IP 169.254.169.254 belongs to link-local/cloud metadata range 169.254.0.0/16.",
    reviewedAt: "20 Apr 2026, 10:15 AM",
    findingOrigin: "Pending Officer Review" as const,
    recordOrigin: "SERVER_GENERATED" as const,
  },

  validEvidence: {
    id: "EVD-2026-000501",
    type: "Web capture",
    title: "Sandbox PNG Capture (Fixture)",
    complaintIds: ["CC-2026-0901"],
    indicatorIds: ["IND-2026-0011"],
    collectedAt: "20 Apr 2026, 10:20 AM",
    sha256: "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
    storageReference: "evidence/2026/04/evd-2026-000501.png",
    custodyStatus: "Awaiting review" as const,
    verificationStatus: "Pending Officer Review" as const,
    officer: "SI. Karthik R",
    summary: "Server-hashed test fixture artifact.",
    recordOrigin: "SERVER_GENERATED" as const,
    hashOrigin: "SERVER_GENERATED" as const,
  },

  validReportBnss: {
    id: "RPT-2026-0042",
    complaintId: "CC-2026-0901",
    reportType: "Section 94 BNSS Notice",
    createdAt: "20 Apr 2026, 10:25 AM",
    preparedBy: "SI. Karthik R",
    verificationStatus: "Pending Officer Review" as const,
    content:
      "DRAFT — REQUIRES AUTHORIZED HUMAN & LEGAL REVIEW\nSECTION 94 BNSS NOTICE\nComplaint Reference: CC-2026-0901",
    evidenceReferences: ["EVD-2026-000501"],
    riskScoreSnapshot: 78,
    legalReviewStatus: "Draft — Requires Authorized Human & Legal Review" as const,
    contentSha256: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    recordOrigin: "SERVER_GENERATED" as const,
    generationStatus: "Generated" as const,
  },

  emptyCollection: {
    items: [],
    total: 0,
    limit: 50,
    offset: 0,
  },

  missingFieldsLogin: {
    token_type: "bearer",
    // access_token and officer intentionally omitted
  },

  missingFieldsComplaint: {
    district: "Chennai",
    // id intentionally omitted
  },

  invalidJsonText: "<html><body>502 Bad Gateway</body></html>",

  invalidNonObjectJson: '"unexpected-string-payload"',

  error401: { detail: "JWT token expired or revoked.", code: "TOKEN_EXPIRED" },
  error403: { detail: "Officer role lacks permission for this action.", code: "FORBIDDEN" },
  error404: { detail: "Complaint CC-9999 not found.", code: "NOT_FOUND" },
  error422: {
    detail: "Validation failed: narrative must contain at least 12 characters.",
    code: "VALIDATION_ERROR",
  },
  error429: {
    detail: "Too many login attempts. Retry after 60 seconds.",
    code: "RATE_LIMITED",
  },
  error500: {
    detail: "Internal server error while querying PostgreSQL.",
    code: "INTERNAL_ERROR",
  },
} as const;
