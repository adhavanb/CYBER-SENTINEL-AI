# CYBER SENTINEL AI — Backend Engineering Handoff Package

> **Handoff Status:** Frontend (React 19 + TanStack Start + React Flow) and frontend backend-readiness layer are complete and verified (`68/68` Vitest tests passing across 6 suites, `0` TypeScript errors via `tsc --noEmit`, `0` ESLint errors, production Vite build passing).
> **Backend Status:** **No live Python FastAPI backend is running or connected in this workspace.** The frontend operates honestly in `SYNTHETIC_DEMO` mode whenever `VITE_API_BASE_URL` is unset, and switches to `FASTAPI_BACKEND` mode (initializing an empty workspace with zero synthetic seed bleed, strict non-fallback error handling, and in-memory Bearer authentication) once `VITE_API_BASE_URL` is configured.

---

## 1. Purpose of This Handoff Package

This `backend-handoff/` directory (`17` synchronized documents) is the single technical source of truth for building the **Python FastAPI + PostgreSQL + Ollama `qwen2.5:3b` + Playwright + Docker** backend in **Google Antigravity IDE** without re-auditing or guessing the React frontend architecture.

Every endpoint path, JSON field name, validation rule, provenance tag, and verification status in this package was extracted directly from:
- `src/lib/investigation-api.ts` (authoritative frontend HTTP client & 22 core contracts)
- `src/lib/investigation-model.ts` (centralized TypeScript domain model & synthetic seed generator)
- `src/lib/api-contract-fixtures.ts` & `src/lib/api-contract-fixtures.test.ts` (deterministic 12-scenario frontend contract test suite)
- `src/lib/graph-intelligence-data.ts` (three synchronized React Flow intelligence graphs)
- `src/components/cyber-sentinel/auth-context.tsx` & `api-status-ui.tsx` (auth gate, connection monitor, and 8-state error banner)
- `docs/API_CONTRACT_AUDIT.md` (earlier contract audit summary consolidated and expanded here)

---

## 2. Handoff Document Index (17 Files)

| File | Scope & Purpose |
| --- | --- |
| `README.md` | Master index, architecture overview, and Antigravity IDE import workflow (this file). |
| `OPENAPI_CONTRACT.yaml` | Machine-readable OpenAPI 3.1.0 specification covering all 22 core + 2 auxiliary indicator routes (`24` total `/api/v1` operations). |
| `API_CONTRACTS.md` | Human-readable specification of all `/api/v1` endpoints: methods, request/response schemas, validation, pagination, auth, and error format. |
| `DATABASE_SCHEMA.sql` | Reference PostgreSQL 16+ DDL for all 14 core relational tables plus 5 supporting graph/join tables, constraints, and indexes. |
| `DATA_MODEL.md` | Entity-relationship specification mapping TypeScript types (`investigation-model.ts`) to PostgreSQL columns, provenance tags, and 5 verification statuses. |
| `SYNTHETIC_SEED_DATA.json` | Machine-generated export of the exact frontend synthetic dataset (`4` officers, `10` complaints, `10` indicators, `10` evidence records, `3` graphs) for PostgreSQL seeding. |
| `FRONTEND_API_MAPPING.md` | Complete 21-screen operational inventory (vs. 31 total registered routes), API mappings, and per-screen 8-state error handling audit. |
| `AUTHENTICATION_SPEC.md` | Officer JWT authentication, Argon2id password hashing, in-memory Bearer token flow, rate limiting, protected-route enforcement, and Implemented-vs-FastAPI matrix. |
| `AI_EXTRACTION_SPEC.md` | Local Ollama `qwen2.5:3b` indicator extraction pipeline for Tamil, English, and Tanglish narratives with grounded `sourcePosition` spans and sample JSON. |
| `SANDBOX_SECURITY_SPEC.md` | Playwright + hardened Docker sandbox architecture for safe website inspection, SSRF/private-IP blocking, and `safety_blocked` / `unavailable` status handling. |
| `RISK_ENGINE_SPEC.md` | Evidence-backed deterministic provisional risk scoring engine (`0–100`, `triggeredRules`, `evidenceReferences`, labeled *"Investigative Risk Score, Not Fraud Probability"*). |
| `EVIDENCE_AND_AUDIT_SPEC.md` | Server-side SHA-256 evidence hashing, `storageReference`, chain-of-custody lifecycle, provenance markers (`SERVER_GENERATED` vs `SYNTHETIC_DEMO`), and append-only audit logs. |
| `REPORT_GENERATION_SPEC.md` | Server-side investigation report builder and draft statutory notice templates (**Section 94 BNSS Notice** and **Section 79(3)(b) IT Act Notice**) requiring authorized human/legal review with zero automated sending. |
| `SETUP_GUIDE.md` | Step-by-step developer quickstart for importing into Google Antigravity IDE, running frontend tests, and booting the Docker backend stack. |
| `ENVIRONMENT_SETUP.md` | Frontend and backend environment variable reference, CORS requirements, local Docker Compose services (PostgreSQL, Ollama, Sandbox), and zero-secret rules. |
| `BACKEND_IMPLEMENTATION_PLAN.md` | Phased FastAPI + SQLAlchemy + Alembic implementation blueprint aligned verbatim to `OPENAPI_CONTRACT.yaml`. |
| `INTEGRATION_TEST_PLAN.md` | Backend pytest + frontend-to-FastAPI end-to-end integration test matrix, error-path checks, and security test cases. |

