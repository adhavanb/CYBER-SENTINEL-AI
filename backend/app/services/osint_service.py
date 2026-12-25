"""Local SpiderFoot OSINT enrichment service (passive, no-API-key allowlist only)."""

from __future__ import annotations

import json
import os
import re
import socket
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from typing import Any

IST = timezone(timedelta(hours=5, minutes=30))

# Strict allowlist of 30 verified passive, no-API-key SpiderFoot modules.
# Excluded (requires API key): sfp_certspotter, sfp_socialprofiles, sfp_ipinfo.
# Excluded (active/brute-force/borderline): sfp_dnscommonsrv, sfp_dnsneighbor.
# Forbidden: port scanning, brute force, vuln scanning, zone transfer, credential/form submission.
ALLOWED_PASSIVE_MODULES: tuple[str, ...] = (
    "sfp_dnsresolve",
    "sfp_dnsraw",
    "sfp_whois",
    "sfp_reversewhois",
    "sfp_crt",
    "sfp_sslcert",
    "sfp_dnsdumpster",
    "sfp_sublist3r",
    "sfp_hackertarget",
    "sfp_threatcrowd",
    "sfp_robtex",
    "sfp_urlscan",
    "sfp_archiveorg",
    "sfp_bgpview",
    "sfp_arin",
    "sfp_ripe",
    "sfp_abusech",
    "sfp_phishstats",
    "sfp_openphish",
    "sfp_spamhaus",
    "sfp_surbl",
    "sfp_botvrij",
    "sfp_threatminer",
    "sfp_mnemonic",
    "sfp_webanalytics",
    "sfp_webserver",
    "sfp_emailformat",
    "sfp_accounts",
    "sfp_hosting",
    "sfp_similar",
)

DEMO_SUFFIXES = (".invalid", ".test", ".localhost")
DEMO_DOMAINS = ("example.com", "example.net", "example.org")

_OSINT_CACHE: dict[str, dict[str, Any]] = {}
_OSINT_QUEUE: list[dict[str, Any]] = []
_QUEUE_LOCK = threading.Lock()
_WORKER_STARTED = False


def _ist_now() -> str:
    return datetime.now(IST).strftime("%d %b %Y, %I:%M %p IST")


def _normalize_domain(raw: str) -> str:
    text = (raw or "").strip().lower()
    if not text:
        return ""
    if "://" in text:
        parsed = urllib.parse.urlparse(text)
        host = parsed.hostname or ""
    else:
        host = text.split("/")[0].split(":")[0]
    return host.strip().strip(".")


def is_demo_domain(domain: str) -> bool:
    if not domain:
        return True
    if any(domain.endswith(sfx) for sfx in DEMO_SUFFIXES):
        return True
    if any(domain == d or domain.endswith(f".{d}") for d in DEMO_DOMAINS):
        return True
    return False


def get_spiderfoot_url() -> str:
    url = os.environ.get("SPIDERFOOT_URL", "http://127.0.0.1:5001").strip().rstrip("/")
    parsed = urllib.parse.urlparse(url)
    # Safety: never allow non-loopback SpiderFoot target unless explicitly configured
    if parsed.hostname not in ("127.0.0.1", "localhost", "::1"):
        return "http://127.0.0.1:5001"
    return url


def check_spiderfoot_status(timeout_s: float = 2.0) -> dict[str, Any]:
    base_url = get_spiderfoot_url()
    try:
        req = urllib.request.Request(f"{base_url}/", method="GET")
        with urllib.request.urlopen(req, timeout=timeout_s) as resp:
            available = resp.status in (200, 302)
            return {
                "available": available,
                "url": base_url,
                "version": "SpiderFoot (local)",
                "allowedModules": list(ALLOWED_PASSIVE_MODULES),
            }
    except Exception:  # noqa: BLE001
        return {
            "available": False,
            "url": base_url,
            "version": None,
            "allowedModules": list(ALLOWED_PASSIVE_MODULES),
        }


def _empty_result(domain: str, status: str, message: str, *, cached: bool = False) -> dict[str, Any]:
    return {
        "domain": domain,
        "status": status,
        "message": message,
        "cached": cached,
        "partial": status == "partial",
        "source": "OSINT (SpiderFoot)",
        "scannedAt": _ist_now(),
        "modulesUsed": list(ALLOWED_PASSIVE_MODULES),
        "domainAgeDays": None,
        "creationDate": "Unavailable",
        "registrar": "Unavailable",
        "nameservers": [],
        "mxRecords": [],
        "txtRecords": [],
        "ipAddresses": [],
        "country": "Unavailable",
        "asn": "Unavailable",
        "subdomains": [],
        "relatedDomains": [],
        "similarDomains": [],
        "coHostedSites": [],
        "socialAccounts": [],
        "webServer": "Unavailable",
        "analyticsIds": [],
        "emails": [],
        "phones": [],
        "blacklistHits": [],
        "sslDetails": "Unavailable",
        "disclaimer": (
            "Public passive OSINT leads only. Not proof of fraud, ownership, or identity. "
            "Requires independent officer verification before any action."
        ),
    }


