"""Hybrid deterministic regex + local Ollama qwen2.5:3b grounded indicator extraction."""

from __future__ import annotations

import hashlib
import json
import re
from dataclasses import dataclass, field
from typing import Any

import httpx

from app.core.config import get_settings

SUPPORTED_INDICATOR_TYPES = (
    "UPI ID",
    "Phone Number",
    "URL",
    "Domain",
    "Email",
    "Social Handle",
    "Bank Account",
    "Payment Reference",
    "IP Address",
    "Digital Identifier",
)

# In-memory cache keyed by (complaint_id, sha256(narrative))
_EXTRACTION_CACHE: dict[tuple[str, str], "ExtractionResult"] = {}

_URL_RE = re.compile(r"https?://[^\s<>\"'\)\]]+", re.IGNORECASE)
_EMAIL_RE = re.compile(r"\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b")
_UPI_RE = re.compile(r"\b[a-zA-Z0-9._-]{2,64}@[a-zA-Z]{2,24}\b")
_PHONE_RE = re.compile(r"(?:\+91[\s-]?)?[6-9]\d{9}\b")
_IP_RE = re.compile(r"\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b")
_DOMAIN_RE = re.compile(r"\b(?:[a-zA-Z0-9-]+\.)+(?:com|in|org|net|co\.in|xyz|top|info|biz|online|site|app|io)\b", re.IGNORECASE)
_UTR_RE = re.compile(r"\b(?:UTR|TXN|REF)[A-Z0-9-]{6,24}\b", re.IGNORECASE)
_BANK_ACC_RE = re.compile(r"\b(?:A/C|AC|ACCT|Account)\s*(?:No\.?|Number)?\s*[:#-]?\s*(\d{9,18})\b", re.IGNORECASE)
_SOCIAL_RE = re.compile(r"(?<!\S)@[a-zA-Z0-9_.]{3,32}\b")


@dataclass
class ExtractedIndicatorItem:
    indicator_type: str
    original_value: str
    normalized_value: str
    source_text: str
    source_start_position: int | None
    source_end_position: int | None
    extraction_method: str
    confidence: float
    verification_status: str = "Pending Officer Review"


@dataclass
class ExtractionResult:
    complaint_id: str
    narrative_hash: str
    indicators: list[ExtractedIndicatorItem] = field(default_factory=list)
    extraction_method: str = "REGEX_ONLY"
    ai_service_status: str = "unavailable"
    cached: bool = False


def clear_extraction_cache() -> None:
    """Clear in-memory extraction cache (for isolated tests)."""
    _EXTRACTION_CACHE.clear()


def _normalize_value(indicator_type: str, raw: str) -> str:
    val = raw.strip().rstrip(".,;:!?")
    if indicator_type in ("UPI ID", "Email", "Domain", "URL"):
        return val.lower()
    if indicator_type == "Phone Number":
        digits = re.sub(r"\D", "", val)
        if len(digits) == 10:
            return f"+91{digits}"
        if len(digits) == 12 and digits.startswith("91"):
            return f"+{digits}"
        return val
    return val


