# CYBER SENTINEL AI — Final Export Manifest

> **Export Purpose:** Complete frontend repository and backend handoff package prepared for transfer to **Google Antigravity IDE** for implementation of the frozen backend stack (**Python FastAPI + PostgreSQL + Ollama `qwen2.5:3b` + Playwright + Docker**).  
> **Runtime Disclaimer:** No live FastAPI, PostgreSQL, Ollama, or Docker service is running in this export workspace. Frontend defaults safely to `SYNTHETIC_DEMO` mode when `VITE_API_BASE_URL` is unset and switches strictly to `FASTAPI_BACKEND` mode (zero demo seed bleed, zero silent fallback) when `VITE_API_BASE_URL` is set.

---

## 1. Root Configuration & Environment Files

| Path | Role |
| --- | --- |
| `package.json` | Project metadata, scripts (`dev`, `build`, `lint`, `test`), and dependencies |
| `bun.lock` | Deterministic dependency lockfile |
| `tsconfig.json` | TypeScript compiler configuration (`tsc --noEmit` verified with 0 errors) |
| `.env.example` | Safe environment template (`VITE_API_BASE_URL`, `VITE_API_TIMEOUT_MS`); zero secrets |
| `.gitignore` | Excludes `.env`, `.env.*` (except `.env.example`), `node_modules`, build output, and Python caches |
| `EXPORT_MANIFEST.md` | This export integrity manifest |

---

## 2. Core Frontend Architecture (`src/`)

### 2.1 Application Routing & Entry Points
- `src/router.tsx` — TanStack Router configuration
- `src/routes/__root.tsx` — Root providers (`AuthProvider`, `InvestigationProvider`, layout shell)
- `src/routes/index.tsx` — Primary dashboard entry (`/`)
- `src/routes/$screen.tsx` — Dynamic screen dispatcher covering all 21 primary screens and system/auth routes
- `src/routes/complaint-details.$id.tsx` — Complaint detail route
- `src/routeTree.gen.ts` — Generated TanStack route tree
- `src/styles.css` — Global Tailwind CSS stylesheet

### 2.2 Investigation Domain, API Client & Persistence (`src/lib/`)
- `src/lib/investigation-model.ts` — Centralized domain model (`CentralComplaintRecord`, `CentralIndicatorRecord`, `CentralEvidenceRecord`, `WebsiteFinding`, `RiskAssessment`, `GeneratedReportRecord`), synthetic dataset generator, and `createEmptyInvestigationDataset()` for clean live-backend startup
- `src/lib/investigation-api.ts` — Authoritative FastAPI HTTP client, `API_ENDPOINT_CONTRACTS` (22 core endpoints), in-memory Bearer token management, `401` interceptor, `429` rate-limit handling, timeout/malformed-JSON/missing-field guards, and strict non-fallback error envelopes
- `src/lib/investigation-storage.ts` — Browser `localStorage` persistence strictly isolated to `SYNTHETIC_DEMO` mode
- `src/lib/complaint-importer.ts` — Bulk CSV/XLSX parser, column mapping, duplicate blocking, and row validation
- `src/lib/cyber-sentinel-data.ts` — Complete route/screen definitions (`31` registered routes) and navigation metadata
- `src/lib/graph-intelligence-data.ts` — Data builders for all three synchronized intelligence graphs (Fraud Network, Behavioural Similarity, Intelligence Network L1–L5 with L5 National disabled)

### 2.3 Operational UI & Graph Components (`src/components/cyber-sentinel/`)
- `src/components/cyber-sentinel/app-shell.tsx` — Top bar, 21-screen primary/secondary sidebar navigation, auth gate, and conditional `ResetDemoMenuItem`
- `src/components/cyber-sentinel/auth-context.tsx` — Dual-mode authentication context (`DEMO_OFFICER_PROFILES`, in-memory Bearer token, `shouldBlockProtectedRoute`)
- `src/components/cyber-sentinel/officer-login-screen.tsx` — Officer login UI prepared for `POST /api/v1/auth/login`
- `src/components/cyber-sentinel/api-status-ui.tsx` — Global `BackendConnectionIndicator` and 8-state `ApiStateBanner` (`Loading`, `Success`, `Empty`, `Error`, `Retry`, `Timeout`, `Unauthorized`, `Server Unavailable`)
- `src/components/cyber-sentinel/investigation-context.tsx` — Centralized investigation state provider with strict `SYNTHETIC_DEMO` vs. `FASTAPI_BACKEND` separation
- `src/components/cyber-sentinel/dashboard.tsx` — Executive Dashboard aligned with District Analytics dataset
- `src/components/cyber-sentinel/workflow-screens.tsx` — End-to-end 13-step investigation workflow screens (Upload, Validation, Extraction, Correlation, Website Sandbox with `safety_blocked`/`unavailable` states, Payment Analysis, Risk Analysis with *"Investigative Risk Score, Not Fraud Probability"*, Evidence Management, Officer Verification, and Reports with Section 94 BNSS & Section 79(3)(b) IT Act draft notices)
- `src/components/cyber-sentinel/bulk-import-panel.tsx` — Bulk CSV/XLSX import panel with preview and validation summary
- `src/components/cyber-sentinel/interactive-network.tsx` — Fraud Network Graph (React Flow)
- `src/components/cyber-sentinel/behavioural-similarity-graph.tsx` — Behavioural Similarity Graph (React Flow)
- `src/components/cyber-sentinel/intelligence-network-graph.tsx` — 5-tier Intelligence Network Graph (React Flow, L5 National disabled)
- `src/components/cyber-sentinel/screen-pages.tsx` — Supporting operational, analytics, notification, and error screens