def _extract_from_sf_events(domain: str, events: list[list[Any]]) -> dict[str, Any]:
    """Parse SpiderFoot scaneventresults JSON rows into Cyber Sentinel schema."""
    res = _empty_result(domain, "ok", "OSINT enrichment completed via local SpiderFoot.")
    ips: set[str] = set()
    subs: set[str] = set()
    related: set[str] = set()
    emails: set[str] = set()
    phones: set[str] = set()
    ns: set[str] = set()
    mx: set[str] = set()
    txt: set[str] = set()
    similar: set[str] = set()
    co_hosted: set[str] = set()
    social: set[str] = set()
    analytics: set[str] = set()
    blacklists: set[str] = set()

    for row in events:
        if not isinstance(row, list) or len(row) < 11:
            continue
        data = str(row[1] or "").strip()
        ev_type = str(row[10] or "").strip().upper()
        if not data:
            continue
        if ev_type == "IP_ADDRESS":
            ips.add(data)
        elif ev_type in ("DOMAIN_NAME", "INTERNET_NAME"):
            if data.lower().endswith(f".{domain}"):
                subs.add(data.lower())
            elif data.lower() != domain:
                related.add(data.lower())
        elif ev_type == "EMAILADDR":
            emails.add(data.lower())
        elif ev_type == "PHONE_NUMBER":
            phones.add(data)
        elif ev_type == "PROVIDER_DNS":
            ns.add(data)
        elif ev_type in ("MX_RECORD", "PROVIDER_MAIL"):
            mx.add(data)
        elif ev_type in ("TXT_RECORD", "DNS_TEXT"):
            txt.add(data[:200])
        elif ev_type == "SIMILARDOMAIN":
            similar.add(data.lower())
        elif ev_type == "CO_HOSTED_SITE":
            co_hosted.add(data.lower())
        elif ev_type == "ACCOUNT_EXTERNAL_OWNED":
            social.add(data[:200])
        elif ev_type == "WEBSERVER_BANNER" and res["webServer"] == "Unavailable":
            res["webServer"] = data[:160]
        elif ev_type == "WEB_ANALYTICS_ID":
            analytics.add(data[:120])
        elif "BLACKLIST" in ev_type or "MALICIOUS" in ev_type:
            blacklists.add(data)
        elif ev_type == "SSL_CERTIFICATE_ISSUED":
            res["sslDetails"] = data[:240]
        elif ev_type == "DOMAIN_REGISTRAR":
            res["registrar"] = data[:160]
        elif ev_type == "GEOINFO" and res["country"] == "Unavailable":
            res["country"] = data[:80]
        elif ev_type == "BGP_AS_MEMBER" and res["asn"] == "Unavailable":
            res["asn"] = data[:80]
        elif ev_type == "DOMAIN_WHOIS":
            m = re.search(r"Creation Date:\s*([0-9]{4}-[0-9]{2}-[0-9]{2})", data, re.IGNORECASE)
            if m:
                res["creationDate"] = m.group(1)
                try:
                    created_dt = datetime.strptime(m.group(1), "%Y-%m-%d").replace(tzinfo=timezone.utc)
                    res["domainAgeDays"] = max(0, (datetime.now(timezone.utc) - created_dt).days)
                except ValueError:
                    pass

    res["ipAddresses"] = sorted(ips)[:20]
    res["subdomains"] = sorted(subs)[:40]
    res["relatedDomains"] = sorted(related)[:25]
    res["emails"] = sorted(emails)[:20]
    res["phones"] = sorted(phones)[:20]
    res["nameservers"] = sorted(ns)[:10]
    res["mxRecords"] = sorted(mx)[:10]
    res["txtRecords"] = sorted(txt)[:10]
    res["similarDomains"] = sorted(similar)[:20]
    res["coHostedSites"] = sorted(co_hosted)[:20]
    res["socialAccounts"] = sorted(social)[:20]
    res["analyticsIds"] = sorted(analytics)[:10]
    res["blacklistHits"] = sorted(blacklists)[:20]
    return res


