# CYBER SENTINEL AI — AI Indicator Extraction Specification (Ollama `qwen2.5:3b`)

This document defines the hybrid deterministic + local LLM extraction pipeline invoked during `POST /api/v1/complaints/validate` (extraction preview) and `POST /api/v1/complaints` (persisted indicator extraction, queryable via `GET /api/v1/indicators`) across **English**, **Tamil (Unicode)**, and **Tanglish (Romanized code-switched Tamil)** complaint narratives.

---

## 1. Architecture Principle: Hybrid Extraction with Zero Fabrication

Cyber Sentinel AI never relies solely on unconstrained LLM output to invent forensic leads. Extraction operates as a **two-stage verified pipeline**:

1. **Stage 1 — Deterministic Pattern Extractor (Always Runs)**:
   - High-precision regex and structural parsers extract exact verbatim substrings from `complaint.narrative`:
     - URLs & Domains (`https://...`, obfuscated `hxxp://`, bare domains with known TLDs)
     - UPI Handles (`[a-zA-Z0-9.\-_]{2,64}@[a-zA-Z]{2,32}` filtered against email domains using known PSP handle suffixes such as `@okaxis`, `@okicici`, `@oksbi`, `@okhdfcbank`, `@ybl`, `@ibl`, `@axl`, `@paytm`, `@upi`, `@icici`, `@hdfcbank`, `@sbi`, `@axisbank`, `@kotak`, `@federal`, `@barodampay`, `@demo`)
     - Phone Numbers (Indian mobile `+91`, `0`, or 10-digit `[6-9]\d{9}`, plus masked demo numbers like `+91-98XXX-11420`)
     - Email Addresses (RFC-like local@domain with valid TLD, excluding UPI handles)
     - Social Media / Messaging Handles (`@handle`, `t.me/...`, `wa.me/...`, Telegram/WhatsApp/Instagram/Facebook references)
     - Bank Account / IFSC / UTR / Transaction IDs (`[A-Z]{4}0[A-Z0-9]{6}`, `UTR\d+`, `TXN...`)
     - Cryptocurrency Wallet Addresses (BTC/ETH/TRC20 patterns if present)
2. **Stage 2 — Local Ollama `qwen2.5:3b` Contextual Extractor (Enrichment & Multilingual Parsing)**:
   - Parses messy Tamil, English, and Tanglish phrasing where indicators are split across spaces, written with colloquial labels, or embedded in conversational fraud descriptions.
   - Identifies:
     - Obfuscated/spaced handles or domains mentioned in Tamil/Tanglish context
     - Fraud modus operandi tags (e.g., `WhatsApp Task Scam`, `Fake KYC Link`, `Telegram Trading Group`, `Digital Arrest Call`)
     - Platform attribution (`WhatsApp`, `Telegram`, `Instagram`, `Web`, `PhonePe`, `GPay`)
     - Currency amount mentions in Tamil/Tanglish (e.g., `"₹2.45 lakh"`, `"ரூ. 45,000"`, `"2 latcham anupinen"`)
3. **Stage 3 — Grounded Verification Gate (Anti-Hallucination Check)**:
   - Every candidate indicator returned by `qwen2.5:3b` **MUST** pass a substring/normalized-token grounding check against the original complaint narrative (allowing minor normalization such as removing spaces around `@` or `.`, or de-fang `hxxp` -> `http`).
   - Any LLM output that cannot be grounded in the source text is **discarded** and logged as `extraction.dropped_ungrounded`.
   - All extracted indicators are persisted with `verification_status = "Simulated — Unverified"` (or `"Pending Officer Review"` when flagged for officer sign-off) and never auto-verified.

---

## 2. Ollama Runtime Configuration

| Environment Variable | Default / Example | Purpose |
| --- | --- | --- |
| `OLLAMA_BASE_URL` | `http://ollama:11434` | Local Ollama HTTP endpoint (never exposed publicly) |
| `OLLAMA_MODEL` | `qwen2.5:3b` | Exact local model tag |
| `OLLAMA_TIMEOUT_SECONDS` | `20` | Hard per-request timeout |
| `OLLAMA_TEMPERATURE` | `0.0` | Deterministic extraction |
| `OLLAMA_NUM_CTX` | `4096` | Context window sufficient for full complaint narratives |

### Ollama API Request Contract
Call `POST {OLLAMA_BASE_URL}/api/chat` with `stream: false` and `format` set to a strict JSON Schema (supported natively by Ollama structured outputs):

