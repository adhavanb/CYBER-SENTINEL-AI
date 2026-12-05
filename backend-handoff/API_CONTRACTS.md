# CYBER SENTINEL AI — Authoritative REST API Contracts (`/api/v1`)

> **Source of Truth:** `src/lib/investigation-api.ts` (`API_ENDPOINT_CONTRACTS` and `investigationApi`) and `src/lib/investigation-model.ts`.
> **Supersedes / Consolidates:** `docs/API_CONTRACT_AUDIT.md` (retained as audit history).
> **Total Documented Endpoints:** **24** (`/api/v1/*`: 22 in `API_ENDPOINT_CONTRACTS` + 2 indicator management routes `GET /api/v1/indicators` and `PATCH /api/v1/indicators/{id}/verify`).

---

## 1. Global Protocol, Headers & Error Format

### 1.1 Base URL & Versioning
- All endpoints are mounted under `/api/v1`.
- Configured in the frontend via `VITE_API_BASE_URL` (e.g. `http://localhost:8000`). Only `http:` and `https:` URLs are accepted by `getConfiguredApiBaseUrl()`.
- Default frontend HTTP timeout: `15000 ms` (`VITE_API_TIMEOUT_MS`, clamped to `1000–120000 ms`). Health check uses `5000 ms`.

### 1.2 Standard Request Headers
```http
Content-Type: application/json
Accept: application/json
Authorization: Bearer <jwt_access_token>
```
- `Authorization` is omitted only on `GET /api/v1/health` and `POST /api/v1/auth/login`.
- The frontend stores `<jwt_access_token>` strictly in JS/React memory (`setApiAccessToken`) — never in `localStorage` or `sessionStorage`.

### 1.3 Standard FastAPI Error Response Schema
Every `4xx` / `5xx` error MUST return `Content-Type: application/json` with:
```json
{
  "detail": "Human-readable error explanation displayed in ApiStateBanner",
  "code": "OPTIONAL_MACHINE_CODE",
  "request_id": "req_01j..."
}
```
| HTTP Status | Frontend `errorKind` | Frontend `ApiUiState` | `retryable` | Frontend Behavior |
| --- | --- | --- | --- | --- |
| `400`, `422` | `validation` | `error` | `false` | Displays validation detail; user edits input |
| `401`, `403` | `unauthorized` | `unauthorized` | `false` | On `401`, clears in-memory token and activates Officer Login gate |
| `404` | `not_found` | `error` | `false` | Displays missing resource error |
| `408`, `504`, `AbortError` | `timeout` | `timeout` | `true` | Shows Timeout banner with Retry button (no mock fallback) |
| `500`, `502`, `503`, network error | `server_unavailable` | `server_unavailable` | `true` | Shows Server Unavailable banner with Retry button (no mock fallback) |

### 1.4 Standard List & Pagination Format
Collection endpoints (`GET /api/v1/complaints`, `indicators`, `evidence`, `reports`, `audit-logs`) accept optional pagination query parameters:
- `limit` (integer, default `50`, min `1`, max `200`)
- `offset` (integer, default `0`, min `0`)

Standard list response envelope:
```json
{
  "items": [ ... ],
  "total": 10,
  "limit": 50,
  "offset": 0
}
```

### 1.5 JSON Field Casing Convention (Critical Compatibility Note)
- **Request bodies** sent by `src/lib/investigation-api.ts` use `snake_case` for explicit backend payloads (`complaint_id`, `indicator_id`, `verification_status`, `report_type`) and `camelCase` for `NewComplaintDraft` (`lossNumeric`, `upiId`, `sourceFileName`). FastAPI Pydantic models MUST enable `populate_by_name = True` with explicit `AliasChoices` where both casings may appear.
- **Response bodies** consumed directly by the TypeScript frontend use `camelCase` properties matching `src/lib/investigation-model.ts` (except `POST /api/v1/auth/login` which returns `access_token`, `token_type`, and `officer`, and `GET /api/v1/health` which returns `auth_required` or `authRequired`). Use Pydantic `alias_generator=to_camel` (with `by_alias=True`) for domain entities, and explicit fields on auth/health responses as documented below.

---

## 2. Health & Authentication Endpoints (4)

### 2.1 `GET /api/v1/health`
- **Auth Required:** No
- **Purpose:** Used by `BackendConnectionIndicator` (`investigationApi.checkBackendHealth`) to verify server and PostgreSQL readiness.
- **Response `200 OK`:**
```json
{
  "status": "ok",
  "service": "cyber-sentinel-fastapi",
  "version": "1.0.0",
  "database": "connected",
  "authRequired": true
}
```
- **Error:** `503 Service Unavailable` if PostgreSQL health probe (`SELECT 1`) fails.

