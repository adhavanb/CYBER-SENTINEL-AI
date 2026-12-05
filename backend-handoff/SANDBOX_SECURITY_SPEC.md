# CYBER SENTINEL AI — Website Investigation Sandbox & SSRF Security Specification

This document specifies the isolated **Playwright + Docker sandbox** architecture and mandatory network/SSRF controls for `POST /api/v1/complaints/{id}/website-analysis` (matching `src/lib/investigation-api.ts` and `backend-handoff/OPENAPI_CONTRACT.yaml`).

Inspecting attacker-controlled phishing/fraud URLs is the highest-risk operation in Cyber Sentinel AI. The backend **must never** fetch untrusted URLs directly from the FastAPI web process.

---

## 1. Isolated Architecture Overview

```text
[React Frontend]
      │ POST /api/v1/complaints/{id}/website-analysis { url }
      ▼
[FastAPI API Service]  ──(1. URL Validation + DNS/IP Policy Check)──► [Reject private/unsafe targets]
      │
      │ (2. Internal Job Request over isolated internal network)
      ▼
[Playwright Sandbox Worker Container]
      │ (3. Hardened Egress Proxy with DNS-Pinning & IP Blocklist)
      ▼
[Public Internet Target URL]
```

- The FastAPI API container has **no Playwright binary** and makes **no outbound HTTP requests** to untrusted URLs.
- All browsing occurs inside a disposable, unprivileged Docker worker container running headless Chromium via Playwright with strict resource quotas.

---

## 2. Mandatory URL Validation & SSRF Prevention

Before dispatching any URL to the sandbox worker — and again inside the sandbox egress proxy on **every redirect hop** — enforce all checks below:

### 2.1 Scheme & Syntax Restrictions
- Allow **only** `http://` and `https://`.
- Reject `file://`, `ftp://`, `gopher://`, `data:`, `javascript:`, `chrome://`, `ws://`, `wss://`, and credentialed URLs (`https://user:pass@host`).
- Maximum URL length: `2048` characters.
- Reject empty hostnames, IPv4-mapped IPv6 bypass encodings, octal/hex IP encodings (`http://0x7f000001`, `http://0177.0.0.1`), and `.localhost` / `.local` / `.internal` hostnames.

### 2.2 Private, Loopback & Metadata IP Blocklist
Resolve the hostname via `socket.getaddrinfo` (both `AF_INET` and `AF_INET6`) and reject the request if **any** resolved IP falls within:

| CIDR / Range | Description |
| --- | --- |
| `0.0.0.0/8` | Current network / unspecified |
| `10.0.0.0/8` | RFC 1918 Private |
| `100.64.0.0/10` | RFC 6598 Carrier-Grade NAT |
| `127.0.0.0/8` | IPv4 Loopback |
| `169.254.0.0/16` | Link-Local & Cloud Metadata (`169.254.169.254`) |
| `172.16.0.0/12` | RFC 1918 Private |
| `192.0.0.0/24`, `192.0.2.0/24` | IETF / TEST-NET-1 |
| `192.168.0.0/16` | RFC 1918 Private |
| `198.18.0.0/15` | Benchmarking |
| `224.0.0.0/4`, `240.0.0.0/4` | Multicast & Reserved |
| `::1/128`, `::/128` | IPv6 Loopback & Unspecified |
| `fc00::/7` | IPv6 Unique Local (ULA) |
| `fe80::/10` | IPv6 Link-Local |
| `ff00::/8` | IPv6 Multicast |
| `::ffff:0:0/96` | IPv4-mapped IPv6 (extract IPv4 and re-check all rules above) |

Use Python's `ipaddress.ip_address(ip)` and verify `ip.is_global and not ip.is_private and not ip.is_loopback and not ip.is_link_local and not ip.is_multicast and not ip.is_reserved and not ip.is_unspecified`.

### 2.3 DNS Rebinding Protection (Mandatory)
Checking DNS once in FastAPI and letting Chromium re-resolve DNS later is vulnerable to **DNS rebinding** (TTL=0 switching from a public IP to `127.0.0.1` or `169.254.169.254`).

**Required Mitigation**:
1. Route all Playwright traffic through a hardened egress HTTP proxy (e.g., custom Python/Go proxy or Squid with strict ACLs + custom resolver) configured on Chromium via `--proxy-server`.
2. The egress proxy performs DNS resolution **once per connection**, validates every returned IP against the blocklist above, and opens the outbound TCP socket **directly to the validated IP address** while sending the original `Host` header and TLS SNI hostname.
3. Disable direct internet routing from the Playwright container (only allow TCP to the egress proxy IP:port).
4. Re-run URL and IP validation on **every HTTP redirect** (`301`, `302`, `303`, `307`, `308`) with a maximum of **5 redirect hops**.

---

## 3. Docker Container Hardening Profile

Run the Playwright sandbox worker with the following mandatory container flags:

