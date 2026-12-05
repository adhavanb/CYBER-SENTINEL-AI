# CYBER SENTINEL AI — Backend & Frontend Integration Test Plan

This test plan defines the automated `pytest` verification suites and live React-to-FastAPI integration checks required before declaring backend integration complete in Google Antigravity IDE.

---

## 1. Backend Automated Test Suites (`pytest`)

### 1.1 Health & Infrastructure Tests
- `GET /api/v1/health` returns `200 OK` with `{ status: "ok", database: "connected" }` when PostgreSQL is reachable.
- Returns `503 Service Unavailable` when DB connection fails (without leaking DSN credentials or stack traces).

### 1.2 Authentication, JWT & Rate-Limiting Tests
- Protected endpoints (`/api/v1/complaints`, `/api/v1/evidence`, `/api/v1/reports/generate`, etc.) return `401 Unauthorized` when:
  - `Authorization` header is missing
  - Token is malformed or signed with wrong secret
  - Token has `alg: "none"` or expired `exp`
  - Token `jti` was revoked via `POST /api/v1/auth/logout`
- `POST /api/v1/auth/login` accepts either `email` or `badge_number` (case-insensitive) for all 4 seeded officers (`off-karthik-r`, `off-divya-s`, `off-arjun-m`, `off-priya-n`).
- Wrong password and unknown identifier both return `401` with identical generic message (`"Invalid officer credentials."`).
- Exceeding `RATE_LIMIT_LOGIN_PER_MIN` returns `429 Too Many Requests` with `Retry-After` header and logs `auth.login.rate_limited`.
- `5` consecutive failed logins lock the account for 15 minutes.
- Officer verification (`PATCH /api/v1/complaints/{id}/verification`) attributes verification strictly to JWT `sub`, ignoring any spoofed `officerName` in request JSON.

### 1.3 API Contract & Schema Parity Tests (All 24 Endpoints)
- Validate every endpoint in `backend-handoff/API_CONTRACTS.md` returns exact camelCase keys expected by `src/lib/investigation-api.ts`.
- Verify pagination envelope (`items`, `total`, `page`, `pageSize`) on `GET /api/v1/complaints`, `GET /api/v1/indicators`, `GET /api/v1/evidence`, and `GET /api/v1/reports`.
- Verify unknown fields or invalid enum values return `422 Unprocessable Entity` in the standard error envelope.

### 1.4 Multilingual AI Extraction Tests (`AI_EXTRACTION_SPEC.md`)
- **English narrative**: extracts URL, UPI ID, phone, social handle with grounded spans.
- **Tamil Unicode narrative**: extracts UPI ID (`quickpay99@ybl`), URL, and phone embedded in Tamil text.
- **Tanglish narrative**: extracts indicators with Tanglish case suffixes stripped (e.g., `merchant.desk@okicici ku` -> `merchant.desk@okicici`).
- **Anti-hallucination test**: mock Ollama returning a fabricated indicator not present in the narrative -> verify Stage 3 grounding gate discards it and logs `extraction.dropped_ungrounded`.
- **Ollama offline fallback test**: simulate Ollama timeout -> verify endpoint still returns `200 OK` using deterministic regex extraction without crashing or fabricating data.

### 1.5 Sandbox & SSRF Security Tests (`SANDBOX_SECURITY_SPEC.md`)
- Verify `POST /api/v1/complaints/{id}/website-analysis` rejects with `403 SSRF_BLOCKED` or `422 INVALID_URL` (or returns `inspectionStatus: "safety_blocked"`):
  - `http://127.0.0.1:8000/api/v1/health`
  - `http://localhost:5432`
  - `http://169.254.169.254/latest/meta-data/`
  - `http://10.0.0.1/admin`, `http://172.16.0.1/`, `http://192.168.1.1/`
  - `http://[::1]/`, `http://[::ffff:127.0.0.1]/`
  - `http://0x7f000001/`, `file:///etc/passwd`, `gopher://127.0.0.1:6379/`
