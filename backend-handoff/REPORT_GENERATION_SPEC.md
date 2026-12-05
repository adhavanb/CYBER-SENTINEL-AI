# CYBER SENTINEL AI — Report & Legal Notice Draft Generation Specification

This document specifies server-side report compilation, template schemas (including the **Section 94 BNSS Notice** template), server Report ID assignment, SHA-256 content hashing, and export formatting for `POST /api/v1/reports/generate` and `GET /api/v1/reports`.

---

## 1. Supported Report & Notice Templates (6 Exact Values)

The frontend Report Template selector sends one of these **exact 6 strings** in `report_type` (`POST /api/v1/reports/generate`):

| # | `report_type` Exact String | Primary Purpose |
| --- | --- | --- |
| 1 | `"Investigation report"` | Full case dossier combining complaint summary, indicators, website analysis, payment analysis, risk assessment, 3-graph relationship summaries, and evidence inventory. |
| 2 | `"Website analysis report"` | Focused technical snapshot report for inspected domains, HTTP redirect chains, DNS/NS/RDAP, SSL/TLS, and sandbox risk signals. |
| 3 | `"Payment analysis report"` | Structured compilation of UPI IDs, bank/payment gateway references, repeated cross-complaint reuse counts, and reported losses. |
| 4 | `"Evidence custody summary"` | Chain-of-custody inventory listing every linked Evidence ID, artifact type, server SHA-256 hash, custody status, and officer verification standing. |
| 5 | `"Draft preservation notice"` | General intermediary data-preservation and **Section 79(3)(b) IT Act, 2000** unlawful-content notice draft requesting retention/review pending formal authorized legal process (draft only — never auto-sent). |
| 6 | `"Section 94 BNSS Notice"` | Statutory requisition draft under **Section 94 of the Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023** to produce/preserve digital records from online platforms, registrars, or payment intermediaries (draft only — never auto-sent). |

> **Mandatory Legal Safeguard**: Both **Section 79(3)(b) IT Act** notices and **Section 94 BNSS** notices MUST remain **drafts** with `legalReviewStatus = "Draft — Requires Authorized Human & Legal Review"`. Cyber Sentinel AI must **never** implement automated email/API dispatch of legal notices to intermediaries.

Reject unknown `report_type` values with HTTP `422 Unprocessable Entity`.

---

## 2. Server-Generated Metadata & Status Lifecycle

Every generated report is persisted in `investigation_reports` with:

- **Report ID**: Server-generated format `RPT-YYYY-NNNN` (e.g., `RPT-2026-0042`).
- **`recordOrigin`**: `"SERVER_GENERATED"`.
- **`generationStatus`**: `"Generated"` (enum: `"Generated" | "Draft" | "Queued" | "Failed"`).
- **`contentSha256`**: Server-computed `hashlib.sha256(content.encode("utf-8")).hexdigest()` stored in `investigation_reports.content_sha256` for tamper detection.
- **`generatedByOfficerId`**: Resolved strictly from the authenticated officer's JWT `sub` claim.
- **`verificationStanding`**: Snapshot of `complaint.verification_status` at generation time.

> **Unverified Draft Safeguard**: If `complaint.verification_status != "Officer Verified (Demo)"` (or if targeted indicators are unverified), the backend **MUST** embed a prominent header banner stating that the document is an **UNVERIFIED DRAFT REQUIRING SUPERVISORY OFFICER REVIEW** and must never claim live statutory dispatch.

---

## 3. Section 94 BNSS Notice Template Structure (Mandatory Sections)

When `report_type == "Section 94 BNSS Notice"`, the compiler must assemble all **7 structured sections** matching the React frontend contract in `src/lib/investigation-api.ts`:

### Section 1 — Statutory Reference & Notice Metadata
- `Notice Reference ID`: server-generated `RPT-YYYY-NNNN`
- `Statutory Reference`: `Section 94 of the Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023 — Summons / Written Order to produce document, electronic communication, or digital record necessary for investigation`
- `Date`: server timestamp (IST / ISO-8601)
- `Complaint Reference`: `complaint.id`, recorded date, district, category
- `Campaign Cluster` & `Reported Loss`
- `Case Verification Standing`: verified officer + timestamp, or explicit warning that officer verification is required prior to formal issuance

