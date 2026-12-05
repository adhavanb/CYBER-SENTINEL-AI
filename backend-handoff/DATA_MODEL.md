# CYBER SENTINEL AI — Centralized Data Model & Schema Mapping

> **Frontend Source of Truth:** `src/lib/investigation-model.ts`, `src/lib/graph-intelligence-data.ts`, `src/lib/investigation-api.ts`
> **PostgreSQL Reference DDL:** `backend-handoff/DATABASE_SCHEMA.sql`
> **Synthetic Seed Export:** `backend-handoff/SYNTHETIC_SEED_DATA.json`

---

## 1. Core Domain Invariants

1. **Single Unique Complaint ID Across All 13 Workflow Steps:** Every complaint has one immutable `id` (e.g., `DEMO-CC-0481` in demo seed, `TN-CC-2026-0001` in live FastAPI creation) referenced consistently by indicators, evidence, website findings, payment findings, risk assessments, all 3 graphs, reports, and audit logs.
2. **Explicit 5-Value Verification Taxonomy:**
   - `Simulated — Unverified`
   - `Pending Officer Review`
   - `Officer Verified (Demo)` *(or server equivalent once officer-verified; keep exact string compatibility with frontend filter dropdowns)*
   - `Needs Review`
   - `Rejected`
3. **Explicit Data Provenance (`DataProvenanceOrigin`):**
   - `SYNTHETIC_DEMO` — Locally generated or seeded synthetic demonstration records (renders `Demo ID` / `Demo Hash` / `Demo Report ID` badges).
   - `SERVER_GENERATED` — Authoritative records created and hashed by the FastAPI + PostgreSQL backend (renders `Server ID` / `Server SHA-256` / `Server Report ID` badges).
4. **Zero Real Victim PII:** No victim name, Aadhaar/PAN, residential address, or full bank account number fields exist in the schema. Complaint narratives undergo redaction checks prior to storage.

---

## 2. Entity-Relationship Overview

```text
officers (1) ──────────< complaints (N) >────────── (1) campaigns
                            │   │   │
        ┌───────────────────┘   │   └────────────────────┐
        ▼                       ▼                        ▼
complaint_indicators    website_investigations   investigation_reports
        │               payment_analyses
        ▼               risk_assessments
   indicators (N)
        │
        ▼ (via evidence_complaints & evidence_indicators)
    evidence (N) ── sha256 (SERVER_GENERATED | SYNTHETIC_DEMO)

campaigns (N) ──< campaign_similarity_edges >── (N) campaigns
intelligence_nodes (5 tiers) ──< intelligence_edges >── intelligence_nodes
officers (1) ──< officer_verifications (append-only)
officers (1) ──< audit_logs (append-only)
```

---

## 3. TypeScript ↔ PostgreSQL Field Mapping

### 3.1 `OfficerProfile` → `officers`
| TypeScript (`investigation-api.ts`) | PostgreSQL Column | Notes |
| --- | --- | --- |
| `id` | `officers.id` | Stable string ID (`off-karthik-r`, etc.) |
| `name` | `officers.name` | Display name (`SI. Karthik R`, `Inspector Divya S`, `Inspector Arjun M`, `SI. Priya N`) |
| `badgeNumber` | `officers.badge_number` | Unique officer badge (`TN-CCW-1042`) |
| `designation` | `officers.designation` | Official rank |
| `role` | `officers.role` | RBAC role enum |
| `unit` / `district` / `email` | `unit`, `district`, `email` | Unique work email |
| `sourceMode` | Computed (`FASTAPI_BACKEND`) | Not stored per row; set by API serializer |
| *(Backend-only)* | `password_hash` | Argon2id hash — NEVER returned in any API response |

### 3.2 `CentralComplaintRecord` → `complaints`
| TypeScript (`investigation-model.ts`) | PostgreSQL Column / Join | Notes |
| --- | --- | --- |
| `id` | `complaints.id` | Primary key |
| `date` | `complaints.reported_date` | Display date string (e.g. `12 Apr 2026`) |
| `district`, `category` | `district`, `category` | Indexed for Dashboard & District Analytics alignment |
| `loss`, `lossNumeric` | `loss_formatted`, `loss_numeric` | `BIGINT` in INR; Dashboard & District Analytics aggregate `SUM(loss_numeric)` |
| `status`, `priority` | `status`, `priority` | Constrained by `CHECK` |
| `assignedTo` | `assigned_to_name` (+ FK `assigned_officer_id`) | Officer attribution |
| `campaignId` | `campaign_id` | FK to `campaigns.id` |
| `narrative`, `intakeChannel` | `narrative`, `intake_channel` | Redacted narrative text |
| `completedSteps` | `completed_steps` (`TEXT[]`) | Subset of the 13 `WorkflowStepId` values |
| `verificationStatus`, `verifiedBy`, `verifiedAt` | `verification_status`, `verified_by_name`, `verified_at` | Updated via `PATCH /api/v1/complaints/{id}/verification` |
| `officerNotes` | `officer_notes` (`JSONB`) | Array of officer notes |
| `websiteFinding` | Latest row from `website_investigations` | Joined/hydrated on read |
| `paymentFindings` | Rows from `payment_analyses` | Joined/hydrated on read |
| `riskAssessment` | Latest row from `risk_assessments` | Joined/hydrated on read |

