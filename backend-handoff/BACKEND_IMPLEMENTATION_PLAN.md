# CYBER SENTINEL AI — Phased Backend Implementation Plan (for Google Antigravity IDE)

This execution plan sequences the Python FastAPI + PostgreSQL backend build so each milestone can be implemented, unit-tested, and verified against the existing React frontend without modifying frontend screens or breaking existing API contracts.

> **Source of Truth Hierarchy**:
> 1. `backend-handoff/OPENAPI_CONTRACT.yaml`, `backend-handoff/API_CONTRACTS.md`, & `src/lib/investigation-api.ts` (exact URLs, methods, JSON keys)
> 2. `backend-handoff/DATABASE_SCHEMA.sql` & `backend-handoff/DATA_MODEL.md` (exact tables & enums)
> 3. `backend-handoff/SYNTHETIC_SEED_DATA.json` & `backend-handoff/SETUP_GUIDE.md` (seed dataset & Antigravity bootstrap)

---

## Recommended Backend Directory Layout

```text
backend/
  app/
    main.py                  # FastAPI app factory, CORS, request ID, global error handlers
    core/
      config.py              # Pydantic Settings (env vars, strict startup checks)
      security.py            # Argon2id hashing, PyJWT encode/decode, jti revocation
      rate_limit.py          # Per-IP and per-identifier rate limiting
      exceptions.py          # Normalized { detail, code, request_id } responses
    database/
      session.py             # Async SQLAlchemy engine & AsyncSession dependency
      base.py                # DeclarativeBase + common timestamp/UUID mixins
    models/                  # SQLAlchemy 2.0 ORM models for all 14+ tables
    schemas/                 # Pydantic v2 DTOs (camelCase alias_generator + populate_by_name)
    repositories/            # Parameterized SQLAlchemy query repositories
    services/
      auth_service.py
      complaint_service.py
      validation_service.py
      extraction_service.py  # Regex + Ollama qwen2.5:3b grounded pipeline
      correlation_service.py # Cross-complaint & campaign matching
      website_service.py     # URL policy + Sandbox worker client
      payment_service.py
      risk_service.py        # Deterministic risk engine
      graph_service.py       # Fraud, Behavioural, and Intelligence Network builders
      evidence_service.py    # Streaming SHA-256 + Server Evidence IDs
      verification_service.py
      report_service.py      # 6 report templates incl. Section 94 BNSS Notice
      audit_service.py       # Append-only audit logger
    api/
      deps.py                # get_db, get_current_officer, require_roles
      v1/
        router.py            # Mounts all /api/v1 sub-routers
        health.py
        auth.py
        complaints.py
        indicators.py
        correlation.py
        website.py
        payments.py
        risk.py
        graphs.py
        evidence.py
        verification.py
        reports.py
    scripts/
      seed_demo_data.py      # Idempotent loader for SYNTHETIC_SEED_DATA.json
  sandbox/                   # Isolated Playwright + Docker egress-pinned worker
  alembic/                   # Database migrations
  tests/                     # pytest unit, API contract, and security suites
  requirements.txt
  .env.example
  docker-compose.yml
```

---

## Phase 1 — Core Scaffold, Database & Health Check
**Goal**: Boot FastAPI cleanly, apply PostgreSQL schema, verify Frontend Connection Indicator.
- Implement `app/core/config.py`, `app/database/session.py`, `app/main.py`, CORS middleware, `X-Request-ID` middleware, and normalized exception handlers.
- Define all SQLAlchemy 2.0 models matching `backend-handoff/DATABASE_SCHEMA.sql` and generate initial Alembic migration.
- Implement `GET /api/v1/health` (verifying `SELECT 1` DB connectivity).
- **Exit Criteria**: Frontend with `VITE_API_BASE_URL=http://localhost:8000` displays `Backend Connected`.