```json
{
  "model": "qwen2.5:3b",
  "stream": false,
  "options": {
    "temperature": 0.0,
    "top_p": 0.1,
    "num_ctx": 4096
  },
  "format": {
    "type": "object",
    "properties": {
      "detected_language": { "type": "string", "enum": ["en", "ta", "tanglish", "mixed"] },
      "indicators": {
        "type": "array",
        "items": {
          "type": "object",
          "properties": {
            "node_type": {
              "type": "string",
              "enum": ["UPI ID", "Phone", "Domain/URL", "Social Handle", "Email", "Bank Account", "Payment Gateway"]
            },
            "raw_span": { "type": "string" },
            "normalized_value": { "type": "string" },
            "platform_tag": { "type": ["string", "null"] },
            "confidence": { "type": "number", "minimum": 0, "maximum": 100 }
          },
          "required": ["node_type", "raw_span", "normalized_value", "confidence"]
        }
      },
      "fraud_pattern_tags": {
        "type": "array",
        "items": { "type": "string" }
      }
    },
    "required": ["detected_language", "indicators", "fraud_pattern_tags"]
  },
  "messages": [
    { "role": "system", "content": "<SYSTEM_PROMPT>" },
    { "role": "user", "content": "<PII_SAFE_NARRATIVE>" }
  ]
}
```

---

## 3. Multilingual Handling: English, Tamil & Tanglish

The prompt and pre-normalizer must explicitly handle all three linguistic modes common in Tamil Nadu cybercrime complaints:

### 3.1 English Examples
- `"Victim transferred Rs. 1,85,000 to upi id fastpay.demo@okaxis after clicking https://kyc-update-tn.example/verify sent by @trade_mentor_demo."`

### 3.2 Tamil (Unicode) Examples
- `"வாட்ஸ்அப் குழுவில் @gold_profit_tn என்ற கணக்கிலிருந்து அனுப்பிய https://tn-profit-hub.example இணைப்பை அழுத்தி, quickpay99@ybl என்ற UPI முகவரிக்கு ரூ. 65,000 அனுப்பினேன்."`
- Normalize Tamil Unicode (NFC) and Tamil numerals (`௦`–`௯`) before regex matching.
- Recognize Tamil cue phrases: `UPI முகவரி` (UPI address), `இணைப்பு` / `லிங்க்` (link), `தொலைபேசி எண்` (phone number), `வங்கி கணக்கு` (bank account), `வாட்ஸ்அப்` (WhatsApp), `டெலிகிராம்` (Telegram).

### 3.3 Tanglish (Code-Switched Romanized Tamil) Examples
- `"Telegram la @vip_task_desk message panni, link click panna sonnanga: hxxps://earn-daily-portal[.]example. Apram naan paisa anupinen UPI id merchant.desk@okicici ku, phone number +91-98400-00112 la call panni KYC update panna sonnanga."`
- Recognize Tanglish cue phrases: `paisa anupinen` (sent money), `UPI id ku send pannen`, `link click panni`, `call panni`, `group la add pannanga`, `account number koduthanga`, `OTP ketanga`.
- Strip Tanglish case suffixes attached to handles/URLs during normalization (e.g., `merchant@okicici-ku` -> `merchant@okicici`, trailing punctuation `,`, `.`, `)`).

---

## 4. PII Redaction Before LLM Prompting

Before sending narrative text to Ollama (even locally):
- Mask victim personal names, Aadhaar numbers (`\b\d{4}\s?\d{4}\s?\d{4}\b`), PAN numbers (`[A-Z]{5}\d{4}[A-Z]`), and residential street addresses with tokens (`[REDACTED_AADHAAR]`, `[REDACTED_PAN]`, `[REDACTED_VICTIM_NAME]`).
- Preserve suspected fraudster indicators (URLs, domains, UPI IDs, suspect phone numbers, social handles, emails) needed for extraction.
- Never log raw unredacted narratives into application debug logs.

---

## 5. Deduplication, Provenance & Graceful Fallback

### Deduplication & Canonicalization
- Canonicalize extracted values before DB upsert:
  - `Domain/URL`: lowercase scheme + host, strip trailing slash, remove tracking query params (`utm_*`), reject non-http(s) schemes.
  - `UPI ID` / `Email` / `Social Handle`: trim and lowercase.
  - `Phone`: normalize separators while preserving synthetic masked tokens in demo datasets.
