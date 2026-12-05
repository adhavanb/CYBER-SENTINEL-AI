# CYBER SENTINEL AI — Provisional Risk Scoring Engine Specification

This document specifies the deterministic, evidence-backed risk scoring engine for `POST /api/v1/complaints/{id}/risk-score` so that backend assessments match the exact scoring contract and UI expectations of the React frontend (`src/lib/investigation-api.ts` and Risk Assessment screen).

---

## 1. Investigative Safeguard & Legal Standing

- Every computed risk score is strictly a **provisional investigative prioritization lead**.
- It is **never** a legal finding, proof of guilt, or automated criminal attribution.
- Every contributing factor must cite a concrete `evidenceSource` (e.g., Evidence ID, Website Investigation domain, or Complaint intake record) and carry a confidence tier (`High`, `Medium`, `Low`).
- The `origin` field reflects the complaint's current verification standing (`"Officer Verified (Demo)"` only after explicit officer sign-off; otherwise `"Simulated — Unverified"` or `"Pending Officer Review"`).

---

## 2. Deterministic Scoring Formula

Given a target `complaint`, its linked `indicators` (via `complaint_indicators`), linked `evidence` (via `evidence_complaints`), and latest `website_investigations` record:

### 2.1 Derived Signals
1. `linked_indicators`: all indicators attached to `complaint.id`.
2. `max_overlap`: maximum number of complaints referencing any single linked indicator (`max(1, max(ind.source_complaint_count))`).
3. `has_high_upi_or_phone`: `True` if any linked indicator has `node_type IN ("UPI ID", "Phone")` AND `source_complaint_count > 1`.
4. `has_website`: `True` if a `website_investigations` row exists for the complaint OR any linked indicator has `node_type == "Domain/URL"`.
5. `verified_evidence_count`: count of linked `evidence` rows with `verification_status == "Officer Verified (Demo)"`.
6. `loss_numeric`: reported monetary loss in INR (`complaints.loss_numeric`).

### 2.2 Component & Composite Scores (Clamped `[0, 95]`)
> Scores are intentionally capped at `95` (never `100`) to reflect inherent investigative uncertainty prior to judicial/forensic adjudication.

```python
payment_risk = min(95, (68 if has_high_upi_or_phone else 44) + max_overlap * 4)

# Website risk incorporates sandbox signals when available
website_base = 76 if has_website else 42
if website_finding and len(website_finding.risk_signals) >= 3:
    website_risk = min(95, website_base + 8)
else:
    website_risk = website_base

composite_score = min(
    95,
    round(
        payment_risk * 0.55
        + website_risk * 0.30
        + min(15, len(linked_indicators) * 4)
    ),
)

confidence_pct = min(
    92,
    54 + verified_evidence_count * 10 + (12 if has_high_upi_or_phone else 0),
)
```

### 2.3 Risk Category Thresholds
| `compositeScore` Range | `category` |
| --- | --- |
| `>= 70` | `"Elevated"` |
| `45` to `69` | `"Moderate"` |
| `< 45` | `"Low"` |

---

## 3. Factor Breakdown Contract (`factors[]`)

Return an ordered list of evidence-backed factors matching `RiskAssessment.factors`:

1. **Cross-Complaint Indicator Reuse Factor**:
   - `label`: `"Cross-complaint indicator reuse (max {max_overlap} case{'' if max_overlap == 1 else 's'})"`
   - `score`: `payment_risk`
   - `severity`: `"High"` if `payment_risk >= 75` else `"Medium"` if `payment_risk >= 50` else `"Low"`
   - `evidenceSource`: `"{first_evidence.id} · {first_evidence.type}"` if evidence exists else `"Pending evidence annexure"`
   - `confidence`: `"High"` if `has_high_upi_or_phone` else `"Medium"`
2. **Website / Domain Infrastructure Factor**:
   - `label`: `"Suspicious website / domain infrastructure signals"` if `has_website` else `"No website capture submitted yet"`
   - `score`: `website_risk`
   - `severity`: `"High"` if `website_risk >= 80` else `"Medium"` if `has_website` else `"Low"`
   - `evidenceSource`: `"{website_finding.domain} · Sandbox capture"` if `website_finding` else `"Website step pending"`
   - `confidence`: `"Medium"` if `has_website` else `"Low"`
3. **Reported Loss Tier Factor**:
   - `score`: `80` if `loss_numeric >= 200_000` else `60` if `loss_numeric >= 50_000` else `35`
   - `severity`: `"High"` if `loss_numeric >= 200_000` else `"Medium"` if `loss_numeric >= 50_000` else `"Low"`
   - `label`: `"Reported loss tier ({formatted_inr})"`
   - `evidenceSource`: `"{complaint.id} · Complaint intake"`
   - `confidence`: `"Medium"`

---

## 4. Persistence & Response Schema

Every invocation inserts a timestamped snapshot into `risk_assessments` (preserving historical score evolution as indicators/evidence are added) and writes an `audit_logs` record (`action = "risk.computed"`).

### Response JSON (`200 OK`)
```json
{
  "compositeScore": 79,
  "websiteRisk": 76,
  "paymentRisk": 80,
  "confidencePct": 76,
  "category": "Elevated",
  "factors": [
    {
      "label": "Cross-complaint indicator reuse (max 3 cases)",
      "score": 80,
      "severity": "High",
      "evidenceSource": "EVD-DEMO-140 · Payment slip",
      "confidence": "High"
    },
    {
      "label": "Suspicious website / domain infrastructure signals",
      "score": 76,
      "severity": "Medium",
      "evidenceSource": "tn-kyc-update.example · Sandbox capture",
      "confidence": "Medium"
    },
    {
      "label": "Reported loss tier (₹2,45,000)",
      "score": 80,
      "severity": "High",
      "evidenceSource": "DEMO-CC-0481 · Complaint intake",
      "confidence": "Medium"
    }
  ],
  "computedAt": "2026-01-15 10:35 IST",
  "origin": "Pending Officer Review"
}
```