### 2.2 `POST /api/v1/auth/login`
- **Auth Required:** No
- **Frontend Function:** `investigationApi.loginOfficer`
- **Request Body:**
```json
{
  "identifier": "karthik.r@tnpolice-demo.invalid",
  "password": "<officer-password>"
}
```
- **Validation:** `identifier` (non-empty string, matches officer email or badge number case-insensitively), `password` (min length 6). Rate-limited per IP and identifier.
- **Response `200 OK`:**
```json
{
  "access_token": "<signed-jwt>",
  "token_type": "bearer",
  "officer": {
    "id": "off-karthik-r",
    "name": "SI. Karthik R",
    "badgeNumber": "TN-CCW-1042",
    "designation": "Sub-Inspector of Police",
    "role": "Investigating Officer",
    "unit": "Erode Cyber Crime PS",
    "district": "Erode",
    "email": "karthik.r@tnpolice-demo.invalid",
    "sourceMode": "FASTAPI_BACKEND"
  }
}
```
- **Errors:** `401 Unauthorized` (generic invalid credentials message), `429 Too Many Requests` (rate limit exceeded).

### 2.3 `GET /api/v1/auth/me`
- **Auth Required:** Yes (Bearer JWT)
- **Frontend Function:** `investigationApi.fetchCurrentOfficer`
- **Response `200 OK`:**
```json
{
  "officer": {
    "id": "off-karthik-r",
    "name": "SI. Karthik R",
    "badgeNumber": "TN-CCW-1042",
    "designation": "Sub-Inspector of Police",
    "role": "Investigating Officer",
    "unit": "Erode Cyber Crime PS",
    "district": "Erode",
    "email": "karthik.r@tnpolice-demo.invalid",
    "sourceMode": "FASTAPI_BACKEND"
  }
}
```
- **Errors:** `401 Unauthorized` if token is missing, expired, malformed, or revoked.

### 2.4 `POST /api/v1/auth/logout`
- **Auth Required:** Yes (Bearer JWT)
- **Frontend Function:** `investigationApi.logoutOfficer`
- **Request Body:** Empty (`{}`)
- **Response `200 OK`:** `{ "ok": true }`
- **Side Effect:** Revokes current JWT `jti` until expiry and appends a `logout` audit log entry.

---

## 3. Complaint Intake, Validation & Verification Endpoints (5)

### 3.1 `GET /api/v1/complaints`
- **Auth Required:** Yes
- **Query Params:** `district?` (string), `status?` (`New | Under investigation | Awaiting evidence | Resolved`), `verification_status?` (`VerificationStatus`), `q?` (search text), `limit?`, `offset?`.
- **Response `200 OK`:**
```json
{
  "items": [
    {
      "id": "DEMO-CC-0481",
      "date": "12 Apr 2026",
      "district": "Erode",
      "category": "Investment scam",
      "loss": "₹4,80,000",
      "lossNumeric": 480000,
      "status": "Under investigation",
      "priority": "High",
      "assignedTo": "SI. Karthik R",
      "campaignId": "CL-103",
      "narrative": "Fictional complainant in Erode...",
      "intakeChannel": "Demo Intake Portal (Synthetic)",
      "completedSteps": ["upload", "validation", "extraction", "correlation", "website", "payment", "risk", "fraud-network", "behavioural-similarity", "intelligence-network", "evidence"],
      "verificationStatus": "Simulated — Unverified",
      "verifiedBy": null,
      "verifiedAt": null,
      "officerNotes": [],
      "websiteFinding": { "...": "WebsiteFinding | null" },
      "paymentFindings": [],
      "riskAssessment": { "...": "RiskAssessment | null" }
    }
  ],
  "total": 10,
  "limit": 50,
  "offset": 0
}
```

### 3.2 `POST /api/v1/complaints/validate`
- **Auth Required:** Yes
- **Frontend Function:** `investigationApi.validateComplaintDraft`
- **Request Body (`NewComplaintDraft`):**
```json
{
  "district": "Erode",
  "category": "Investment scam",
  "lossNumeric": 185000,
  "narrative": "Complainant received WhatsApp invite from +91 90000 00142...",
  "upiId": "demo.sender@upi.invalid",
  "phone": "+91 90000 00142",
  "domain": "portal-review.example.net",
  "email": "",
  "sourceFileName": "batch.csv"
}
```
- **Validation Rules:**
  - `district`: required, non-empty, max 80 chars.
  - `category`: required, non-empty, max 120 chars.
  - `lossNumeric`: non-negative integer (`>= 0`, `<= 10000000000`).
  - `narrative`: required, min 12 chars, max 10000 chars. Must run PII redaction check.
  - `sourceFileName`: optional; if provided, extension must match `\.(csv|xlsx|xls|json)$`.