### 2.4 Automated Test Suites & Contract Fixtures (`68/68` Tests Across 6 Files)
- `src/lib/api-contract-fixtures.ts` — Deterministic test-only API contract fixtures (never imported into runtime UI)
- `src/lib/api-contract-fixtures.test.ts` — 7 test suites covering all 12 contract scenarios (valid, empty, missing fields, invalid JSON/types, 401, 403, 404, 422, 429, 500, network failure, timeout) + demo/server separation
- `src/lib/investigation-api.test.ts` — 15 API client, provenance, and error handling tests
- `src/test/app-routing.test.tsx` — 31 route registration and navigation tests
- `src/test/fraud-network-data.test.ts` — 4 graph dataset consistency tests
- `src/test/fraud-network-interactions.test.tsx` — 6 interactive tests across all 3 React Flow graphs
- `src/test/workflow-end-to-end.test.tsx` — 5 end-to-end 13-step workflow, bulk import, and verification tests

---

## 3. Backend Handoff Package (`backend-handoff/` — 17 Files)

| # | File | Purpose |
| --- | --- | --- |
| 1 | `backend-handoff/README.md` | Master handoff index and Antigravity import overview |
| 2 | `backend-handoff/OPENAPI_CONTRACT.yaml` | Machine-readable OpenAPI 3.1.0 contract (`22` unique `/api/v1` paths, `24` operations) |
| 3 | `backend-handoff/API_CONTRACTS.md` | Human-readable REST contract specification for all 24 endpoints |
| 4 | `backend-handoff/DATABASE_SCHEMA.sql` | PostgreSQL 16+ reference DDL (`19` tables = 14 core + 5 supporting, `31` indexes) |
| 5 | `backend-handoff/DATA_MODEL.md` | TypeScript-to-PostgreSQL entity/column mapping and provenance rules |
| 6 | `backend-handoff/SYNTHETIC_SEED_DATA.json` | Frozen synthetic demonstration seed (`4` officers, `10` complaints, `10` indicators, `10` evidence items `EVD-DEMO-137, 139, 140, 141, 142, 144, 145, 146, 147, 148`, `3` graphs) |
| 7 | `backend-handoff/FRONTEND_API_MAPPING.md` | 21-screen operational inventory (vs. 31 routes), API mapping, and per-screen error handling audit |
| 8 | `backend-handoff/AUTHENTICATION_SPEC.md` | JWT + Argon2id + RBAC + rate limiting + Implemented-vs-FastAPI matrix |
| 9 | `backend-handoff/AI_EXTRACTION_SPEC.md` | Local Ollama `qwen2.5:3b` multilingual (Tamil/English/Tanglish) grounded extraction spec |
| 10 | `backend-handoff/SANDBOX_SECURITY_SPEC.md` | Playwright + hardened Docker sandbox, SSRF/private-IP blocking, `safety_blocked` / `unavailable` states |
| 11 | `backend-handoff/RISK_ENGINE_SPEC.md` | Deterministic evidence-backed investigative risk score (`0–100`, not fraud probability) |
| 12 | `backend-handoff/EVIDENCE_AND_AUDIT_SPEC.md` | Server SHA-256 hashing, `storageReference`, chain of custody, append-only audit logs |
| 13 | `backend-handoff/REPORT_GENERATION_SPEC.md` | Report builder and draft statutory notices (Section 94 BNSS & Section 79(3)(b) IT Act; zero automated sending) |
| 14 | `backend-handoff/SETUP_GUIDE.md` | Step-by-step Google Antigravity IDE setup & local stack boot guide |
| 15 | `backend-handoff/ENVIRONMENT_SETUP.md` | Frontend/backend env var reference, CORS, and Docker Compose service blueprint |
| 16 | `backend-handoff/BACKEND_IMPLEMENTATION_PLAN.md` | Phased Python FastAPI + SQLAlchemy + Alembic implementation blueprint |
| 17 | `backend-handoff/INTEGRATION_TEST_PLAN.md` | Backend `pytest` + live frontend-to-FastAPI end-to-end verification matrix |

### Additional Reference Documentation (`docs/`)
- `docs/API_CONTRACT_AUDIT.md` — Initial frontend API contract audit baseline