### 3.3 `CentralIndicatorRecord` → `indicators` + `complaint_indicators`
- `indicators` stores deduplicated indicator records keyed by `(node_type, normalized_value)`.
- The 9 indicator `nodeType` values match the Fraud Network Graph legend: `UPI ID`, `Phone`, `Domain/URL`, `Email`, `Social Handle`, `IP Address`, `Nameserver`, `SSL Certificate`, `Payment Gateway`.
- Additive AI extraction provenance columns (Task 7): `normalized_value`, `original_source_text`, `source_position` (`JSONB {start, end}`), `extraction_method` (`ollama_qwen2.5_3b | regex | hybrid | manual`), `language_detected` (`ta | en | tanglish | mixed`), and `record_origin`.
- `sourceComplaintIds: string[]` is hydrated from `complaint_indicators`.
- `evidenceIds: string[]` is hydrated from `evidence_indicators`.
- Edge strength rule for Fraud Network Graph: `UPI ID`, `Phone`, `Email`, `Domain/URL`, `Social Handle` → `strong` (solid thick edge); `IP Address`, `Nameserver`, `SSL Certificate`, `Payment Gateway` → `weak` (dashed grey infrastructure edge).

### 3.4 `CentralEvidenceRecord` → `evidence` + `evidence_complaints` + `evidence_indicators`
| TypeScript | PostgreSQL Column | Notes |
| --- | --- | --- |
| `id` | `evidence.id` | Server-assigned ID (`EVD-YYYY-NNNNNN`) |
| `type`, `title`, `summary` | `evidence_type`, `title`, `summary` | Artifact metadata |
| `complaintIds` / `indicatorIds` | Join tables | Many-to-many links |
| `sha256` | `evidence.sha256` | Authoritative 64-hex SHA-256 computed by FastAPI |
| `storageReference` | `evidence.storage_reference` | Object storage / immutable vault URI (e.g. `s3://...` or `vault://...`) |
| `custodyStatus` | `custody_status` | `Integrity verified` when `Officer Verified (Demo)`, else `Awaiting review` |
| `verificationStatus` | `verification_status` | Explicit 5-state enum |
| `officer` | `officer_name` (+ FK `officer_id`) | Derived from JWT principal |
| `recordOrigin`, `hashOrigin` | `record_origin`, `hash_origin` | `SERVER_GENERATED` for FastAPI writes; `SYNTHETIC_DEMO` for seeded demo items |

### 3.5 `WebsiteFinding`, `RiskAssessment`, & `GeneratedReportRecord`
- **`website_investigations`:** Stores `investigation_id`, submitted `url`, `final_url`, `http_status`, `screenshot_sha256`, IP/DNS/SSL/redirect metadata, `inspection_status` (`completed | safety_blocked | unavailable | timeout`), `safety_block_reason`, and `record_origin`.
- **`risk_assessments`:** Stores `score` (`0–100`), `level`, `confidence`, `factors` (`JSONB`), `triggered_rules` (`TEXT[]`), `evidence_references` (`TEXT[]`), `disclaimer_label` (`"Investigative Risk Score — Not Fraud Probability"`), and `calculated_at`.
- **`investigation_reports`:** Stores `id`, `complaint_id`, `report_type` (including statutory draft templates **Section 94 BNSS Notice** and **Section 79(3)(b) IT Act Notice** — strictly drafts requiring authorized human & legal review with zero automated sending), `prepared_by_name`, `verification_status`, `generation_status` (`Generated | Draft | Queued | Failed`), `evidence_references` (`TEXT[]`), `risk_score_snapshot` (`JSONB`), `legal_review_status`, `content`, `content_sha256`, and `record_origin`.

### 3.6 Graph & PSI Tables
- **Fraud Network Graph:** Built dynamically from `complaints`, `indicators`, `complaint_indicators`, and `campaigns`.
- **Behavioural Similarity Graph:** Built from `campaigns` and `campaign_similarity_edges` (campaign-to-campaign only; never individual complaints; `timing_evidence` stays `"Unavailable"` unless verified timing data exists).
- **Intelligence Network Graph:** Built from `intelligence_nodes` (L1–L5, with National L5 permanently `disabled = TRUE`), `intelligence_edges`, and `cross_level_indicator_flows`.