def _extract_regex(narrative: str) -> list[ExtractedIndicatorItem]:
    items: list[ExtractedIndicatorItem] = []

    for m in _URL_RE.finditer(narrative):
        raw = m.group(0).rstrip(".,;:!?)")
        items.append(
            ExtractedIndicatorItem(
                indicator_type="URL",
                original_value=raw,
                normalized_value=_normalize_value("URL", raw),
                source_text=raw,
                source_start_position=m.start(),
                source_end_position=m.start() + len(raw),
                extraction_method="REGEX_ONLY",
                confidence=0.95,
            )
        )

    for m in _EMAIL_RE.finditer(narrative):
        raw = m.group(0)
        items.append(
            ExtractedIndicatorItem(
                indicator_type="Email",
                original_value=raw,
                normalized_value=_normalize_value("Email", raw),
                source_text=raw,
                source_start_position=m.start(),
                source_end_position=m.end(),
                extraction_method="REGEX_ONLY",
                confidence=0.95,
            )
        )

    email_spans = {(m.start(), m.end()) for m in _EMAIL_RE.finditer(narrative)}
    for m in _UPI_RE.finditer(narrative):
        if any(es <= m.start() and m.end() <= ee for es, ee in email_spans):
            continue
        raw = m.group(0)
        items.append(
            ExtractedIndicatorItem(
                indicator_type="UPI ID",
                original_value=raw,
                normalized_value=_normalize_value("UPI ID", raw),
                source_text=raw,
                source_start_position=m.start(),
                source_end_position=m.end(),
                extraction_method="REGEX_ONLY",
                confidence=0.93,
            )
        )

    for m in _PHONE_RE.finditer(narrative):
        raw = m.group(0)
        items.append(
            ExtractedIndicatorItem(
                indicator_type="Phone Number",
                original_value=raw,
                normalized_value=_normalize_value("Phone Number", raw),
                source_text=raw,
                source_start_position=m.start(),
                source_end_position=m.end(),
                extraction_method="REGEX_ONLY",
                confidence=0.92,
            )
        )

    for m in _IP_RE.finditer(narrative):
        raw = m.group(0)
        items.append(
            ExtractedIndicatorItem(
                indicator_type="IP Address",
                original_value=raw,
                normalized_value=raw,
                source_text=raw,
                source_start_position=m.start(),
                source_end_position=m.end(),
                extraction_method="REGEX_ONLY",
                confidence=0.94,
            )
        )

    for m in _UTR_RE.finditer(narrative):
        raw = m.group(0)
        items.append(
            ExtractedIndicatorItem(
                indicator_type="Payment Reference",
                original_value=raw,
                normalized_value=raw.upper(),
                source_text=raw,
                source_start_position=m.start(),
                source_end_position=m.end(),
                extraction_method="REGEX_ONLY",
                confidence=0.90,
            )
        )

    for m in _BANK_ACC_RE.finditer(narrative):
        raw = m.group(1)
        items.append(
            ExtractedIndicatorItem(
                indicator_type="Bank Account",
                original_value=raw,
                normalized_value=raw,
                source_text=m.group(0),
                source_start_position=m.start(),
                source_end_position=m.end(),
                extraction_method="REGEX_ONLY",
                confidence=0.88,
            )
        )

    for m in _SOCIAL_RE.finditer(narrative):
        raw = m.group(0)
        items.append(
            ExtractedIndicatorItem(
                indicator_type="Social Handle",
                original_value=raw,
                normalized_value=raw.lower(),
                source_text=raw,
                source_start_position=m.start(),
                source_end_position=m.end(),
                extraction_method="REGEX_ONLY",
                confidence=0.85,
            )
        )

    for m in _DOMAIN_RE.finditer(narrative):
        raw = m.group(0)
        items.append(
            ExtractedIndicatorItem(
                indicator_type="Domain",
                original_value=raw,
                normalized_value=_normalize_value("Domain", raw),
                source_text=raw,
                source_start_position=m.start(),
                source_end_position=m.end(),
                extraction_method="REGEX_ONLY",
                confidence=0.86,
            )
        )

    return items