---

## 3. Architectural Non-Negotiables

1. **Preserve the Frontend As-Is:** Do not redesign the existing 21 operational screens or introduce duplicate routes. The frontend already handles `SYNTHETIC_DEMO` vs `FASTAPI_BACKEND` switching cleanly via `VITE_API_BASE_URL`.
2. **Never Silently Substitute Mock Data on Backend Errors:** When `VITE_API_BASE_URL` is configured, `InvestigationProvider` initializes empty (zero demo records, zero `localStorage` mixing, `resetDemoDataset()` disabled) and propagates all FastAPI errors (`401`, `403`, `404`, `408`, `422`, `429`, `500`, `503`, malformed JSON, network failures) directly to the frontend 8-state `ApiStateBanner`.
3. **Never Claim Live NCRP / Police Network / Bank API Connectivity:** Keep the L5 National Intelligence node disabled (`disabled: true`) and never fabricate live police or bank integrations.
4. **Distinguish Server-Generated vs Demo Values:** Backend endpoints must return authoritative server-generated Evidence IDs, 64-char hex SHA-256 hashes, `storageReference`, and Report IDs so the UI renders `Server ID` / `Server SHA-256` / `Server Report ID` badges accurately.
5. **Zero Secrets in Repository:** Never commit `.env` files, JWT signing keys, database passwords, or officer credentials.

---

## 4. Quick Import Guide for Google Antigravity IDE

1. Export this repository as a ZIP archive or push to a GitHub repository (`.gitignore` excludes `.env`, `node_modules`, build artifacts, and local caches).
2. Open the repository root in **Google Antigravity IDE** and follow `backend-handoff/SETUP_GUIDE.md`.
3. Run `npm install && npx tsc --noEmit && npm test -- --run` once to verify the baseline frontend (`68/68` tests passing, `0` TS errors) and `npm run dev` on port `3000`.
4. Read `backend-handoff/OPENAPI_CONTRACT.yaml`, `BACKEND_IMPLEMENTATION_PLAN.md`, and `DATABASE_SCHEMA.sql` first, then implement the Python FastAPI service under `backend/` on port `8000`.
5. Seed PostgreSQL using `backend-handoff/SYNTHETIC_SEED_DATA.json` (generating fresh Argon2id password hashes via environment-configured dev seed script — never hardcoded passwords).
6. Set `VITE_API_BASE_URL=http://localhost:8000` in a local untracked `.env` file and execute `backend-handoff/INTEGRATION_TEST_PLAN.md`.
