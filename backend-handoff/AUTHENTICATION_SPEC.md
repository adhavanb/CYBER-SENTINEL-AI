# CYBER SENTINEL AI — Authentication & Access Control Specification

This document specifies officer authentication, session lifecycle, password hashing, rate limiting, and Role-Based Access Control (RBAC) for the FastAPI backend so that it integrates cleanly with the existing React frontend (`src/components/cyber-sentinel/auth-context.tsx`, `src/components/cyber-sentinel/officer-login-screen.tsx`, and `src/lib/investigation-api.ts`).

---

## 1. Frontend Authentication Contract (Source of Truth)

The React frontend implements a dual-mode auth architecture:

1. **Demonstration Mode** (`VITE_API_BASE_URL` unset):
   - Officers can switch between the 4 demo profiles locally (`SI. Karthik R`, `Inspector Divya S`, `Inspector Arjun M`, `SI. Priya N`) for UI demonstration.
   - No real authentication claim is made; the UI explicitly displays demonstration status.
2. **Backend Authentication Mode** (`VITE_API_BASE_URL` set):
   - Unauthenticated users are blocked from all protected investigation routes via `shouldBlockProtectedRoute(authMode, isAuthenticated)` in `src/components/cyber-sentinel/auth-context.tsx` and rendered `OfficerLoginScreen`.
   - Login calls `POST /api/v1/auth/login` with JSON `{ "identifier": "<email-or-badge>", "password": "<password>" }`.
   - On `200 OK`, the frontend stores `access_token` **in memory only** (`setAuthAccessToken(token)` — never in `localStorage` or `sessionStorage`) and injects `Authorization: Bearer <access_token>` on all subsequent `/api/v1/*` requests.
   - On `401 Unauthorized` from any protected endpoint, the frontend clears the in-memory token, transitions the Backend Connection Indicator to `Authentication Required`, and gates protected routes back to `OfficerLoginScreen`.
   - Sign-out calls `POST /api/v1/auth/logout` with the active Bearer token and clears local session state.

---

## 2. Seeded Demo Officer Profiles

The `officers` table must be seeded with the 4 officer profiles matching `DEMO_OFFICER_PROFILES` in `backend-handoff/SYNTHETIC_SEED_DATA.json`:

| Officer ID | Display Name | Badge Number | Role | Unit | District | Email Identifier |
| --- | --- | --- | --- | --- | --- | --- |
| `off-karthik-r` | `SI. Karthik R` | `TN-CCW-1042` | `Investigating Officer` | `Erode Cyber Crime PS` | `Erode` | `karthik.r@tnpolice-demo.invalid` |
| `off-divya-s` | `Inspector Divya S` | `TN-CCW-0814` | `Supervisory Inspector` | `Chennai Cyber Crime Wing` | `Chennai` | `divya.s@tnpolice-demo.invalid` |
| `off-arjun-m` | `Inspector Arjun M` | `TN-CCW-0921` | `Senior Investigator` | `Coimbatore District Unit` | `Coimbatore` | `arjun.m@tnpolice-demo.invalid` |
| `off-priya-n` | `SI. Priya N` | `TN-CCW-1108` | `Intelligence Officer` | `State HQ Intelligence Cell` | `Chennai` | `priya.n@tnpolice-demo.invalid` |

### Credential Provisioning Rules (CRITICAL)
- **Never hardcode plaintext passwords** in source code, migrations, `DATABASE_SCHEMA.sql`, or `SYNTHETIC_SEED_DATA.json`.
- Provide an idempotent CLI seed script (`python -m app.scripts.seed_demo_data`) that reads `SEED_DEMO_OFFICER_PASSWORD` from the environment (or prompts interactively if absent) and hashes it with Argon2id before inserting into `officers.password_hash`.
- Login must accept **either** `email` (case-insensitive) **or** `badge_number` (case-insensitive) in the `identifier` field.

---

## 3. Password Hashing Standard

