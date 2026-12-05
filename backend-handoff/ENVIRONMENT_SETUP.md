# CYBER SENTINEL AI — Environment Variables & Local Deployment Setup

This document defines all environment variables, Docker Compose services, CORS rules, and secret-hygiene rules required to run the React frontend alongside the FastAPI + PostgreSQL + Ollama + Playwright Sandbox stack in Google Antigravity IDE.

> **Security Rule**: Never commit real passwords, JWT secrets, or production `.env` files to Git. Only `.env.example` placeholder files may be committed.

---

## 1. Frontend Environment Variables (`.env.example`)

Located at repository root `.env.example` (copy to `.env.local` for local backend testing — already ignored by `.gitignore`):

| Variable | Example Value | Required | Behavior |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | `http://localhost:8000` | Optional | When **empty/unset**, frontend runs in `SYNTHETIC_DEMO` mode. When **set**, frontend switches to `FASTAPI_BACKEND` mode, enables the Officer Login gate, and calls `/api/v1/*` directly with zero silent mock fallback. |
| `VITE_API_TIMEOUT_MS` | `12000` | Optional | Per-request AbortController timeout in milliseconds (default `12000`). |

---

## 2. Backend Environment Variables (`backend/.env.example`)

Create `backend/.env` locally (ignored by `.gitignore`) from `backend/.env.example`:

| Variable | Example Placeholder | Required | Notes |
| --- | --- | --- | --- |
| `ENVIRONMENT` | `development` | Yes | `development`, `test`, or `production` |
| `APP_HOST` | `0.0.0.0` | Yes | FastAPI bind host |
| `APP_PORT` | `8000` | Yes | FastAPI port (matches `VITE_API_BASE_URL`) |
| `DATABASE_URL` | `postgresql+asyncpg://cybersentinel:CHANGE_ME_DB_PASSWORD@postgres:5432/cybersentinel` | Yes | Async SQLAlchemy PostgreSQL DSN |
| `DATABASE_SYNC_URL` | `postgresql+psycopg://cybersentinel:CHANGE_ME_DB_PASSWORD@postgres:5432/cybersentinel` | Yes | Used by Alembic migrations |
| `JWT_SECRET_KEY` | `CHANGE_ME_GENERATE_WITH_OPENSSL_RAND_HEX_32` | Yes | Min 32-byte random key; startup fails if default/weak in non-test |
| `JWT_ALGORITHM` | `HS256` | Yes | Whitelisted signing algorithm |
| `JWT_EXPIRE_MINUTES` | `60` | Yes | Short-lived access token lifetime (15–60 min) |
| `CORS_ORIGINS` | `http://localhost:3000,http://localhost:5173` | Yes | Comma-separated explicit origins (no `*` with credentials) |
| `OLLAMA_BASE_URL` | `http://ollama:11434` | Yes | Local Ollama endpoint |
| `OLLAMA_MODEL` | `qwen2.5:3b` | Yes | Local multilingual extraction model |
| `OLLAMA_TIMEOUT_SECONDS` | `20` | Yes | Fallback to deterministic regex if exceeded |
| `SANDBOX_RUNNER_URL` | `http://sandbox:8100` | Yes | Internal-only Playwright sandbox service URL |
| `SANDBOX_INTERNAL_TOKEN` | `CHANGE_ME_INTERNAL_SANDBOX_TOKEN` | Yes | Shared internal auth header between API and Sandbox |
| `SANDBOX_TIMEOUT_SECONDS` | `15` | Yes | Hard navigation + capture timeout |
| `RATE_LIMIT_LOGIN_PER_MIN` | `10` | Yes | Max login attempts per IP per minute |
| `AUTH_MAX_FAILED_ATTEMPTS` | `5` | Yes | Consecutive failures before 15-min officer lockout |
| `EVIDENCE_STORAGE_DIR` | `/var/lib/cybersentinel/evidence` | Yes | Non-webroot directory for uploaded/captured artifacts |
| `SEED_DEMO_OFFICER_PASSWORD` | `CHANGE_ME_LOCAL_DEMO_PASSWORD` | Dev/Seed only | Used exclusively by CLI seed script; never stored in code |

Generate secure local secrets via:
```bash
openssl rand -hex 32
```

---

## 3. Recommended Local Service Topology (`docker-compose.yml`)

```text
┌───────────────────────────┐
│ React Vite Frontend       │  http://localhost:3000  (VITE_API_BASE_URL=http://localhost:8000)
└─────────────┬─────────────┘
              │ HTTPS / HTTP + Bearer JWT
              ▼
┌───────────────────────────┐
│ FastAPI Backend (api)     │  http://localhost:8000  (internal + host exposed)
├─────────────┬─────────────┤
│             │             │
▼             ▼             ▼
PostgreSQL 16 Ollama        Playwright Sandbox Worker
(internal)    qwen2.5:3b    (read-only, cap-drop=ALL)
              (internal)          │
                                  ▼
                            Hardened Egress Proxy
                            (DNS pinning + private IP blocklist)
```

### Network Segmentation Rules
1. `postgres` and `ollama` MUST reside on an `internal: true` Docker network with no public host exposure in staging/production.
2. `sandbox` MUST have no direct default route to the host LAN or cloud metadata (`169.254.169.254`); all outbound traffic routes strictly through the egress proxy container.
3. Only `api` (`8000`) and the React dev server (`3000`) need localhost port bindings during development.

---

## 4. First-Time Local Bootstrap Sequence (in Antigravity IDE)

1. Start PostgreSQL 16 and pull Ollama model:
   ```bash
   ollama pull qwen2.5:3b
   ```
2. Create Python virtual environment (`Python 3.11+`) and install dependencies (`fastapi`, `uvicorn[standard]`, `sqlalchemy[asyncio]`, `asyncpg`, `alembic`, `pydantic-settings`, `pyjwt`, `argon2-cffi`, `httpx`, `openpyxl`, `dnspython`, `slowapi`, `pytest`, `pytest-asyncio`).
3. Configure `backend/.env` from `backend/.env.example`.
4. Run Alembic migrations (`alembic upgrade head`) matching `backend-handoff/DATABASE_SCHEMA.sql`.
5. Run synthetic dataset seed script (`python -m app.scripts.seed_demo_data --input backend-handoff/SYNTHETIC_SEED_DATA.json`).
6. Start FastAPI (`uvicorn app.main:app --reload --port 8000`).
7. Set `VITE_API_BASE_URL=http://localhost:8000` in frontend `.env.local` and run `npm run dev` on port `3000`.
8. Verify `GET http://localhost:8000/api/v1/health` returns `200 OK` and the Frontend Backend Connection Indicator turns green (`Backend Connected`).
