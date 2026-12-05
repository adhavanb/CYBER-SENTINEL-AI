# CYBER SENTINEL AI — Evidence Integrity, Audit Logging & Data Protection Specification

This document specifies server-side SHA-256 hashing, chain-of-custody records, immutable audit logging, SQL injection prevention, and PII protection for the FastAPI + PostgreSQL backend.

---

## 1. Server-Side Evidence Integrity & SHA-256 Hashing

In `FASTAPI_BACKEND` mode, the React frontend displays `Server ID`, `Server SHA-256`, and `Verification Status` badges (`src/components/cyber-sentinel/api-status-ui.tsx` and `src/components/cyber-sentinel/workflow-screens.tsx`) directly from backend responses.

### 1.1 Server-Generated Identifiers
- Evidence IDs MUST be generated exclusively by the backend using a PostgreSQL sequence or monotonic generator:
  - Format: `EVD-YYYY-NNNNNN` (e.g., `EVD-2026-000151`)
  - Demo seed records in `backend-handoff/SYNTHETIC_SEED_DATA.json` contain exactly **10** evidence items with IDs `EVD-DEMO-137`, `EVD-DEMO-139`, `EVD-DEMO-140`, `EVD-DEMO-141`, `EVD-DEMO-142`, `EVD-DEMO-144`, `EVD-DEMO-145`, `EVD-DEMO-146`, `EVD-DEMO-147`, and `EVD-DEMO-148` (non-contiguous; `138`, `143`, `149`, and `150` are absent), each tagged with `record_origin = "SYNTHETIC_DEMO"` and `hash_origin = "SYNTHETIC_DEMO"`.
  - **PostgreSQL Seed Loader Note:** In `SYNTHETIC_SEED_DATA.json`, `EVD-DEMO-145` references legacy indicator ID `ind-social-tg` and `EVD-DEMO-146` references `ind-social-ig`, whereas the `indicators` table uses `ind-social-01` and `ind-social-02`. The backend seed loader should map `ind-social-tg -> ind-social-01` and `ind-social-ig -> ind-social-02` (or filter join rows against inserted indicator PKs) before inserting into `evidence_indicators`.
- All newly created backend records MUST set:
  - `record_origin = "SERVER_GENERATED"`
  - `hash_origin = "SERVER_GENERATED"`

### 1.2 Deterministic SHA-256 Computation
- **For uploaded binary files (screenshots, PDFs, payment slips, HAR captures)**:
  - Stream chunks (64 KiB) directly into `hashlib.sha256()` while validating file size (max `25 MB`) and allowed MIME types (`image/png`, `image/jpeg`, `application/pdf`, `text/plain`, `application/json`, `text/csv`).
  - Store the lowercase 64-character hex digest in `evidence.sha256`.
  - Never trust a client-supplied SHA-256 digest; if a client sends one, treat it only as an optional comparison check and always persist the server-computed digest.
- **For metadata-only evidence registrations (`POST /api/v1/evidence` JSON payload)**:
  - Build a canonical JSON object (sorted keys, UTF-8, `separators=(",", ":")`, no whitespace) containing:
    ```json
    {
      "complaint_id": "DEMO-CC-0481",
      "evidence_id": "EVD-2026-000151",
      "indicator_id": "IND-001",
      "recorded_at_iso": "2026-01-15T10:22:11Z",
      "summary": "...",
      "title": "...",
      "type": "Website snapshot"
    }
    ```
  - Compute `hashlib.sha256(canonical_bytes).hexdigest()` and persist both the digest and `canonical_payload` metadata so integrity can be re-verified at any future point.

### 1.3 Custody & Verification Lifecycle
- Initial state on creation:
  - `custody_status = "Awaiting review"`
  - `verification_status = "Pending Officer Review"` (or `"Simulated — Unverified"` for automated ingestion)
- On `PATCH /api/v1/evidence/{id}/verification`:
  - Allowed values strictly validated against the 5-value enum:
    1. `"Simulated — Unverified"`
    2. `"Pending Officer Review"`
    3. `"Officer Verified (Demo)"`
    4. `"Needs Review"`
    5. `"Rejected"`
  - When transitioned to `"Officer Verified (Demo)"`, update `custody_status = "Integrity verified"`, record `verified_by_officer_id` from JWT `sub`, and append an audit log entry.
  - Evidence records are **immutable once verified** (title, summary, file path, and `sha256` cannot be overwritten; corrections require registering a new linked evidence item).

