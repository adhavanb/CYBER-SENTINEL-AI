# Complete Screen Suite

Continue building the remaining pages from the original master prompt.

Do not stop at the dashboard. Complete all 30 reference screens, ensure consistent navigation, and implement functional interactions across the entire application.

Preserve the existing design system and do not unnecessarily redesign completed pages.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/3f6a0556-6809-4b07-ac97-7cb45af49def).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```


## Local SpiderFoot OSINT Enrichment (Optional, No API Keys)

CYBER SENTINEL AI can connect to a local [SpiderFoot](https://github.com/smicallef/spiderfoot) instance bound strictly to `127.0.0.1:5001` using a passive, no-API-key module allowlist (`sfp_dnsresolve`, `sfp_whois`, `sfp_crt`, `sfp_webanalytics`, `sfp_webserver`, `sfp_sslcert`, `sfp_dnsraw`, `sfp_emailformat`).

```bash
# 1. Clone & install in an isolated venv (WSL Ubuntu-24.04)
git clone --depth 1 https://github.com/smicallef/spiderfoot.git /home/adhavan/spiderfoot
cd /home/adhavan/spiderfoot
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# 2. Start locally on 127.0.0.1 ONLY (never 0.0.0.0)
python3 ./sf.py -l 127.0.0.1:5001

# 3. Stop
# Press Ctrl+C in the SpiderFoot terminal
```

- FastAPI endpoint: `POST /api/v1/osint/enrich` (`{ "complaint_id": "...", "domain": "...", "rescan": false }`, JWT required).
- Status endpoint: `GET /api/v1/osint/status` (JWT required).
- If SpiderFoot is not running, CYBER SENTINEL AI continues working normally and reports **`OSINT service offline`**.
- Demo/reserved domains (`.invalid`, `.test`, `example.net`) return immediately with no hang or crash.


### Expanded Passive OSINT Allowlist (30 Verified No-API-Key Modules)
- **DNS & WHOIS**: `sfp_dnsresolve`, `sfp_dnsraw`, `sfp_whois`, `sfp_reversewhois`, `sfp_mnemonic`
- **SSL & Subdomains**: `sfp_crt`, `sfp_sslcert`, `sfp_dnsdumpster`, `sfp_sublist3r`, `sfp_similar`
- **Hosting, IP & ASN**: `sfp_hackertarget`, `sfp_robtex`, `sfp_bgpview`, `sfp_arin`, `sfp_ripe`, `sfp_hosting`
- **Threat Intel & Blacklists**: `sfp_threatcrowd`, `sfp_threatminer`, `sfp_urlscan`, `sfp_archiveorg`, `sfp_abusech`, `sfp_phishstats`, `sfp_openphish`, `sfp_spamhaus`, `sfp_surbl`, `sfp_botvrij`
- **Public Metadata & Mentions**: `sfp_webanalytics`, `sfp_webserver`, `sfp_emailformat`, `sfp_accounts`
- **Explicitly Excluded**: `sfp_certspotter`, `sfp_socialprofiles`, `sfp_ipinfo` (require API key); `sfp_dnscommonsrv` (brute-force SRV); `sfp_dnsneighbor` (scans neighboring IPs).
- **Queue Endpoints**: `GET /api/v1/osint/queue` and `POST /api/v1/osint/queue` (auto-queued on complaint create/CSV import, non-blocking).

Contributors: Adhavan B, Dhatchayini V