```yaml
security_opt:
  - no-new-privileges:true
cap_drop:
  - ALL
read_only: true
user: "10001:10001"
tmpfs:
  - /tmp:rw,noexec,nosuid,size=256m
  - /dev/shm:rw,noexec,nosuid,size=256m
pids_limit: 128
mem_limit: 1024m
cpus: 1.0
```

### Browser Context Isolation
- Create a fresh `browser.new_context()` per investigation request and destroy it in a `finally` block (zero persistent cookies, cache, or IndexedDB across requests).
- Set `ignore_https_errors=False` by default, while capturing TLS certificate chain / expiry / issuer details separately via a direct `ssl.create_default_context()` probe (against the DNS-pinned IP).
- Disable downloads (`accept_downloads=False`), geolocation, notifications, camera/microphone permissions, and Service Workers (`service_workers="block"`).
- Block non-essential resource types that facilitate DoS (`media`, `font`) or enforce a max total downloaded response body budget of **10 MB** per analysis.
- Enforce a hard navigation & capture timeout of **`15 seconds`** (`SANDBOX_TIMEOUT_SECONDS=15`).

---

## 4. Collected Metadata & Evidence Artifacts

For each submitted URL, the sandbox collects and returns structured telemetry matching `WebsiteFinding` (`src/lib/investigation-model.ts`):

| Field | Collection Method |
| --- | --- |
| `investigationId` | Server-generated investigation ID (`WEB-YYYY-NNNN`) |
| `url` / `finalUrl` / `domain` | Submitted URL, final post-redirect URL, and registrable domain |
| `httpStatus` | Final HTTP status code (e.g. `"200 OK"`, `"302 -> 200 OK"`, `"403 · Blocked by SSRF Policy"`) |
| `redirectChain` | Ordered list of URLs across hops (max 5), formatted `"url1 -> url2"` |
| `ipAddress` | Validated public IPv4/IPv6 connected to by the pinned egress proxy |
| `nameserver` | Authoritative `NS` DNS lookup (via `dnspython`) |
| `registrar` | RDAP lookup (`https://rdap.org/domain/<domain>` via allowlisted egress) or `"RDAP Unavailable"` |
| `sslStatus` | Certificate validity, issuer CN, and expiry date |
| `urgencySignals` | Rule-based technical & content signals (e.g., `"Domain registered < 30 days"`, `"Self-signed/mismatched TLS"`, `"Credential/OTP input form detected"`, `"Multiple cross-domain redirects"`) |
| `screenshotSha256` | Server-computed 64-char hex SHA-256 of viewport PNG capture (omitted if blocked/unavailable) |
| `inspectionStatus` | `"completed" | "safety_blocked" | "unavailable" | "timeout"` (frontend renders distinct safety-blocked and unavailable banners) |
| `safetyBlockReason` | Populated when `inspectionStatus === "safety_blocked"` explaining SSRF/policy rejection |
| `reviewedAt` | Server inspection timestamp |
| `findingOrigin` | `"Pending Officer Review"` (never auto-verified) |
| `recordOrigin` | `"SERVER_GENERATED"` |

### Artifact Capture & SHA-256 Hashing
- Capture a viewport PNG screenshot (`full_page=False`, max 1280x800) and sanitized DOM/header summary JSON inside `/tmp` and stream bytes back to the API service.
- The API service computes the **server-side SHA-256 hash**, stores the artifact in `EVIDENCE_STORAGE_DIR` (non-executable path, random UUID filename), and optionally registers a linked `evidence` record with `recordOrigin: "SERVER_GENERATED"` and `hashOrigin: "SERVER_GENERATED"`.
- **Never** render raw remote HTML inside the React frontend; only serve validated PNG screenshots (with `Content-Type: image/png` and `Content-Disposition: attachment` or strict CSP) and structured JSON metadata.

---

## 5. Error Handling Contract

| Failure Condition | HTTP Status | Error Code | Message |
| --- | --- | --- | --- |
| Invalid URL syntax or disallowed scheme | `422` | `INVALID_URL` | `"Only valid http:// and https:// URLs are permitted."` |
| Private / loopback / metadata / reserved IP | `403` | `SSRF_BLOCKED` | `"Target host resolves to a restricted or non-public network range and was blocked."` |
| Redirect loop or > 5 hops | `422` | `TOO_MANY_REDIRECTS` | `"Target URL exceeded maximum redirect hop limit (5)."` |
| Sandbox navigation timeout (>15s) | `504` | `SANDBOX_TIMEOUT` | `"Isolated website inspection timed out after 15 seconds."` |
| Sandbox worker unreachable | `503` | `SANDBOX_UNAVAILABLE` | `"Website inspection sandbox is currently unavailable."` |

All blocked SSRF attempts must be recorded in `audit_logs` (`action = "website.ssrf_blocked"`) with officer ID and sanitized target host.