---

## 2. Append-Only Audit Trail (`audit_logs`)

Every state-changing operation, authentication event, and security refusal MUST create an immutable row in `audit_logs`.

### 2.1 Mandatory Audited Events
| Category | Event Action Keys |
| --- | --- |
| Authentication | `auth.login.success`, `auth.login.failed`, `auth.login.rate_limited`, `auth.logout` |
| Complaints | `complaint.created`, `complaint.bulk_imported`, `complaint.updated`, `complaint.validated` |
| Analysis | `indicators.extracted`, `intelligence.correlated`, `website.analyzed`, `website.ssrf_blocked`, `payment.analyzed`, `risk.computed` |
| Evidence | `evidence.registered`, `evidence.verification_updated`, `evidence.downloaded` |
| Verification | `verification.recorded`, `indicator.verification_updated` |
| Reports & Notices | `report.generated`, `report.exported` |

### 2.2 Immutability Enforcement
- Application PostgreSQL role MUST be granted `SELECT, INSERT` on `audit_logs` and **explicitly denied `UPDATE` and `DELETE`**.
- Additionally, add a PostgreSQL trigger blocking `UPDATE`/`DELETE` on `audit_logs` as defense-in-depth.
- Every log row records:
  - `id` (UUID)
  - `actor_officer_id` (nullable only for pre-auth failed logins)
  - `action` (dot-delimited action key)
  - `entity_type` (`complaint`, `indicator`, `evidence`, `report`, `website`, `auth`, etc.)
  - `entity_id`
  - `request_id` (correlation UUID from middleware `X-Request-ID`)
  - `client_ip` (from trusted proxy header or peer socket)
  - `details_json` (structured before/after summary — **never** contains passwords, Bearer tokens, or raw victim Aadhaar/PAN)
  - `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)

---

## 3. Input Validation & SQL Injection Prevention

1. **Strict Pydantic v2 Validation**:
   - All request bodies, path parameters, and query strings are validated through typed Pydantic models with `extra="forbid"`, explicit length caps (`max_length`), numeric bounds (`ge=0`), and regex/enum whitelists.
   - Pagination query params enforced: `page >= 1`, `page_size` clamped to `1..100` (default `25`).
   - Dynamic sort fields must be mapped through an explicit static dictionary (`ALLOWED_SORT_COLUMNS`) — never interpolate user input into `ORDER BY`.
2. **Parameterized Queries Only**:
   - Use SQLAlchemy 2.0 ORM and typed Core constructs (`select(...)`, `.where(Model.col == val)`).
   - **Zero** string concatenation, f-strings, or `%` formatting inside SQL expressions. If `text()` is ever required (e.g., `SELECT 1` health check), bind all dynamic values strictly via `:param` bound parameters.
3. **CSV / XLSX Bulk Import Security**:
   - Limit upload file size to `10 MB` and max row count to `5,000` rows per batch.
   - Guard against CSV formula injection (neutralize leading `=`, `+`, `-`, `@` on exported CSV cells).
   - Parse `.xlsx` with `openpyxl(..., read_only=True, data_only=True)` to prevent XML external entity (XXE) and zip-bomb memory exhaustion.

---

## 4. PII Protection & Handling Rules

1. **Zero Real Victim PII in Demo Data**:
   - All seeded records in `SYNTHETIC_SEED_DATA.json` contain fictional district-level demonstration cases with masked synthetic phone numbers and fictional handles.
2. **Field Minimization**:
   - Store only investigative metadata required for workflow correlation. Avoid storing unmasked national IDs (Aadhaar/PAN) in complaint narratives.
3. **Log & Error Hygiene**:
   - Global exception handler returns sanitized JSON error envelopes (`{ "detail": "...", "code": "...", "request_id": "..." }`) without Python tracebacks, SQL statements, or environment variables.
   - Strip `Authorization` headers and `password` fields from all HTTP access/middleware logs.
4. **Encryption at Rest & Transit**:
   - Enforce TLS (`sslmode=require`) for PostgreSQL connections outside localhost Docker networks.
   - Store uploaded evidence files on an encrypted volume outside the web root with `0600` file permissions and UUID filenames (never use user-supplied filenames on disk).
