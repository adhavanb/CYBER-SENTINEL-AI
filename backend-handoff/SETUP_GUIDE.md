# CYBER SENTINEL AI — Google Antigravity IDE Setup & Handoff Guide

This guide walks through importing the verified React frontend into **Google Antigravity IDE** and connecting it to the frozen backend stack (**Python FastAPI**, **PostgreSQL 16**, **Ollama `qwen2.5:3b`**, **Playwright**, **Docker**).

> **Important**: No live Python backend is included or running in the AI Studio export. When `VITE_API_BASE_URL` is unset, the frontend safely runs in `SYNTHETIC_DEMO` mode.

---

## 1. Prerequisites

- **Node.js 20+** (or **Bun 1.1+**) for the React/Vite/TanStack frontend
- **Python 3.11+** for FastAPI + SQLAlchemy 2.0 + Alembic + pytest
- **Docker & Docker Compose v2** for PostgreSQL 16 and the isolated Playwright egress sandbox
- **Ollama** (`ollama pull qwen2.5:3b`) for local Tamil/English/Tanglish indicator extraction

---

## 2. Import & Verify Frontend First

1. Export the repository as a ZIP or clone from GitHub into Google Antigravity IDE.
2. Install frontend dependencies and verify the clean baseline:
   ```bash
   npm install
   npx tsc --noEmit
   npm run lint
   npm test -- --run
   npm run build
   ```
3. Start the frontend dev server on port `3000`:
   ```bash
   npm run dev
   ```
   Confirm the app opens in `SYNTHETIC_DEMO` mode with `Backend Disconnected` displayed in the top bar.

---

## 3. Configure Environment Variables (Zero Secrets in Git)

1. **Frontend** (copy `.env.example` -> `.env.local`, ignored by `.gitignore`):
   ```env
   VITE_API_BASE_URL=http://localhost:8000
   VITE_API_TIMEOUT_MS=15000
   ```
2. **Backend** (create `backend/.env` from `backend/.env.example`, ignored by `.gitignore`):
   - Generate cryptographic keys locally with `openssl rand -hex 32`.
   - Never commit `backend/.env` or `.env.local` to version control.
   - See `backend-handoff/ENVIRONMENT_SETUP.md` for the complete variable reference.

---

## 4. Provision Frozen Backend Stack in Antigravity IDE

Follow `backend-handoff/BACKEND_IMPLEMENTATION_PLAN.md` sequentially:

1. **Database**: Start PostgreSQL 16, create SQLAlchemy models matching `backend-handoff/DATABASE_SCHEMA.sql`, and run `alembic upgrade head`.
2. **Seed Data**: Run your CLI seed loader against `backend-handoff/SYNTHETIC_SEED_DATA.json` (reading `SEED_DEMO_OFFICER_PASSWORD` from env — never hardcoded).
3. **API Implementation**: Implement all 22 core endpoints + 2 indicator routes matching `backend-handoff/OPENAPI_CONTRACT.yaml` and `backend-handoff/API_CONTRACTS.md` verbatim.
4. **Local AI Model**: Pull `ollama pull qwen2.5:3b` and wire the two-stage grounded extractor per `backend-handoff/AI_EXTRACTION_SPEC.md`.
5. **Website Sandbox**: Launch the hardened read-only Playwright Docker worker with DNS-pinning egress proxy per `backend-handoff/SANDBOX_SECURITY_SPEC.md`.

---

## 5. End-to-End Verification Checklist

1. Start FastAPI on `http://localhost:8000` and verify `GET http://localhost:8000/api/v1/health` returns `200 OK`.
2. Restart the React frontend with `VITE_API_BASE_URL=http://localhost:8000`.
3. Confirm unauthenticated navigation redirects to `OfficerLoginScreen` and the header shows `Authentication Required`.
4. Sign in with `karthik.r@tnpolice-demo.invalid` (`TN-CCW-1042`) -> verify header transitions to `Backend Connected`, no JWT appears in `localStorage`/`sessionStorage`, and zero synthetic demo records bleed into server state.
5. Run the complete integration suite in `backend-handoff/INTEGRATION_TEST_PLAN.md`.