## Phase 2 — Officer Authentication, Rate Limiting & Seed Loader
**Goal**: Unlock Frontend Login Screen with real Argon2id + JWT auth.
- Implement Argon2id password hashing, PyJWT signing/verification, `revoked_tokens` lookup, account lockout, and per-IP login rate limiting (`AUTHENTICATION_SPEC.md`).
- Implement `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `POST /api/v1/auth/logout`.
- Implement `app/scripts/seed_demo_data.py` loading `backend-handoff/SYNTHETIC_SEED_DATA.json` (reading `SEED_DEMO_OFFICER_PASSWORD` from env).
- **Exit Criteria**: Unauthenticated frontend routes redirect to `OfficerLoginScreen`; signing in with any of the 4 seeded officers works; sign-out revokes the token and `401` re-locks routes.

## Phase 3 — Complaints CRUD, Bulk Import, Validation & Hybrid AI Extraction
**Goal**: End-to-end Steps 1–3 of the investigation workflow.
- Implement `GET /api/v1/complaints` (paginated), `POST /api/v1/complaints/validate`, `POST /api/v1/complaints`, and `POST /api/v1/complaints/bulk-import` (CSV/XLSX).
- Implement `extraction_service.py` combining deterministic regex + local Ollama `qwen2.5:3b` structured extraction across English, Tamil, and Tanglish with substring grounding, source positions, and regex-only fallback (`AI_EXTRACTION_SPEC.md`).
- Implement `GET /api/v1/indicators` and `PATCH /api/v1/indicators/{id}/verify`.
- **Exit Criteria**: Validating and creating a complaint persists grounded indicators and returns exact camelCase shapes.

## Phase 4 — Correlation, Payment Analysis, Risk Scoring & 3 Intelligence Graphs
**Goal**: End-to-end Steps 4, 6, 7, 8, 9, 10.
- Implement `POST /api/v1/complaints/{id}/correlate` (cross-complaint indicator linking, campaign assignment, regional matching).
- Implement `POST /api/v1/complaints/{id}/payment-analysis` (UPI/gateway aggregation & reuse counts).
- Implement `POST /api/v1/complaints/{id}/risk-score` matching `RISK_ENGINE_SPEC.md` (with `disclaimerLabel: "Investigative Risk Score, Not Fraud Probability"`).
- Implement `GET /api/v1/graphs/fraud-network`, `GET /api/v1/graphs/behavioural-similarity`, and `GET /api/v1/graphs/intelligence-network` (preserving all 5 levels L1–L5 with National inactive/future-only).
- **Exit Criteria**: All three existing React graph screens render live PostgreSQL relationships with zero UI regressions.

## Phase 5 — Isolated Playwright + Docker Website Sandbox
**Goal**: Secure Step 5 (`POST /api/v1/complaints/{id}/website-analysis`).
- Build the isolated `sandbox/` Docker container with `cap_drop: ALL`, `read_only: true`, non-root user, resource quotas, and hardened DNS-pinning egress proxy (`SANDBOX_SECURITY_SPEC.md`).
- Implement strict URL validation, private/loopback/metadata IP blocking (`inspectionStatus: "safety_blocked"` / HTTP `403`), 5-hop redirect re-validation, 15s timeout, screenshot capture, and server SHA-256 artifact hashing.
- **Exit Criteria**: SSRF tests (`127.0.0.1`, `169.254.169.254`, `10.0.0.1`, `file://`) return `403`/`422`; safe public test URLs return live metadata and hashed screenshot evidence.

## Phase 6 — Evidence Custody, Officer Verification, Audit Trail & 6 Report Templates
**Goal**: End-to-end Steps 11–13.
- Implement `GET /api/v1/evidence`, `POST /api/v1/evidence` (Server Evidence ID + streaming/canonical SHA-256 + `storageReference` + `recordOrigin: "SERVER_GENERATED"`, `hashOrigin: "SERVER_GENERATED"`), and `PATCH /api/v1/evidence/{id}/verification`.
- Implement `PATCH /api/v1/complaints/{id}/verification` (binding officer identity strictly from JWT `sub`).
- Implement `GET /api/v1/reports` and `POST /api/v1/reports/generate` supporting all 6 exact templates including **Draft preservation notice (Section 79(3)(b) IT Act)** and **Section 94 BNSS Notice** (`REPORT_GENERATION_SPEC.md`), all strictly drafts requiring human/legal review.
- Implement `GET /api/v1/audit-logs` and verify every mutation writes an append-only row into `audit_logs` (`EVIDENCE_AND_AUDIT_SPEC.md`).
- **Exit Criteria**: Frontend displays `Server ID`, `Server SHA-256`, `Verified`, `Server Report ID`, and `Legal Review Status` badges across Evidence, Verification, and Reports screens.

## Phase 7 — Automated Test Suite & Frontend Integration Verification
**Goal**: Sign-off across all 24 endpoints and 21+ screens.
- Execute full `pytest` suite (unit, contract, security, SSRF, SQLi, auth, Tamil/Tanglish extraction, BNSS notice).
- Execute live React-to-FastAPI integration verification per `INTEGRATION_TEST_PLAN.md`.
- Confirm zero silent fallback to mock data on backend `401`, `429`, `500`, `503`, or timeout.