- **Response `200 OK` (`ValidationResult`):**
```json
{
  "valid": true,
  "checkedFields": [
    "Unique Complaint ID reserved",
    "District & category normalized",
    "Privacy-safe victim redaction checked",
    "Digital indicator pattern scan complete"
  ],
  "warnings": [],
  "extractedPreview": [
    { "value": "demo.sender@upi.invalid", "nodeType": "UPI ID" },
    { "value": "+91 90000 00142", "nodeType": "Phone" }
  ]
}
```
- **Errors:** `422 Unprocessable Entity` with descriptive `detail`.

### 3.3 `POST /api/v1/complaints`
- **Auth Required:** Yes
- **Request Body:** `NewComplaintDraft` (same fields as `validate`, plus optional `requestedId` and `date`).
- **Behavior:** Generates unique `complaint_id`, runs deterministic + Ollama `qwen2.5:3b` indicator extraction, links `complaint_indicators`, updates graph tables, writes `audit_logs`, and returns `201 Created` with full `CentralComplaintRecord`.
- **Errors:** `409 Conflict` if duplicate fingerprint or `requestedId` already exists; `422` on schema validation failure.

### 3.4 `POST /api/v1/complaints/bulk-import`
- **Auth Required:** Yes
- **Request Body:**
```json
{
  "sourceFileName": "tn-cyber-intake.csv",
  "rows": [
    {
      "requestedId": "DEMO-CC-0495",
      "district": "Chennai",
      "category": "Investment scam",
      "lossNumeric": 145000,
      "narrative": "...",
      "upiId": "demo.sender@upi.invalid",
      "phone": "+91 90000 00142",
      "domain": "portal-review.example.net"
    }
  ]
}
```
- **Validation:** Max 500 rows per request; server-side deduplication by `requestedId` and content fingerprint (`district + category + lossNumeric + normalized narrative`).
- **Response `201 Created`:**
```json
{
  "imported": [ /* CentralComplaintRecord[] */ ],
  "duplicates": 1,
  "rejected": 1,
  "errors": [ { "rowIndex": 3, "detail": "Narrative shorter than 12 characters" } ]
}
```

### 3.5 `PATCH /api/v1/complaints/{id}/verification`
- **Auth Required:** Yes
- **Request Body:**
```json
{
  "verification_status": "Officer Verified (Demo)",
  "note": "Verified against bank UTR extract."
}
```
- **Validation:** `verification_status` must be one of the 5 exact enum values:
  - `"Simulated — Unverified"`
  - `"Pending Officer Review"`
  - `"Officer Verified (Demo)"`
  - `"Needs Review"`
  - `"Rejected"`
- **Response `200 OK`:** Updated `CentralComplaintRecord` (with `verifiedBy` derived strictly from authenticated JWT officer, never client-supplied, and `verifiedAt` set server-side).

---

## 4. Indicators & Analytical Workflow Endpoints (6)

### 4.1 `GET /api/v1/indicators`
- **Auth Required:** Yes
- **Query Params:** `complaint_id?`, `node_type?`, `verification_status?`, `q?`, `limit?`, `offset?`.
- **Response `200 OK`:** `{ "items": CentralIndicatorRecord[], "total": number, "limit": number, "offset": number }`.

### 4.2 `PATCH /api/v1/indicators/{id}/verify`
- **Auth Required:** Yes
- **Request Body:** `{ "verification_status": "<VerificationStatus>" }`
- **Response `200 OK`:** Updated `CentralIndicatorRecord` (propagates status to `fraud_nodes` and `cross_level_indicator_flows`).