- Verify redirect chain pointing from a public URL to `http://169.254.169.254/` is blocked at the redirect hop.
- Verify >5 redirect hops returns `422 TOO_MANY_REDIRECTS`.
- Verify >15s hang returns `504 SANDBOX_TIMEOUT`.
- Verify blocked SSRF attempt creates an `audit_logs` entry (`website.ssrf_blocked`).

### 1.6 Risk Scoring, Evidence SHA-256 & Audit Immutability Tests
- Risk score composite always stays within `[0, 95]`; category thresholds match `Elevated >= 70`, `Moderate >= 45`, `Low < 45`; every factor includes `evidenceSource`.
- `POST /api/v1/evidence` generates server `EVD-YYYY-NNNNNN`, valid 64-hex `sha256`, `recordOrigin == "SERVER_GENERATED"`, and `hashOrigin == "SERVER_GENERATED"`.
- Same binary upload produces identical SHA-256; single-byte modification changes SHA-256.
- Attempting `UPDATE` or `DELETE` on `audit_logs` using the application DB role fails with PostgreSQL permission/trigger error.
- SQL injection payloads (`' OR '1'='1`, `DEMO-CC-0481; DROP TABLE complaints;--`) in search/filter/path params are safely parameterized and never execute SQL.

### 1.7 Report & Statutory Draft Notice Tests
- Generate all supported report templates (`Investigation report`, `Website analysis report`, `Payment analysis report`, `Evidence custody summary`, `Draft preservation notice`, `Section 94 BNSS Notice`, and `Section 79(3)(b) IT Act Notice`).
- Assert both `Section 94 BNSS Notice` and `Section 79(3)(b) IT Act Notice` include:
  - Server Report ID (`RPT-...`) and valid `contentSha256`
  - Explicit statutory citation and `legalReviewStatus` (`"Draft — Requires Authorized Human & Legal Review"`)
  - Complaint Reference ID, Recipient Intermediary block, Primary Verified URL/Handle, Officer Name & Designation, and Non-Dispatch Safeguard disclaimer (zero automated sending)
  - Prominent unverified draft warning when complaint is not yet officer-verified
- Assert unknown `report_type` returns `422`.

---

## 2. Live Frontend-to-Backend Integration Checklist

Configure frontend `.env.local` with `VITE_API_BASE_URL=http://localhost:8000` and execute these end-to-end checks in Chromium:

| # | Scenario | Expected UI Behavior |
| --- | --- | --- |
| 1 | Backend stopped, frontend opened | Connection Indicator shows `Backend Disconnected`; Retry button re-probes `/api/v1/health`; no silent fallback to mock data on API action. |
| 2 | Backend started, not logged in | Connection Indicator shows `Authentication Required`; protected investigation routes render `OfficerLoginScreen`. |
| 3 | Invalid credentials submitted | Inline error banner (`401`); no route unlock. |
| 4 | Valid officer login (`SI. Karthik R`) | Token stored in memory only (verify `localStorage` & `sessionStorage` have NO JWT); Connection Indicator shows `Backend Connected`; Dashboard loads live DB counts. |
| 5 | Full 13-step workflow | Create complaint -> Validate -> Extract indicators -> Correlate -> Website analyze -> Payment analyze -> Risk score -> Inspect all 3 graphs -> Register Evidence (`Server ID` + `Server SHA-256` badges visible) -> Verify Officer Decision -> Generate `Section 94 BNSS Notice` (`Server Report ID` + `Generated` badge visible). |
| 6 | Timeout / `503` simulation | Stop backend mid-session and trigger an action -> `ApiStateBanner` shows `Server Unavailable` / `Timeout` with Retry button; **zero silent replacement with synthetic mock results**. |
| 7 | Sign out & expired/revoked token | Click Sign Out -> `POST /api/v1/auth/logout` revokes `jti` -> protected screens immediately gate back to `OfficerLoginScreen`. |
| 8 | Existing frontend unit & contract fixture tests | `npx tsc --noEmit`, `npm test -- --run` (`68/68` tests across 6 files, including `src/lib/api-contract-fixtures.test.ts`), `npm run lint`, and `npm run build` all pass with 0 errors. |