def _call_ollama(narrative: str) -> tuple[list[dict[str, Any]], str]:
    """Call local Ollama qwen2.5:3b API. Returns (raw_items, ai_service_status)."""
    settings = get_settings()
    prompt = (
        "Extract cybercrime indicators (UPI ID, Phone Number, URL, Domain, Email, "
        "Social Handle, Bank Account, Payment Reference, IP Address, Digital Identifier) "
        "from the following complaint narrative (which may be in English, Tamil, or Tanglish). "
        "Return ONLY a JSON object with key 'indicators' containing a list of objects with keys: "
        "'type', 'value', 'source_text', 'confidence' (0.0 to 1.0). "
        "Do NOT invent any value not explicitly present in the narrative.\n\n"
        f"Narrative:\n{narrative}"
    )
    try:
        with httpx.Client(timeout=settings.ollama_timeout_seconds) as client:
            resp = client.post(
                f"{settings.ollama_base_url.rstrip('/')}/api/generate",
                json={
                    "model": settings.ollama_model,
                    "prompt": prompt,
                    "format": "json",
                    "stream": False,
                },
            )
            resp.raise_for_status()
            body = resp.json()
            raw_response = body.get("response", "{}")
            parsed = json.loads(raw_response)
            if not isinstance(parsed, dict) or not isinstance(parsed.get("indicators"), list):
                return [], "invalid_output"
            return parsed["indicators"], "available"
    except Exception:
        return [], "unavailable"


def _ground_llm_items(
    narrative: str,
    raw_items: list[dict[str, Any]],
) -> list[ExtractedIndicatorItem]:
    """Verify every LLM-extracted indicator against the exact source narrative."""
    grounded: list[ExtractedIndicatorItem] = []
    for entry in raw_items:
        if not isinstance(entry, dict):
            continue
        ind_type = str(entry.get("type", "")).strip()
        val = str(entry.get("value", "")).strip()
        src = str(entry.get("source_text", val)).strip()
        if not ind_type or not val or ind_type not in SUPPORTED_INDICATOR_TYPES:
            continue
        # Grounding gate: exact substring must exist in narrative
        idx = narrative.find(val)
        if idx == -1:
            continue
        if src and src not in narrative:
            src = val
        try:
            conf = float(entry.get("confidence", 0.8))
        except (TypeError, ValueError):
            conf = 0.8
        conf = max(0.0, min(1.0, conf))
        grounded.append(
            ExtractedIndicatorItem(
                indicator_type=ind_type,
                original_value=val,
                normalized_value=_normalize_value(ind_type, val),
                source_text=src or val,
                source_start_position=idx,
                source_end_position=idx + len(val),
                extraction_method="OLLAMA_AI",
                confidence=conf,
            )
        )
    return grounded


def extract_indicators_hybrid(
    complaint_id: str,
    narrative: str,
    *,
    use_cache: bool = True,
) -> ExtractionResult:
    """Run hybrid regex + Ollama qwen2.5:3b grounded extraction with caching."""
    narrative_hash = hashlib.sha256(narrative.encode("utf-8")).hexdigest()
    cache_key = (complaint_id, narrative_hash)
    if use_cache and cache_key in _EXTRACTION_CACHE:
        cached_res = _EXTRACTION_CACHE[cache_key]
        return ExtractionResult(
            complaint_id=cached_res.complaint_id,
            narrative_hash=cached_res.narrative_hash,
            indicators=cached_res.indicators,
            extraction_method=cached_res.extraction_method,
            ai_service_status=cached_res.ai_service_status,
            cached=True,
        )

    regex_items = _extract_regex(narrative)
    llm_raw, ai_status = _call_ollama(narrative)
    llm_items = _ground_llm_items(narrative, llm_raw) if ai_status == "available" else []

    # Deduplicate by (indicator_type, normalized_value), preferring OLLAMA_AI or higher confidence
    dedup: dict[tuple[str, str], ExtractedIndicatorItem] = {}
    for item in regex_items + llm_items:
        key = (item.indicator_type, item.normalized_value)
        if key not in dedup:
            dedup[key] = item
        elif item.extraction_method == "OLLAMA_AI":
            # Cross-validated by both regex and Ollama
            dedup[key].confidence = max(dedup[key].confidence, item.confidence)

    method = "OLLAMA_AI" if ai_status == "available" else "REGEX_ONLY"
    result = ExtractionResult(
        complaint_id=complaint_id,
        narrative_hash=narrative_hash,
        indicators=list(dedup.values()),
        extraction_method=method,
        ai_service_status=ai_status,
        cached=False,
    )
    _EXTRACTION_CACHE[cache_key] = result
    return result