### 4.3 `POST /api/v1/complaints/{id}/correlate`
- **Auth Required:** Yes
- **Frontend Function:** `investigationApi.runIntelligenceCorrelation`
- **Request Body:** `{ "complaint_id": "DEMO-CC-0481" }`
- **Response `200 OK` (`CorrelationResult`):**
```json
{
  "complaintId": "DEMO-CC-0481",
  "matchedCampaignId": "CL-103",
  "matchedCampaignName": "Investment Scam Syndicate",
  "relatedComplaintIds": ["DEMO-CC-0482", "DEMO-CC-0483", "DEMO-CC-0484", "DEMO-CC-0485"],
  "sharedIndicators": ["demo.sender@upi.invalid", "+91 90000 00142"],
  "regionalTierMatched": "Inter-State",
  "summary": "Correlated DEMO-CC-0481 to 4 related complaint(s) via 2 shared indicator(s) in CL-103. Officer verification required."
}
```

### 4.4 `POST /api/v1/complaints/{id}/website-analysis`
- **Auth Required:** Yes
- **Frontend Function:** `investigationApi.runWebsiteInvestigation`
- **Request Body:** `{ "url": "https://portal-review.example.net/vip-desk" }`
- **Validation:** Valid `http://` or `https://` URL; MUST pass SSRF, private-IP, loopback, metadata IP, and DNS rebinding checks (`SANDBOX_SECURITY_SPEC.md`).
- **Response `200 OK` (`WebsiteFinding`):**
```json
{
  "url": "https://portal-review.example.net/vip-desk",
  "domain": "portal-review.example.net",
  "httpStatus": "200 OK",
  "redirectChain": "1 hop → signin-check.example.invalid",
  "sslStatus": "Valid TLS 1.3 · Issuer: Let's Encrypt",
  "suspiciousForms": 2,
  "ipAddress": "192.0.2.41",
  "nameserver": "ns1.demo-host.invalid",
  "registrar": "Sample Registrar Ltd.",
  "urgencySignals": [
    "Time-limited deposit claim detected",
    "Credential / UPI collection prompt present"
  ],
  "reviewedAt": "04 Dec 2026, 08:30 PM",
  "findingOrigin": "Simulated — Unverified"
}
```
- **Errors:** `400`/`422` if URL targets private/loopback/link-local IP; `504` if sandbox times out; `503` if sandbox container is unreachable.

### 4.5 `POST /api/v1/complaints/{id}/payment-analysis`
- **Auth Required:** Yes
- **Frontend Function:** `investigationApi.runPaymentAnalysis`
- **Request Body:** `{ "complaint_id": "DEMO-CC-0481" }`
- **Response `200 OK`:**
```json
{
  "items": [
    {
      "id": "PAY-DEMO-CC-0481-1",
      "referenceType": "UPI ID",
      "value": "demo.sender@upi.invalid",
      "gatewayName": "Unverified UPI Handle",
      "reportedAmount": "₹4,80,000",
      "repeatedCount": 5,
      "verificationStatus": "Officer Verified (Demo)"
    }
  ]
}
```

### 4.6 `POST /api/v1/complaints/{id}/risk-score`
- **Auth Required:** Yes
- **Frontend Function:** `investigationApi.computeRiskScore`
- **Request Body:** `{ "complaint_id": "DEMO-CC-0481" }`
- **Response `200 OK` (`RiskAssessment`):**
```json
{
  "compositeScore": 84,
  "websiteRisk": 76,
  "paymentRisk": 88,
  "confidencePct": 76,
  "category": "Elevated",
  "factors": [
    {
      "label": "Cross-complaint indicator reuse (max 5 cases)",
      "score": 88,
      "severity": "High",
      "evidenceSource": "EVD-DEMO-140 · Payment receipt extract",
      "confidence": "High"
    }
  ],
  "computedAt": "04 Dec 2026, 08:31 PM",
  "origin": "Simulated — Unverified"
}
```

---

## 5. Three Synchronized Graph Endpoints (3)

### 5.1 `GET /api/v1/graphs/fraud-network`
- **Auth Required:** Yes
- **Query Params:** `complaint_id?`, `campaign_id?`, `node_type?`, `confidence?` (`High | Medium | Low`).
- **Response `200 OK`:** `{ "nodes": FraudGraphNodeRecord[], "edges": FraudGraphEdgeRecord[], "campaigns": FraudGraphCampaign[] }`.

### 5.2 `GET /api/v1/graphs/behavioural-similarity`
- **Auth Required:** Yes
- **Query Params:** `campaign_id?`, `min_score?` (integer `0–100`).
- **Response `200 OK`:** `{ "campaigns": BehaviouralCampaignNode[], "edges": BehaviouralSimilarityEdge[] }`.

