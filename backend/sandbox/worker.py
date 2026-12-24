"""Isolated passive Playwright website inspection worker."""

from __future__ import annotations

import base64
import hmac
import ipaddress
import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

SANDBOX_AUTH_TOKEN = os.environ.get("SANDBOX_AUTH_TOKEN", "")
INSPECTION_TIMEOUT_MS = 15_000


def _is_prohibited_host(url: str) -> bool:
    parsed = urlparse(url)
    host = (parsed.hostname or "").strip().lower()
    if host in ("localhost", "localhost.localdomain", "metadata.google.internal"):
        return True
    try:
        addr = ipaddress.ip_address(host)
        return addr.is_loopback or addr.is_private or addr.is_link_local or addr.is_multicast or addr.is_reserved
    except ValueError:
        return False


def inspect_url_with_playwright(target_url: str) -> dict:
    """Run passive Playwright inspection in a fresh, download-blocked browser context."""
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            accept_downloads=False,
            ignore_https_errors=False,
        )
        page = context.new_page()
        page.set_default_timeout(INSPECTION_TIMEOUT_MS)

        def _route_guard(route) -> None:
            req = route.request
            if req.method not in ("GET", "HEAD"):
                route.abort("blockedbyclient")
                return
            if _is_prohibited_host(req.url):
                route.abort("blockedbyclient")
                return
            route.continue_()

        page.route("**/*", _route_guard)
        response = page.goto(target_url, wait_until="domcontentloaded", timeout=INSPECTION_TIMEOUT_MS)
        final_url = page.url
        http_status = response.status if response else 0
        title = page.title()
        login_form_present = page.locator("input[type='password']").count() > 0
        external_links = page.locator("a[href^='http']").count()
        png_bytes = page.screenshot(full_page=False)
        context.close()
        browser.close()

    return {
        "submittedUrl": target_url,
        "finalUrl": final_url,
        "httpStatus": http_status,
        "title": title,
        "loginFormPresent": login_form_present,
        "externalLinkCount": external_links,
        "screenshotBase64": base64.b64encode(png_bytes).decode("ascii"),
    }


class SandboxHandler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:  # noqa: N802
        if self.path == "/health":
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"status": "ok", "worker": "playwright-sandbox"}).encode("utf-8"))
            return
        self.send_response(404)
        self.end_headers()

    def do_POST(self) -> None:  # noqa: N802
        if self.path != "/inspect":
            self.send_response(404)
            self.end_headers()
            return

        token = self.headers.get("X-Sandbox-Token", "")
        if not SANDBOX_AUTH_TOKEN or not hmac.compare_digest(token, SANDBOX_AUTH_TOKEN):
            self.send_response(401)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"detail": "Unauthorized sandbox request."}).encode("utf-8"))
            return

        length = int(self.headers.get("Content-Length", "0"))
        body = json.loads(self.rfile.read(length).decode("utf-8"))
        target_url = str(body.get("url", "")).strip()
        try:
            result = inspect_url_with_playwright(target_url)
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps(result).encode("utf-8"))
        except Exception as exc:
            self.send_response(502)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"detail": str(exc)}).encode("utf-8"))


if __name__ == "__main__":
    HTTPServer(("0.0.0.0", 8090), SandboxHandler).serve_forever()
