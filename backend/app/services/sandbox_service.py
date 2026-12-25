"""SSRF-hardened URL validator and passive Playwright website inspection service."""

from __future__ import annotations

import hashlib
import ipaddress
import socket
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

MAX_REDIRECTS = 3
INSPECTION_TIMEOUT_MS = 15_000
BLOCKED_HOSTNAMES = {
    "localhost",
    "localhost.localdomain",
    "metadata.google.internal",
    "metadata",
}


class SsrfBlockedError(Exception):
    """Raised when a target URL or redirect resolves to a prohibited address."""


class InvalidTargetUrlError(Exception):
    """Raised when a target URL has an unsupported scheme or malformed structure."""


class TooManyRedirectsError(Exception):
    """Raised when redirect hops exceed MAX_REDIRECTS (3)."""


class SandboxTimeoutError(Exception):
    """Raised when website inspection exceeds 15 seconds."""


@dataclass
class SandboxInspectionResult:
    submitted_url: str
    final_url: str
    domain: str
    http_status: int
    redirect_chain: list[str] = field(default_factory=list)
    resolved_ips: list[str] = field(default_factory=list)
    ssl_status: str = "NOT AVAILABLE"
    screenshot_ref: str = ""
    screenshot_sha256: str = ""
    login_form_present: bool = False
    investment_claims: list[str] = field(default_factory=list)
    urgency_wording: list[str] = field(default_factory=list)
    external_link_count: int = 0
    inspection_error: str | None = None


def is_prohibited_ip(ip_str: str) -> bool:
    """Return True if ip_str is loopback, private, link-local, multicast, reserved, or unspecified."""
    try:
        addr = ipaddress.ip_address(ip_str)
    except ValueError:
        return True
    if isinstance(addr, ipaddress.IPv6Address) and addr.ipv4_mapped is not None:
        return is_prohibited_ip(str(addr.ipv4_mapped))
    # NAT64 / DNS64 well-known prefix (64:ff9b::/96): validate embedded IPv4 instead of blanket-blocking
    if isinstance(addr, ipaddress.IPv6Address) and addr in ipaddress.ip_network("64:ff9b::/96"):
        embedded_v4 = ipaddress.IPv4Address(int(addr) & 0xFFFFFFFF)
        return is_prohibited_ip(str(embedded_v4))
    if addr.is_loopback or addr.is_private or addr.is_link_local or addr.is_multicast or addr.is_reserved or addr.is_unspecified:
        return True
    return False


def resolve_and_validate_host(hostname: str) -> list[str]:
    """Resolve both A and AAAA records and reject if any resolved IP is prohibited."""
    host_lower = hostname.strip().lower().rstrip(".")
    if not host_lower or host_lower in BLOCKED_HOSTNAMES or host_lower.endswith(".local") or host_lower.endswith(".internal"):
        raise SsrfBlockedError(f"Blocked internal/prohibited hostname: {hostname}")

    # Direct IP literal check
    try:
        ipaddress.ip_address(host_lower)
        if is_prohibited_ip(host_lower):
            raise SsrfBlockedError(f"Blocked prohibited IP address: {host_lower}")
        return [host_lower]
    except ValueError:
        pass

    try:
        infos = socket.getaddrinfo(host_lower, None, proto=socket.IPPROTO_TCP)
    except socket.gaierror as exc:
        from app.core.config import get_settings

        if get_settings().app_env.lower() == "production":
            raise InvalidTargetUrlError(f"DNS resolution failed for host: {hostname}") from exc
        return []

    ips: list[str] = []
    for info in infos:
        ip_str = info[4][0]
        if is_prohibited_ip(ip_str):
            raise SsrfBlockedError(f"DNS resolved to prohibited IP address: {ip_str}")
        if ip_str not in ips:
            ips.append(ip_str)
    if not ips:
        raise InvalidTargetUrlError(f"No DNS A/AAAA records found for host: {hostname}")
    return ips


def validate_target_url(url: str) -> tuple[str, list[str]]:
    """Validate URL scheme, credentials, hostname, and DNS A/AAAA records."""
    parsed = urlparse(url.strip())
    if parsed.scheme.lower() not in ("http", "https"):
        raise InvalidTargetUrlError(f"Unsupported URL scheme: {parsed.scheme!r}. Only HTTP/HTTPS allowed.")
    if parsed.username or parsed.password:
        raise InvalidTargetUrlError("URLs containing embedded credentials are rejected.")
    if not parsed.hostname:
        raise InvalidTargetUrlError("URL must include a valid hostname.")
    ips = resolve_and_validate_host(parsed.hostname)
    return parsed.hostname.lower(), ips


def validate_redirect_hop(hop_url: str, current_hops: int) -> tuple[str, list[str]]:
    """Enforce MAX_REDIRECTS (3) and revalidate every redirect destination."""
    if current_hops >= MAX_REDIRECTS:
        raise TooManyRedirectsError(f"Target URL exceeded maximum redirect hop limit ({MAX_REDIRECTS}).")
    return validate_target_url(hop_url)


def save_screenshot_with_sha256(png_bytes: bytes, storage_dir: Path | None = None) -> tuple[str, str]:
    """Persist screenshot to private server storage and return (storage_ref, sha256_hex)."""
    base_dir = storage_dir or (Path(__file__).resolve().parents[2] / "storage" / "screenshots")
    base_dir.mkdir(parents=True, exist_ok=True)
    sha256_hex = hashlib.sha256(png_bytes).hexdigest()
    filename = f"scr_{uuid.uuid4().hex[:12]}_{sha256_hex[:8]}.png"
    target = base_dir / filename
    target.write_bytes(png_bytes)
    return f"private://screenshots/{filename}", sha256_hex


def dispatch_to_sandbox_worker(url: str) -> dict[str, Any]:
    """Send validated URL to the isolated Docker Playwright worker via authenticated HTTP."""
    import httpx
    from app.core.config import get_settings

    settings = get_settings()
    worker_url = settings.sandbox_worker_url.rstrip("/")
    headers = {"X-Sandbox-Token": settings.sandbox_auth_token}
    try:
        with httpx.Client(timeout=20.0) as client:
            resp = client.post(f"{worker_url}/inspect", json={"url": url}, headers=headers)
            resp.raise_for_status()
            return resp.json()
    except httpx.TimeoutException as exc:
        raise SandboxTimeoutError("Playwright sandbox worker timed out.") from exc
    except Exception as exc:
        raise RuntimeError(f"Playwright sandbox worker unavailable: {exc}") from exc