- Upsert into `indicators` keyed by `(node_type, normalized_value)` and link to the complaint via `complaint_indicators(complaint_id, indicator_id)`.
- Increment `source_complaint_ids` / complaint count dynamically across all complaints referencing the same indicator so the **Fraud Network Graph** automatically links related cases.

### Confidence Calculation
- Matched by **both** deterministic regex AND Ollama `qwen2.5:3b`: confidence `90%–98%` (formatted as `"94%"` in API response).
- Matched by deterministic regex only: confidence `82%–92%`.
- Matched by Ollama only (and grounded in narrative text): confidence `68%–80%`, tagged `extraction_method = "ollama_grounded"`.

### Fallback When Ollama Is Unavailable
- If Ollama times out or is unreachable (`ConnectError` / `TimeoutException`):
  - **Do NOT crash the complaint intake workflow.**
  - Run Stage 1 deterministic extraction, persist grounded indicators, include `extraction_engine: "regex_fallback"` in audit metadata, and surface a non-blocking warning note in logs.
  - Never fabricate placeholder indicators.

---

## 6. Sample Request & Response JSON (Tamil / English / Tanglish)

### Sample Request (`POST /api/v1/complaints/validate`)
```json
{
  "district": "Coimbatore",
  "category": "Investment scam",
  "lossNumeric": 185000,
  "narrative": "Telegram la @vip_task_desk message panni https://tn-profit-hub.example link click panna sonnanga. Apram quickpay99@ybl என்ற UPI முகவரிக்கு ₹1,85,000 anupinen; +91 98400 00112 call pannanga."
}
```

### Sample Response (`200 OK` — Grounded Indicators with Source Positions)
```json
{
  "valid": true,
  "checkedFields": [
    "Unique Complaint ID reserved",
    "District & category normalized",
    "Privacy-safe victim redaction checked",
    "Hybrid Regex + Ollama qwen2.5:3b extraction complete"
  ],
  "warnings": [],
  "extractedPreview": [
    {
      "value": "@vip_task_desk",
      "normalizedValue": "@vip_task_desk",
      "originalSourceText": "@vip_task_desk",
      "sourcePosition": { "start": 12, "end": 26 },
      "nodeType": "Social Handle",
      "extractionMethod": "hybrid",
      "confidence": "High"
    },
    {
      "value": "https://tn-profit-hub.example",
      "normalizedValue": "tn-profit-hub.example",
      "originalSourceText": "https://tn-profit-hub.example",
      "sourcePosition": { "start": 41, "end": 70 },
      "nodeType": "Domain/URL",
      "extractionMethod": "hybrid",
      "confidence": "High"
    },
    {
      "value": "quickpay99@ybl",
      "normalizedValue": "quickpay99@ybl",
      "originalSourceText": "quickpay99@ybl",
      "sourcePosition": { "start": 103, "end": 117 },
      "nodeType": "UPI ID",
      "extractionMethod": "hybrid",
      "confidence": "High"
    },
    {
      "value": "+91 98400 00112",
      "normalizedValue": "+919840000112",
      "originalSourceText": "+91 98400 00112",
      "sourcePosition": { "start": 157, "end": 172 },
      "nodeType": "Phone",
      "extractionMethod": "regex",
      "confidence": "High"
    }
  ]
}
```

### Persisted Indicator Contract (`GET /api/v1/indicators?complaint_id=CC-2026-0901`)
```json
{
  "items": [
    {
      "id": "IND-2026-0014",
      "value": "quickpay99@ybl",
      "normalizedValue": "quickpay99@ybl",
      "originalSourceText": "quickpay99@ybl",
      "sourcePosition": { "start": 103, "end": 117 },
      "extractionMethod": "hybrid",
      "languageDetected": "mixed",
      "nodeType": "UPI ID",
      "sourceComplaintIds": ["CC-2026-0901"],
      "campaignId": "CL-103",
      "risk": "High",
      "confidence": "High",
      "status": "Extracted — Unverified",
      "verificationStatus": "Pending Officer Review",
      "firstObserved": "20 Apr 2026, 10:15 AM",
      "lastObserved": "20 Apr 2026, 10:15 AM",
      "note": "Grounded in mixed Tamil/Tanglish narrative via regex + Ollama qwen2.5:3b.",
      "evidenceIds": [],
      "recordOrigin": "SERVER_GENERATED"
    }
  ],
  "total": 1,
  "limit": 50,
  "offset": 0
}
```