### 5.3 `GET /api/v1/graphs/intelligence-network`
- **Auth Required:** Yes
- **Query Params:** `tier?` (`Local | District | State | Inter-State | National`).
- **Response `200 OK`:** `{ "nodes": IntelligenceNodeRecord[], "edges": IntelligenceEdgeRecord[], "flows": CrossLevelIndicatorFlow[] }`.
- **Invariant:** L5 National node MUST always be returned with `"disabled": true`, `"connectionStatus": "Future Planned"`.

---

## 6. Evidence, Reports & Audit Endpoints (6)

### 6.1 `GET /api/v1/evidence`
- **Auth Required:** Yes
- **Query Params:** `complaint_id?`, `indicator_id?`, `verification_status?`, `q?`, `limit?`, `offset?`.
- **Response `200 OK`:** `{ "items": CentralEvidenceRecord[], "total": number, "limit": number, "offset": number }`.

### 6.2 `POST /api/v1/evidence`
- **Auth Required:** Yes
- **Frontend Function:** `investigationApi.registerEvidence`
- **Request Body:**
```json
{
  "complaint_id": "DEMO-CC-0481",
  "indicator_id": "ind-upi-01",
  "type": "Payment receipt extract",
  "title": "UPI Statement Extract",
  "summary": "Bank-issued UTR statement for DEMO-CC-0481."
}
```
*(Optional multipart upload variant `POST /api/v1/evidence/upload` may also be added for binary file attachments; both MUST compute server-side SHA-256 over canonical payload/file bytes.)*
- **Response `201 Created` (`CentralEvidenceRecord`):**
```json
{
  "id": "EVD-2026-000141",
  "type": "Payment receipt extract",
  "title": "UPI Statement Extract",
  "complaintIds": ["DEMO-CC-0481"],
  "indicatorIds": ["ind-upi-01"],
  "collectedAt": "04 Dec 2026, 08:35 PM",
  "sha256": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "custodyStatus": "Awaiting review",
  "verificationStatus": "Pending Officer Review",
  "officer": "SI. Karthik R",
  "summary": "Bank-issued UTR statement for DEMO-CC-0481.",
  "recordOrigin": "SERVER_GENERATED",
  "hashOrigin": "SERVER_GENERATED"
}
```

### 6.3 `PATCH /api/v1/evidence/{id}/verification`
- **Auth Required:** Yes
- **Frontend Function:** `investigationApi.updateEvidenceVerification`
- **Request Body:** `{ "verification_status": "Officer Verified (Demo)" }`
- **Response `200 OK`:**
```json
{
  "id": "EVD-2026-000141",
  "verificationStatus": "Officer Verified (Demo)",
  "custodyStatus": "Integrity verified"
}
```
*(Note: `investigationApi.updateEvidenceVerification` also accepts the full `CentralEvidenceRecord` superset; returning `id`, `verificationStatus`, and `custodyStatus` satisfies both frontend context and REST semantics.)*

### 6.4 `GET /api/v1/reports`
- **Auth Required:** Yes
- **Query Params:** `complaint_id?`, `report_type?`, `limit?`, `offset?`.
- **Response `200 OK`:** `{ "items": GeneratedReportRecord[], "total": number, "limit": number, "offset": number }`.

### 6.5 `POST /api/v1/reports/generate`
- **Auth Required:** Yes
- **Frontend Function:** `investigationApi.generateInvestigationReport`
- **Request Body:**
```json
{
  "complaint_id": "DEMO-CC-0481",
  "report_type": "Section 94 BNSS Notice"
}
```
- **Allowed `report_type` values:**
  1. `"Investigation report"`
  2. `"Website analysis report"`
  3. `"Payment analysis report"`
  4. `"Evidence custody summary"`
  5. `"Draft preservation notice"`
  6. `"Section 94 BNSS Notice"`
- **Response `201 Created` (`GeneratedReportRecord`):**
```json
{
  "id": "RPT-2026-0481-001",
  "complaintId": "DEMO-CC-0481",
  "reportType": "Section 94 BNSS Notice",
  "createdAt": "04 Dec 2026, 08:40 PM",
  "preparedBy": "SI. Karthik R",
  "verificationStatus": "Simulated — Unverified",
  "content": "SECTION 94 BNSS NOTICE — DRAFT...",
  "recordOrigin": "SERVER_GENERATED",
  "generationStatus": "Generated"
}
```

### 6.6 `GET /api/v1/audit-logs`
- **Auth Required:** Yes
- **Query Params:** `complaint_id?`, `officer_id?`, `result?`, `limit?`, `offset?`.
- **Response `200 OK`:** `{ "items": CentralAuditRecord[], "total": number, "limit": number, "offset": number }`.