### Section 2 — Recipient Platform / Intermediary (Auto-Derived from Linked Indicators)
Derive recipient blocks automatically from linked website findings and indicators:
- Domain/URL or Nameserver -> `Grievance / Nodal Officer — Web Hosting & Domain Intermediary ({registrar})`
- Social Handle -> `Grievance / Nodal Officer — {platformTag or "Social Media"} Intermediary`
- UPI ID / Payment Gateway -> `Nodal Officer — Payment Service Provider / UPI Intermediary`
- Email -> `Nodal Officer — Electronic Mail Service Intermediary`
- Fallback if none linked -> `Grievance / Nodal Officer — Concerned Online Platform / Intermediary`
- Explicit service mode notice: `Authorised Law Enforcement Official Channel Only (Draft — Not Dispatched)`

### Section 3 — Verified URL / Handle & Digital Identifiers
- `Primary Verified URL / Handle`: prefer first indicator with `verification_status == "Officer Verified (Demo)"` across `Domain/URL`, `Social Handle`, `UPI ID`, `Phone`, `Email`; fall back to `websiteFinding.url`, then first unverified candidate, or `"Pending indicator extraction / officer verification"`.
- Itemized list of all website URLs and digital handles with `[NodeType · Platform]`, `Standing`, and `Confidence`.

### Section 4 — Requisition Under Section 94 BNSS, 2023
Standardized statutory requisition scope covering:
1. Subscriber registration details, linked mobile/email metadata, and KYC particulars;
2. Access logs, creation timestamps, login IP addresses with port/UTC timestamps, and linked account/device identifiers;
3. Associated transaction, payout, or gateway settlement references where applicable;
4. Preservation of relevant electronic communications and audit logs against deletion pending formal proceedings.

### Section 5 — Supporting Evidence Inventory
- Lists every linked `evidence` record with `id`, `type`, `title`, `custodyStatus`, `verificationStatus`, and server `sha256`.

### Section 6 — Issuing Officer Details
- `Officer Name` (derived from authenticated officer / verified officer)
- `Designation` (`Inspector of Police` / `Sub-Inspector of Police` / `Head Constable`, Cyber Crime Wing, Tamil Nadu Police)
- `Unit / Station` (`{complaint.district} District Cyber Crime Police Station`)
- `Date` & `Authorisation Standing`

### Section 7 — Investigation Limitations & Officer Safeguard
- Explicit non-dispatch disclaimer: draft for officer review and editing only; no live NCRP integration, automated takedown, or electronic service executed by Cyber Sentinel AI; supervisory approval and official law enforcement channels remain mandatory.

---

## 4. Standard Investigation Report Structure (Templates 1–5)

Templates 1–5 compile from live PostgreSQL relations with these core sections (tailoring emphasis per `report_type`):
1. Complaint Information & Verification Standing (`Report ID`, `Complaint ID`, `District`, `Category`, `Loss`, `Campaign ID`, `Verification Status`)
2. Case Summary (redacted narrative)
3. Extracted Digital Indicators (linked via `complaint_indicators`)
4. Website Analysis (from `website_investigations`)
5. Payment Analysis (from `payment_analyses`)
6. Provisional Risk Score & Factor Breakdown (from latest `risk_assessments`)
7. Intelligence Graph Summaries (Fraud Network, Behavioural Similarity, Regional Intelligence Network)
8. Evidence Custody Inventory (with server SHA-256 digests)
9. Investigation Limitations & Officer Safeguard

---

## 5. API Response Contract (`POST /api/v1/reports/generate`)

```json
{
  "id": "RPT-2026-0042",
  "complaintId": "DEMO-CC-0481",
  "reportType": "Section 94 BNSS Notice",
  "createdAt": "2026-01-15 11:05 IST",
  "preparedBy": "SI. Karthik R",
  "verificationStatus": "Pending Officer Review",
  "content": "SECTION 94 BNSS NOTICE — ...",
  "evidenceReferences": ["EVD-2026-000140", "EVD-2026-000142"],
  "riskScoreSnapshot": 84,
  "legalReviewStatus": "Draft — Requires Authorized Human & Legal Review",
  "contentSha256": "8a4f...e19c",
  "recordOrigin": "SERVER_GENERATED",
  "generationStatus": "Generated"
}
```

### Optional Future Binary Exports
- Plain-text download is already handled client-side from `content`.
- If adding server-side PDF/DOCX downloads later, expose `GET /api/v1/reports/{id}/download?format=pdf|docx` using `WeasyPrint` or `python-docx` without breaking the primary JSON `content` field expected by the React frontend.
