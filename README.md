# GetMyIPLocation - a keyless, self-hosted IP toolbox

English | [简体中文](README_ZH.md)

This repository is a self-hosted IP toolbox based on an earlier version of [MyIP](https://github.com/jason5ng32/MyIP), with its UI design inspired by [Sukka](https://ip.skk.moe), rebuilt around one idea: **IP detection and IP geolocation should work without any API key.**

The fork keeps the original toolbox - IP cards, availability checks, WebRTC and DNS leak tests, speed and latency tests, DNS and Whois tools, browser fingerprinting and more - replaces the IP data sources with key-free services, trims the geolocation providers to key-free ones, and adds a Netlify deployment.

- Stack: Vue 3 + Vite, Node.js + Express, Netlify Functions
- Core features need **no environment variables and no API keys**
- License: MIT

## What this fork changes

- **Key-free IP sources.** The default cards use ip-api, ipwho.is, Cloudflare IPv4/IPv6, IPIP.net and Vore.top. When a provider can only report IPv4, the browser first resolves the visitor's IPv4 address through an HTTPS echo endpoint.
- **Key-free geolocation only.** The geolocation preference is reduced to IP-API.com (default) and IP.sb (fallback). Preferences that still point to key-based providers are migrated to IP-API.com automatically.
- **Netlify deployment.** `netlify.toml` and `netlify/functions/api.mjs` adapt the existing serverless-style handlers to a single Netlify Function, with backward-compatible endpoint aliases, host allow-list injection and SPA fallback.
- **More resilient IP cards.** Cards now show country and region even when no ASN is available, and a failing source no longer affects the other cards.
- **Rebranded to GetMyIPLocation.** New globe-and-pin icon and site name, with all branding assets regenerated.
- **DNS leak test with 8 providers.** Four cards each pick a random primary source; a shared fallback chain retries with the others, and the card shows the provider that actually responded. Providers that return region data use it directly, while IP-only results are enriched through ipwho.is.
- **Anonymity and line-type badges.** The IPv4 card reads ip-api's proxy/hosting/mobile flags to show a Detected / Not detected badge and, when applicable, a Datacenter / Wireless type badge.
- **ASN Profile tool.** Keyless ASN lookup through RIPEstat and RDAP, plus ASN history on the IP cards.
- **IP Insight page.** A full-page keyless multi-source comparison for any IP. Open it from the search icon next to an IP card or from Advanced Tools; `/api/ip-insight` proxies 10 public sources.

## IP sources

| Card | Source | How it works |
| --- | --- | --- |
| ip-api | ip-api.com | The free tier is HTTP-only, so the browser obtains the IPv4 address from an HTTPS echo endpoint and the backend queries ip-api through `/api/ipapicom` |
| ipwho.is | ipwho.is | Direct HTTPS + CORS; falls back to the HTTPS echo and an IPv4 query when the visitor is on IPv6 |
| Cloudflare IPv4 | `1.0.0.1/cdn-cgi/trace` | Direct |
| IPIP.net | `myip.ipip.net/json` | Domestic (CN) egress; falls back to Upai |
| Vore.top | `api.vore.top` | Key-free domestic source; queries the domestic egress IP first |
| Cloudflare IPv6 | `[2606:4700:4700::1111]/cdn-cgi/trace` | Direct |

The HTTPS IPv4 echo endpoints are tried in this order: `ipv4.icanhazip.com`, `api.ip.sb/ip`, `ipinfo.io/ip`, `ifconfig.me/ip`.

## Geolocation providers

Cards 0, 1 and 4 (ip-api, ipwho.is, Vore.top) already carry their own geolocation data. The other cards use the provider selected in Preferences:

| Provider | Endpoint | Default |
| --- | --- | --- |
| IP-API.com | `/api/ipapicom` | Yes |
| IP.sb | `/api/ipsb` | Fallback |

## Features

- Multiple IP cards with individual refresh; the IPv4 card shows anonymity and line-type badges
- Availability check of popular services
- WebRTC leak detection, and DNS leak detection with 8 keyless providers (random primary source, automatic fallback, region from the provider or ipwho.is)
- Ad and tracker blocking test that runs entirely in the browser
- Speed test, global latency test and MTR test
- Proxy rule test, DNS resolver and censorship check
- ASN profile lookup (RIPEstat + RDAP) and ASN history on IP cards
- Whois search, MAC address lookup and browser fingerprinting
- Security checklist, a standalone IP query widget and the full-page IP Insight comparison
- Dark mode, minimalist mode, PWA support and keyboard shortcuts
- English and Chinese interface

## Project structure

```text
api/                          Serverless-style API handlers (req, res)
backend-server.js             Express server for Node.js and Docker deployments
frontend/                     Vue 3 + Vite application
frontend/utils/getips/        Key-free IP detection sources
frontend/utils/dnsleaks/      8 DNS leak providers and the fallback runner
common/                       Shared helpers (Node.js only)
netlify/functions/api.mjs     Netlify Function adapter
netlify.toml                  Build settings, redirects and SPA fallback
```

## Deployment

### Netlify (recommended)

1. Import this repository into Netlify.
2. Keep the detected settings: `netlify.toml` already defines the build command (`npm run build`), publish directory (`dist`), functions directory (`netlify/functions`) and Node.js 24.
3. Deploy. No environment variable is required for the key-free IP features.

The function automatically adds the current host to `ALLOWED_DOMAINS`, so random `*.netlify.app` domains work without configuration. `/api/*` is redirected to the function and all other paths fall back to `index.html`.

### Netlify deploy previews (CLI)

If the site is connected to GitHub, every push or pull request already produces a deploy preview automatically. You can also upload a local build as a one-off **draft deploy** from the command line, without touching production:

```bash
# One-time setup: log in, then find the site ID of the project you want to preview
npx netlify-cli login
npx netlify-cli sites:list

# Build locally, then upload as a draft (no --prod)
npm run build
npx netlify-cli deploy --site <SITE_ID> --no-build \
  --dir=dist --functions=netlify/functions \
  --message "draft preview from my branch"
```

The CLI prints a unique draft URL such as `https://<deploy-id>--<site-name>.netlify.app`. Open it to verify your changes; the live production site is not affected.

Notes:

- `--no-build` uploads the local `dist` instead of rebuilding on Netlify, which avoids environment differences. Remove it if you want Netlify to run `netlify.toml`'s build command for you.
- `--dir=dist` and `--functions=netlify/functions` match the `publish` and `functions` values in `netlify.toml`. Both are required, otherwise the `/api/*` endpoints return 404.
- Only when you are ready to publish do you add `--prod`: `npx netlify-cli deploy --site <SITE_ID> --no-build --dir=dist --functions=netlify/functions --prod`. For a GitHub-connected site, pushing to the deployment branch is usually preferable.
- Keep credentials private: this is a public repository, so never commit your auth token, account e-mail, or a real site ID. Use `<SITE_ID>` as a placeholder and read it from `sites:list` at deploy time.

For more options, see `npx netlify-cli deploy --help`.

### Node.js

```bash
npm install
npm run build
npm start
```

The frontend listens on port `18966` and proxies `/api` to the backend on port `11966`. Copy `.env.example` to `.env` if you want to override ports or enable optional features.

### Docker

```bash
docker build -t getmyiplocation .
docker run -d -p 18966:18966 --name getmyiplocation getmyiplocation
```

The Dockerfile builds the frontend and starts both servers in the container. The bundled `docker-compose.yml` builds this fork from the local Dockerfile, so Compose needs no image change:

```bash
docker compose up -d --build
```

If you keep a custom Compose file elsewhere, run it with:

```bash
docker compose -f <file>.yml up -d --build
```

The bundled Compose file uses the host's default bridge network (`network_mode: bridge`) and the container name `getmyiplocation`. If you open the UI from an IP address or a custom domain, set `ALLOWED_DOMAINS` (for example `ALLOWED_DOMAINS=192.168.1.10 docker compose up -d`); `localhost` is allowed by default, and `/api/*` requests from other hosts are otherwise rejected by the referer check. If you need a user-defined bridge network with an explicit subnet, follow the commented OPTION B block inside `docker-compose.yml`: comment out `network_mode: bridge`, then uncomment the two `networks:` sections.

### Endpoint availability

| Feature | Node.js / Docker | Netlify |
| --- | --- | --- |
| IP cards, configuration, CF Radar | Yes | Yes |
| DNS resolver, Whois, MAC lookup | Yes | Yes |
| Map images | Yes (needs `GOOGLE_MAP_API_KEY`) | Yes (needs `GOOGLE_MAP_API_KEY`) |
| Rate limiting and slowdown (`SECURITY_*`) | Yes | No |

Rate limiting is part of the Node.js server; the Netlify Function leaves it out.

## Environment variables

All variables are optional for the key-free setup.

| Variable | Default | Description |
| --- | --- | --- |
| `BACKEND_PORT` | `11966` | Backend port (Node.js/Docker only) |
| `FRONTEND_PORT` | `18966` | Frontend port (Node.js/Docker only) |
| `ALLOWED_DOMAINS` | empty (Compose sample: `127.0.0.1`) | Extra allowed API domains, comma separated; Netlify adds the current host automatically. Required for Node.js/Docker when accessing via an IP or custom domain |
| `GOOGLE_MAP_API_KEY` | empty | Enables the location map |
| `SECURITY_RATE_LIMIT` | `0` | Request limit per IP per 20 minutes, `0` disables it (Node.js/Docker only) |
| `SECURITY_DELAY_AFTER` | `0` | Number of requests before slowdown starts, `0` disables it (Node.js/Docker only) |
| `SECURITY_BLACKLIST_LOG_FILE_PATH` | `logs/blacklist-ip.log` | Log file for limited IPs (Node.js/Docker only) |
| `VITE_CURL_IPV4_DOMAIN` | empty | IPv4 domain used by the CURL API example |
| `VITE_CURL_IPV6_DOMAIN` | empty | IPv6 domain used by the CURL API example |
| `VITE_CURL_IPV64_DOMAIN` | empty | Dual-stack domain used by the CURL API example |
| `VITE_GOOGLE_ANALYTICS_ID` | empty | Google Analytics ID, applied at build time |

## API

The Node.js backend and the Netlify Function expose the endpoints used by the frontend, for example `/api/ipapicom`, `/api/ipsb`, `/api/configs`, `/api/cfradar`, `/api/dnsresolver`, `/api/ip-insight`, `/api/asn-profile`, `/api/asn-history`, `/api/whois`, `/api/macchecker` and `/api/map`.

## Notes and limitations

- The key-free public services have their own rate limits and accuracy levels. A failing source only affects its own card.
- ip-api's free tier is HTTP-only. Requests are proxied by the backend, which is why `/api/ipapicom` must be reachable.
- IPIP.net and Vore.top are domestic sources: when split routing is used, they reflect the Chinese egress address rather than the proxy exit.
- The Netlify Function returns a 504 response after 8.5 seconds; some lookups can be slower on a cold start.
- The Netlify Function does not implement rate limiting.

## Credits and license

The original MyIP project, its code and design belong to [jason5ng32](https://github.com/jason5ng32/MyIP) and are released under the MIT License, Copyright (c) 2024 Jason Ng. All credit for the original work goes to the upstream author.

The UI design also draws inspiration from [Sukka](https://ip.skk.moe)'s IP lookup page.

This repository began on 2024-04-11 as a snapshot of the upstream main branch at commit `fc53b936`, the main tip on that day and about five days before the first release tag `v3.6` (the `package.json` version was still `3.0.0`).

The changes in this fork - key-free sources, geolocation provider trimming, the Netlify function adapter, the 8-provider DNS leak test, the anonymity badges, the ASN profile tool, the IP Insight page, the GetMyIPLocation rebrand and the later refactoring - were largely developed with AI assistance, as reflected in the commit history.

This fork is distributed under the MIT License. See [LICENSE](LICENSE).