- **Algorithm**: **Argon2id** via `argon2-cffi` (or `pwdlib[argon2]`).
- **Minimum OWASP Parameters**:
  - `time_cost = 3` (iterations)
  - `memory_cost = 65536` (64 MiB)
  - `parallelism = 4`
  - `hash_len = 32`
  - `salt_len = 16`
- **Constant-Time Verification**: Even when an identifier is not found, perform a dummy Argon2id verification against a pre-hashed dummy value to prevent timing-based user enumeration.
- **Generic Failure Message**: Return HTTP `401` with `detail: "Invalid officer credentials."` for both unknown identifier and wrong password. Never disclose whether the identifier exists.

---

## 4. JWT Access Token Lifecycle

### Token Format & Signing
- **Library**: `PyJWT` (`jwt.encode` / `jwt.decode`).
- **Signing Key**: Loaded strictly from `JWT_SECRET_KEY` (minimum 256-bit cryptographically random secret; fail startup if missing or shorter than 32 bytes when `ENVIRONMENT != "test"`).
- **Algorithm**: `HS256` for single-service deployments (`RS256` optional if distributing verification to auxiliary services). Explicitly whitelist `algorithms=[settings.JWT_ALGORITHM]` in `jwt.decode` (never accept `alg: "none"`).
- **Expiration**: Short-lived access token — default `JWT_EXPIRE_MINUTES=60` (configurable between 15 and 60 minutes).

### Required JWT Claims
```json
{
  "sub": "off-karthik-r",
  "jti": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  "badge": "TN-CCW-1042",
  "role": "Investigating Officer",
  "district": "Erode",
  "iat": 1735689600,
  "exp": 1735693200,
  "iss": "cyber-sentinel-api",
  "aud": "cyber-sentinel-frontend"
}
```

### Token Revocation (`POST /api/v1/auth/logout`)
- Every logout inserts `(jti, officer_id, expires_at)` into the `revoked_tokens` table (see `DATABASE_SCHEMA.sql`).
- The FastAPI `get_current_officer` dependency verifies:
  1. Valid `Authorization: Bearer <token>` header.
  2. Valid signature, `iss`, `aud`, and unexpired `exp`.
  3. `jti` does **not** exist in `revoked_tokens`.
  4. Officer exists and `is_active = TRUE`.
- Schedule periodic cleanup of expired rows (`DELETE FROM revoked_tokens WHERE expires_at < NOW()`).

### Account Lockout Protection
- Track `failed_login_attempts` and `locked_until` on the `officers` table.
- After `5` consecutive failed login attempts within 15 minutes, set `locked_until = NOW() + INTERVAL '15 minutes'`.
- Reset `failed_login_attempts = 0` and update `last_login_at = NOW()` upon successful login.

---

## 5. Login Rate Limiting

Enforce layered rate limiting on `POST /api/v1/auth/login` (e.g., via `slowapi` or Redis/PostgreSQL sliding window):

| Scope | Default Limit | Env Variable | HTTP Status on Exceed |
| --- | --- | --- | --- |
| Per Client IP | 10 requests / minute | `RATE_LIMIT_LOGIN_PER_MIN` | `429 Too Many Requests` |
| Per Identifier (`email` / `badge`) | 5 failed attempts / 15 min | `AUTH_MAX_FAILED_ATTEMPTS` | `429 Too Many Requests` |
| Global API Authenticated Burst | 120 requests / minute / officer | `RATE_LIMIT_API_PER_MIN` | `429 Too Many Requests` |

- Always return `Retry-After` header (seconds) and standard error envelope `{ "detail": "Too many login attempts. Retry after <N> seconds.", "code": "RATE_LIMITED" }`.
- Write an `audit_logs` entry (`action = "auth.login.rate_limited"`) with client IP and truncated identifier hash (never log raw password inputs).

---

## 6. Endpoint Authentication & RBAC Matrix