def _rdap_enrich_fallback(domain: str, result: dict[str, Any]) -> None:
    """One-shot passive RDAP lookup when SpiderFoot leaves registrar or creation date unavailable."""
    if result.get("registrar") not in (None, "", "Unavailable") and result.get("domainAgeDays") is not None:
        return
    try:
        req = urllib.request.Request(
            f"https://rdap.org/domain/{urllib.parse.quote(domain)}",
            headers={"Accept": "application/rdap+json", "User-Agent": "CyberSentinelAI/1.0"},
            method="GET",
        )
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        # Registrar from entities with role "registrar"
        if result.get("registrar") in (None, "", "Unavailable"):
            for ent in data.get("entities") or []:
                roles = [str(r).lower() for r in (ent.get("roles") or [])]
                if "registrar" in roles:
                    vcard = ent.get("vcardArray")
                    if isinstance(vcard, list) and len(vcard) >= 2:
                        for prop in vcard[1]:
                            if isinstance(prop, list) and len(prop) >= 4 and prop[0] == "fn":
                                result["registrar"] = str(prop[3])[:160]
                                break
                    if result.get("registrar") in (None, "", "Unavailable") and ent.get("handle"):
                        result["registrar"] = str(ent.get("handle"))[:160]
                    break
        # Creation date from events
        if result.get("domainAgeDays") is None:
            for ev in data.get("events") or []:
                if str(ev.get("eventAction") or "").lower() == "registration" and ev.get("eventDate"):
                    date_str = str(ev["eventDate"])[:10]
                    try:
                        created_dt = datetime.strptime(date_str, "%Y-%m-%d").replace(tzinfo=timezone.utc)
                        result["creationDate"] = date_str
                        result["domainAgeDays"] = max(0, (datetime.now(timezone.utc) - created_dt).days)
                    except ValueError:
                        pass
                    break
        # Nameservers if SpiderFoot missed them
        if not result.get("nameservers"):
            ns_list = [
                str(n.get("ldhName")).lower().strip(".")
                for n in (data.get("nameservers") or [])
                if n.get("ldhName")
            ]
            if ns_list:
                result["nameservers"] = sorted(set(ns_list))[:10]
    except Exception:  # noqa: BLE001
        pass


def get_cached_osint_result(domain_raw: str) -> dict[str, Any]:
    """Return cached/completed OSINT result and queue state without starting a new scan."""
    domain = _normalize_domain(domain_raw)
    if not domain:
        return {"found": False, "domain": "", "queueState": None, "result": None}
    with _QUEUE_LOCK:
        q_item = next(
            (x for x in reversed(_OSINT_QUEUE) if x["domain"] == domain),
            None,
        )
    if domain in _OSINT_CACHE:
        cached = dict(_OSINT_CACHE[domain])
        cached["cached"] = True
        return {
            "found": True,
            "domain": domain,
            "queueState": q_item["state"] if q_item else "complete",
            "result": cached,
        }
    return {
        "found": False,
        "domain": domain,
        "queueState": q_item["state"] if q_item else None,
        "result": None,
    }


def _basic_dns_fallback(domain: str) -> list[str]:
    try:
        infos = socket.getaddrinfo(domain, None)
        return sorted({str(info[4][0]) for info in infos if info[4]})[:10]
    except Exception:  # noqa: BLE001
        return []


