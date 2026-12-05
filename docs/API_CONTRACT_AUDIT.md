# Cyber Sentinel AI — Frontend API Contract Audit

> **Status**: Frontend Backend-Readiness Specification (No live FastAPI server connected yet; `SYNTHETIC_DEMO` remains active when `VITE_API_BASE_URL` is unset.)

## 1. Runtime Modes & Base Configuration

| Environment Variable | Empty / Unset | Configured (e.g. `http://localhost:8000`) |
| --- | --- | --- |
| `VITE_API_BASE_URL` | `SYNTHETIC_DEMO` (deterministic local simulation) | `FASTAPI_BACKEND` (real HTTP requests, no silent mock fallback) |
| `VITE_API_TIMEOUT_MS` | `15000` ms default | Custom `AbortController` request timeout |

- **Authorization header**: `Authorization: Bearer <access_token>` (held strictly in JS/React memory; never stored in `localStorage` or `sessionStorage`).
- **Standard JSON error format expected from FastAPI**:
  ```json
  {
    "detail": "Human-readable error explanation",
    "code": "OPTIONAL_MACHINE_CODE",
    "request_id": "req_optional_trace_id"
  }
  ```
- **Frontend UI error mapping (never silently replaced by mock data in `FASTAPI_BACKEND` mode)**:
  - `AbortError` / `408` / `504` → `timeout` (`Timeout`, retryable)
  - `401` / `403` → `unauthorized` (`Unauthorized` / `Authentication Required`, prompts sign-in)
  - `500` / `502` / `503` / network `TypeError` → `server_unavailable` (`Server Unavailable`, retryable)
  - `400` / `422` → `validation` (`Error`, non-retryable until input fixed)
  - `404` → `not_found` (`Error`, resource not found)

## 2. Documented API Endpoints (`/api/v1`)

| Domain | Method | Endpoint | Request Payload | Expected Response (`200`/`201`) |
| --- | --- | --- | --- | --- |
| **Health** | `GET` | `/api/v1/health` | — | `{ status: "ok", service, version?, database?, auth_required? }` |
| **Auth** | `POST` | `/api/v1/auth/login` | `{ identifier: string, password: string }` | `{ access_token: string, token_type: "bearer", officer: OfficerProfile }` |
| **Auth** | `GET` | `/api/v1/auth/me` | Bearer token | `{ officer: OfficerProfile }` |
| **Auth** | `POST` | `/api/v1/auth/logout` | Bearer token | `{ ok: true }` |
| **Complaints** | `GET` | `/api/v1/complaints` | Query: `district?`, `status?`, `q?` | `{ items: CentralComplaintRecord[], total: number }` |
| **Complaints** | `POST` | `/api/v1/complaints/validate` | `NewComplaintDraft` | `ValidationResult` |
| **Complaints** | `POST` | `/api/v1/complaints` | `NewComplaintDraft` | `CentralComplaintRecord` |
| **Complaints** | `POST` | `/api/v1/complaints/bulk-import` | `{ rows: NewComplaintDraft[], sourceFileName: string }` | `{ imported: CentralComplaintRecord[], duplicates: number, rejected: number }` |
| **Complaints** | `PATCH` | `/api/v1/complaints/{id}/verification` | `{ verification_status: VerificationStatus, note?: string }` | `CentralComplaintRecord` |
| **Indicators** | `GET` | `/api/v1/indicators` | Query: `complaint_id?`, `node_type?` | `{ items: CentralIndicatorRecord[] }` |
| **Indicators** | `PATCH` | `/api/v1/indicators/{id}/verify` | `{ verification_status: VerificationStatus }` | `CentralIndicatorRecord` |
| **Correlation** | `POST` | `/api/v1/complaints/{id}/correlate` | `{ complaint_id: string }` | `CorrelationResult` |
| **Website** | `POST` | `/api/v1/complaints/{id}/website-analysis` | `{ url: string }` | `WebsiteFinding` |
| **Payment** | `POST` | `/api/v1/complaints/{id}/payment-analysis` | `{ complaint_id: string }` | `{ items: PaymentFinding[] }` |
| **Risk** | `POST` | `/api/v1/complaints/{id}/risk-score` | `{ complaint_id: string }` | `RiskAssessment` |
| **Graphs** | `GET` | `/api/v1/graphs/fraud-network` | Query: `complaint_id?`, `campaign_id?` | `{ nodes: FraudGraphNodeRecord[], edges: FraudGraphEdgeRecord[] }` |
| **Graphs** | `GET` | `/api/v1/graphs/behavioural-similarity` | Query: `campaign_id?` | `{ campaigns: BehaviouralCampaignNode[], edges: BehaviouralSimilarityEdge[] }` |
| **Graphs** | `GET` | `/api/v1/graphs/intelligence-network` | Query: `tier?` | `{ nodes: IntelligenceNodeRecord[], edges: IntelligenceEdgeRecord[], flows: CrossLevelIndicatorFlow[] }` |
| **Evidence** | `GET` | `/api/v1/evidence` | Query: `complaint_id?` | `{ items: CentralEvidenceRecord[] }` |
| **Evidence** | `POST` | `/api/v1/evidence` | `{ complaint_id, indicator_id?, type, title, summary }` | `CentralEvidenceRecord` (with server-computed `id` & `sha256`) |
| **Evidence** | `PATCH` | `/api/v1/evidence/{id}/verification` | `{ verification_status: VerificationStatus }` | `CentralEvidenceRecord` |
| **Reports** | `GET` | `/api/v1/reports` | Query: `complaint_id?` | `{ items: GeneratedReportRecord[] }` |
| **Reports** | `POST` | `/api/v1/reports/generate` | `{ complaint_id: string, report_type: string }` | `GeneratedReportRecord` (with server-generated `id` & `generationStatus`) |
| **Audit** | `GET` | `/api/v1/audit-logs` | Query: `complaint_id?`, `limit?` | `{ items: CentralAuditRecord[] }` |

## 3. Audit Findings Resolved in Frontend

1. **Missing timeout, auth headers, and structured error taxonomy**: `requestFastApiEndpoint` previously lacked `AbortController` timeouts, Bearer token injection, `401` handling, and structured `errorKind`/`httpStatus`/`retryable` fields. Now standardized across all API methods.
2. **Missing backend endpoints for Auth, Health, Evidence Registration, and Verification**: Previously `investigation-api.ts` only exposed 6 workflow functions and generated evidence hashes synchronously inside React context. Added `checkBackendHealth`, `loginOfficer`, `fetchCurrentOfficer`, `logoutOfficer`, `registerEvidence`, and `updateEvidenceVerification` to `investigationApi`.
3. **No silent mock fallback on backend failure**: Every workflow method in `investigationApi` now branches explicitly on `SYNTHETIC_DEMO` vs `FASTAPI_BACKEND` and surfaces real backend error states (`Timeout`, `Unauthorized`, `Server Unavailable`, `Error`) without replacing failures with mock results.
4. **Missing provenance metadata for Evidence & Reports**: Added `recordOrigin` (`SYNTHETIC_DEMO | SERVER_GENERATED`), `hashOrigin` (`SYNTHETIC_DEMO | SERVER_GENERATED`), and `generationStatus` (`Generated | Draft | Queued | Failed`) to distinguish demo placeholders from server-computed SHA-256 hashes and report IDs.