| Endpoint Group | Public or Authenticated | Allowed Roles | Notes |
| --- | --- | --- | --- |
| `GET /api/v1/health` | **Public** | Any | Used by Frontend Connection Indicator before login; exposes only `{ status, service, database, timestamp }` — never secrets or internal stack versions. |
| `POST /api/v1/auth/login` | **Public** (rate-limited) | Active officers | Returns `{ access_token, token_type: "bearer", officer }`. |
| `GET /api/v1/auth/me` | **Authenticated** | All active roles | Validates current Bearer token and refreshes officer profile. |
| `POST /api/v1/auth/logout` | **Authenticated** | All active roles | Revokes current `jti` and logs `auth.logout`. |
| Complaints CRUD, Validation, Bulk Import, Extraction | **Authenticated** | `Investigating Officer`, `Supervisory Inspector`, `Senior Investigator`, `Intelligence Officer` | All mutations stamped with `created_by_officer_id` and logged in `audit_logs`. |
| Website Sandbox, Payment Analysis, Risk Scoring, Graphs | **Authenticated** | All active roles | Read/analyze operations audited. |
| Evidence Registration & Custody Updates | **Authenticated** | All active roles | Server generates Evidence ID & SHA-256; officer identity recorded. |
| Officer Verification (`PATCH /api/v1/complaints/{id}/verification`, `PATCH /api/v1/indicators/{id}/verify`) | **Authenticated** | `Investigating Officer`, `Supervisory Inspector`, `Senior Investigator`, `Intelligence Officer` | Officer identity derived **only from JWT `sub`**, never trusted from client request body. |
| Report & Draft Statutory Notice Generation (`POST /api/v1/reports/generate`) | **Authenticated** | `Investigating Officer`, `Supervisory Inspector`, `Senior Investigator`, `Intelligence Officer` | Draft watermarks enforced; Section 94 BNSS and Section 79(3)(b) IT Act notices require authorized human & legal review (no automated sending). |

> **Critical Security Rule**: Never trust client-supplied `officerName` or `officer_id` for authorization, verification attribution, or audit logging. Always resolve the acting officer from the validated JWT `sub` claim.

---

## 7. CORS & Transport Security

- Configure FastAPI `CORSMiddleware` with explicit origin allowlist from `CORS_ORIGINS` (e.g., `http://localhost:3000`, `http://localhost:5173`). Never use `allow_origins=["*"]` with `allow_credentials=True`.
- Allow headers: `Authorization`, `Content-Type`, `X-Request-ID`.
- Allow methods: `GET`, `POST`, `PATCH`, `DELETE`, `OPTIONS`.
- In non-local deployments, enforce HTTPS/TLS termination at the reverse proxy and set `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer`.

---

## 8. Frontend Audit: Implemented vs. Requires FastAPI

| Capability | Frontend Status | Backend Requirement (FastAPI) |
| --- | --- | --- |
| 4 Demo Officer Profiles | **Implemented** (`DEMO_OFFICER_PROFILES`) | Seed into `officers` with Argon2id hashes via CLI |
| Officer Login Screen | **Implemented** (`officer-login-screen.tsx`) | `POST /api/v1/auth/login` credential verification |
| Protected Route Gate | **Implemented** (`shouldBlockProtectedRoute` in `app-shell.tsx`) | Enforce Bearer JWT on all 22 protected `/api/v1/*` routes |
| In-Memory Bearer Token | **Implemented** (`setApiAccessToken`, never in `localStorage`) | Issue short-lived signed JWT (`exp <= 60m`) |
| `401` Unauthorized & Expired Token | **Implemented** (`setApiUnauthorizedHandler` clears token & locks UI) | Return HTTP `401` on missing/expired/revoked JWT |
| Logout | **Implemented** (`logoutOfficer` calls `/api/v1/auth/logout` & clears state) | Persist JWT `jti` into `revoked_tokens` |
| Browser Refresh Behavior | **Implemented** (in-memory token clears on reload; user re-authenticates in backend mode) | Optional future HttpOnly refresh cookie if persistent reload sessions are desired |
| Role & Permission Enforcement | **UI display implemented** (officer role shown in header/profile/audit) | Server-side RBAC checks (`require_roles`) returning HTTP `403` |