def run_osint_enrichment(
    domain_raw: str,
    *,
    rescan: bool = False,
    timeout_s: int = 120,
) -> dict[str, Any]:
    domain = _normalize_domain(domain_raw)
    if not domain:
        return _empty_result("", "error", "Invalid or empty domain.")

    if is_demo_domain(domain):
        return _empty_result(
            domain,
            "demo_domain",
            "Domain does not resolve / no public OSINT data (demo domain). Simulated website review remains available.",
        )

    if not rescan and domain in _OSINT_CACHE:
        cached = dict(_OSINT_CACHE[domain])
        cached["cached"] = True
        return cached

    sf_status = check_spiderfoot_status(timeout_s=2.0)
    if not sf_status["available"]:
        ips = _basic_dns_fallback(domain)
        out = _empty_result(
            domain,
            "offline",
            "OSINT service offline (local SpiderFoot not running on 127.0.0.1:5001). Start SpiderFoot to run full passive OSINT.",
        )
        out["ipAddresses"] = ips
        return out

    base_url = sf_status["url"]
    modules_str = ",".join(ALLOWED_PASSIVE_MODULES)
    form_data = urllib.parse.urlencode(
        {
            "scanname": f"csai-{domain}-{int(time.time())}",
            "scantarget": domain,
            "modulelist": modules_str,
            "typelist": "",
            "usecase": "all",
        }
    ).encode("utf-8")

    try:
        start_req = urllib.request.Request(
            f"{base_url}/startscan",
            data=form_data,
            headers={"Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(start_req, timeout=15) as resp:
            start_body = json.loads(resp.read().decode("utf-8"))
        if not isinstance(start_body, list) or len(start_body) < 2 or start_body[0] != "SUCCESS":
            return _empty_result(domain, "error", "SpiderFoot rejected scan request.")
        scan_id = str(start_body[1])
    except Exception as exc:  # noqa: BLE001
        return _empty_result(domain, "offline", f"OSINT service unreachable: {exc}")

    deadline = time.time() + max(10, min(timeout_s, 120))
    status_text = "STARTING"
    while time.time() < deadline:
        time.sleep(3)
        try:
            st_req = urllib.request.Request(
                f"{base_url}/scanstatus?id={urllib.parse.quote(scan_id)}",
                method="GET",
            )
            with urllib.request.urlopen(st_req, timeout=10) as resp:
                st_body = json.loads(resp.read().decode("utf-8"))
            if isinstance(st_body, list) and len(st_body) >= 6:
                status_text = str(st_body[5] or "").upper()
                if status_text in ("FINISHED", "ABORTED", "ERROR-FAILED"):
                    break
        except Exception:  # noqa: BLE001
            continue

    events: list[list[Any]] = []
    try:
        ev_req = urllib.request.Request(
            f"{base_url}/scaneventresults?id={urllib.parse.quote(scan_id)}",
            method="GET",
        )
        with urllib.request.urlopen(ev_req, timeout=15) as resp:
            ev_body = json.loads(resp.read().decode("utf-8"))
        if isinstance(ev_body, list):
            events = ev_body
    except Exception:  # noqa: BLE001
        pass

    result = _extract_from_sf_events(domain, events)
    _rdap_enrich_fallback(domain, result)
    if status_text != "FINISHED":
        try:
            stop_req = urllib.request.Request(
                f"{base_url}/stopscan?id={urllib.parse.quote(scan_id)}",
                method="GET",
            )
            with urllib.request.urlopen(stop_req, timeout=5):
                pass
        except Exception:  # noqa: BLE001
            pass
        result["status"] = "partial"
        result["partial"] = True
        result["message"] = "Partial OSINT result cached (provider timeout reached)."
    else:
        result["status"] = "ok"
        result["partial"] = False
        result["message"] = "OSINT enrichment completed via local SpiderFoot."
    _OSINT_CACHE[domain] = dict(result)
    return result


def _queue_worker() -> None:
    while True:
        item: dict[str, Any] | None = None
        with _QUEUE_LOCK:
            for q in _OSINT_QUEUE:
                if q["state"] == "queued":
                    q["state"] = "scanning"
                    q["startedAt"] = _ist_now()
                    item = q
                    break
        if item is None:
            time.sleep(1.5)
            continue
        try:
            res = run_osint_enrichment(item["domain"], rescan=bool(item.get("rescan")))
            with _QUEUE_LOCK:
                item["state"] = "complete" if res.get("status") in ("ok", "demo_domain", "partial") else "failed"
                item["resultStatus"] = res.get("status")
                item["finishedAt"] = _ist_now()
        except Exception as exc:  # noqa: BLE001
            with _QUEUE_LOCK:
                item["state"] = "failed"
                item["resultStatus"] = str(exc)
                item["finishedAt"] = _ist_now()


def _ensure_worker() -> None:
    global _WORKER_STARTED
    with _QUEUE_LOCK:
        if not _WORKER_STARTED:
            t = threading.Thread(target=_queue_worker, name="csai-osint-queue", daemon=True)
            t.start()
            _WORKER_STARTED = True


def enqueue_osint_domain(domain_raw: str, *, complaint_id: str | None = None, rescan: bool = False) -> dict[str, Any]:
    _ensure_worker()
    domain = _normalize_domain(domain_raw)
    if not domain:
        return {"queued": False, "reason": "empty_domain"}
    with _QUEUE_LOCK:
        for existing in _OSINT_QUEUE:
            if existing["domain"] == domain and existing["state"] in ("queued", "scanning"):
                return {"queued": False, "domain": domain, "state": existing["state"]}
        entry = {
            "domain": domain,
            "complaintId": complaint_id,
            "state": "queued",
            "rescan": rescan,
            "queuedAt": _ist_now(),
            "startedAt": None,
            "finishedAt": None,
            "resultStatus": None,
        }
        _OSINT_QUEUE.append(entry)
    return {"queued": True, "entry": entry}


def get_osint_queue_status() -> dict[str, Any]:
    with _QUEUE_LOCK:
        items = list(_OSINT_QUEUE[-30:])
        counts = {
            "queued": sum(1 for x in _OSINT_QUEUE if x["state"] == "queued"),
            "scanning": sum(1 for x in _OSINT_QUEUE if x["state"] == "scanning"),
            "complete": sum(1 for x in _OSINT_QUEUE if x["state"] == "complete"),
            "failed": sum(1 for x in _OSINT_QUEUE if x["state"] == "failed"),
        }
    return {"counts": counts, "items": items, "cachedDomains": len(_OSINT_CACHE)}
