# Homepage AI Dashboard

A dark, self-hosted [Homepage](https://gethomepage.dev) dashboard template with three brand-iconed search bars, service widgets, and a built-in **Ask AI** panel that streams answers from your own local LLM (llama.cpp, Ollama, or anything OpenAI-compatible) — with markdown rendering, a `/` hotkey on desktop, and an inline card on mobile.

Designed to work as your browser's new-tab page and as an iOS home-screen web app, with all service links going through [Tailscale MagicDNS](https://tailscale.com/kb/1081/magicdns) so raw tailnet IPs never appear in your UI.

![Desktop](docs/screenshot-desktop.png)

<details>
<summary>Mobile (inline Ask AI card)</summary>

<img src="docs/screenshot-mobile.png" width="360" alt="Mobile">
</details>

## Features

- **Ultra-dark theme** with cyan accents and outlined cards
- **Three search bars** (Google, YouTube, Amazon by default) with working submit buttons and greyscale brand icons; an empty search opens the site's home page
- **Ask AI**: press `/` anywhere on desktop to open a modal, or use the inline card on mobile — streams from any OpenAI-compatible endpoint, strips `<think>` reasoning blocks (Qwen etc.), renders markdown
- **Service widgets**: Sonarr/Radarr/Lidarr/Prowlarr, Jellyseerr, AdGuard Home stats, and more
- **Weather + datetime** via OpenMeteo (no API key needed)
- **Mobile-first fixes** for iOS Safari standalone mode (safe-area insets, no tap highlights, no input auto-zoom)
- **Virtualization admin**: Proxmox VE node/guest stats via a read-only API token, plus Prometheus and node-exporter links
- **Homelab Health cards**: live PromQL counters at the top of the page (machines down, failed services, reboots, pending updates, temperatures, disk fill, RAID, out-of-memory kills) and an optional **Rex Agents** card for coding agents running in [Rex](https://www.superlogical.com/rex)
- **No secrets in git** — API keys and passwords live in a gitignored `.env`

## Repo layout

```
├── docker-compose.yml        # Homepage container definition
├── .env.example              # Copy to .env, fill in your values
├── scripts/
│   └── patch-document.sh     # Enables custom.js loading (see below)
├── extras/
│   └── rex-metrics/          # Optional exporter behind the Rex Agents card
└── config/
    ├── settings.yaml         # Title, theme, section layout
    ├── widgets.yaml          # Search bars, datetime, weather
    ├── services.yaml         # Your services and widgets
    ├── bookmarks.yaml        # Quick links row
    ├── custom.css            # Dark theme + AI panel styling
    └── custom.js             # Search buttons + Ask AI implementation
```

## Prerequisites

- Docker with the compose plugin, on the machine that will host the dashboard (NAS, Pi, mini-PC, ...)
- Optional but recommended: [Tailscale](https://tailscale.com) with MagicDNS on every device involved
- For Ask AI: a local LLM server with an OpenAI-compatible `/v1/chat/completions` endpoint reachable **from your browser** (e.g. `llama-server`, Ollama with `OLLAMA_ORIGINS`, vLLM)

## Quick start

1. **Clone and configure secrets**

   ```bash
   git clone https://github.com/anbarsaleem/homepage-ai-dashboard.git
   cd homepage-ai-dashboard
   cp .env.example .env
   # edit .env: set HOMEPAGE_ALLOWED_HOSTS and your API keys
   ```

2. **Edit the config for your services**

   - `config/services.yaml` — replace the example hostnames/IPs with yours (see [URL pattern](#the-two-url-pattern-tailscale) below), delete services you don't run
   - `config/widgets.yaml` — set your weather coordinates and timezone
   - `config/settings.yaml` — set your dashboard title
   - `config/custom.js` — edit the `CONFIG` block at the top: your AI endpoint URL, model label, and (optionally) different search engines
   - `config/bookmarks.yaml` — your quick links

3. **Start Homepage**

   ```bash
   docker compose up -d
   ```

4. **Enable custom.js** (one command)

   ```bash
   ./scripts/patch-document.sh
   ```

   Homepage loads `custom.css` natively but currently never injects a script tag for `custom.js`. This script copies the compiled `_document.js` out of *your* running container, injects the script tag, and writes a `docker-compose.override.yml` that mounts the patched file back in. It's idempotent and version-agnostic. **Re-run it after every `docker compose pull`.**

   > First check if you even need it: if `curl -s http://localhost:3000 | grep custom.js` already returns a match on a newer Homepage version, skip this step.

5. **Open** `http://<host>:3000`, set it as your new-tab page (e.g. the "New Tab Redirect" Chrome extension), and on iOS: Share → **Add to Home Screen** for a fullscreen web app.

## The two-URL pattern (Tailscale)

Every service entry distinguishes between browser-side and server-side URLs:

| Field | Fetched by | Use |
|---|---|---|
| `href` | your browser | MagicDNS name (`nas.your-tailnet.ts.net`) — no raw IPs in links |
| `widget.url`, `ping` | the Homepage container | `localhost:<port>` for same-host services, plain IP otherwise |

The container generally **cannot resolve MagicDNS names** (it doesn't use the host's Tailscale DNS), which is why widget URLs stay as IPs. If you don't use Tailscale, just use LAN hostnames or IPs everywhere.

The same logic applies in `custom.js`: `AI_URL` is fetched by the browser, so a MagicDNS name is correct there.

## Ask AI details

- Streams via SSE from any OpenAI-compatible chat completions endpoint
- Strips `<think>…</think>` blocks emitted by reasoning models (Qwen, DeepSeek-R1), including unterminated ones mid-stream
- Renders markdown with [marked](https://github.com/markedjs/marked), sanitized by [DOMPurify](https://github.com/cure53/DOMPurify). Both load from jsDelivr at pinned versions with Subresource Integrity hashes (falls back to escaped plain text if either is unreachable)
- Desktop: `/` opens the modal (ignored while typing in any input), `Esc` closes
- Mobile (≤768px): renders as an inline card below the widgets instead — no floating button to get clipped by the home indicator
- The endpoint must allow CORS from your dashboard origin. `llama-server` allows all origins by default; for Ollama set `OLLAMA_ORIGINS`.

## Customizing the search bars

The three search widgets in `widgets.yaml` are enhanced *by position* in `custom.js`. To change a search engine, update the matching index in `SEARCH_URLS`/`HOME_URLS` and swap the icon SVG (`googleSvg`/`ytSvg`/`amzSvg`). Icons are inlined SVGs sized `w-3 h-3` and greyscaled by `custom.css` — keep `class="text-white w-3 h-3" height="1em" width="1em"` on any replacement so it fits the button.

## Virtualization admin

The bottom section of the dashboard surfaces a Proxmox VE host and the guests running on it.

The Proxmox widget needs a **read-only** API token — never your root password. On the Proxmox node:

```bash
pveum user add homepage@pve --comment "Homepage dashboard (read-only)"
pveum aclmod / -user homepage@pve -role PVEAuditor
pveum user token add homepage@pve dashboard --privsep 0
```

Copy the printed secret into `.env` as `HOMEPAGE_VAR_PROXMOX_TOKEN_SECRET`, then
`docker compose up -d --force-recreate`. `PVEAuditor` grants read-only access, so a
leaked token cannot start, stop, or delete a guest.

Two details worth knowing:

- Proxmox serves **HTTPS on 8006 with a self-signed certificate**. Homepage rejects it by
  default; either add the node's CA to the container's trust store or set
  `HOMEPAGE_ALLOWED_HOSTS` and run the widget against an IP as shown in
  [the two-URL pattern](#the-two-url-pattern-tailscale).
- The `ping`/`widget.url` entries use plain IPs on purpose — the container generally cannot
  resolve MagicDNS names, while `href` stays a MagicDNS name so your browser never shows a
  raw tailnet IP.

## Homelab Health cards

The first section of the dashboard is a quick health read-out built on Homepage's
[`prometheusmetric`](https://gethomepage.dev/widgets/services/prometheusmetric/) widget. Each card
runs up to four PromQL queries against your Prometheus and links to a Grafana dashboard for the detail.

| Card | Shows | Healthy looks like |
|---|---|---|
| Homelab | machines down, failed systemd services, reboots needed, apt updates pending | 0, 0, 0, a small number |
| Hardware | hottest physical sensor, fullest disk, RAID problems, out-of-memory kills in 24 h | under 70 °C, under 85%, 0, 0 |
| Rex Agents | agents waiting on you, working, done, local LLM reachable (1 or 0) | 0 waiting |

What it needs:

- **Prometheus scraping node_exporter** on each machine. Set `url` in each card to your
  Prometheus address (a plain IP, per [the two-URL pattern](#the-two-url-pattern-tailscale)) and
  point `href` at your Grafana dashboards.
- **Pending updates and reboots** come from the apt textfile collector that Debian and Ubuntu's
  `prometheus-node-exporter` package installs. Machines without it are simply not counted.
- **Failed services** ignores a regex of services that fail harmlessly everywhere (for example
  `openipmi` on hardware without IPMI, or `binfmt-support` inside LXC containers). Edit the
  `name!~"..."` part of the query to match your homelab, or better, mask those services.
- **Hardware** excludes containers with `role!="container"`, since LXC guests report their host's
  sensors. See [extras/rex-metrics/README.md](extras/rex-metrics/README.md#prometheus-labels-used-by-the-dashboard-cards)
  for the `role` label.
- **Rex Agents** needs the optional [rex-metrics](extras/rex-metrics/) exporter on your Rex server.
  Delete the card if you don't use Rex. Rex has no web client to embed, so the card is a status
  read-out: answer agents in the Rex app on your Mac, iPhone or iPad.

Homepage shows the raw number, so a card can't turn red on its own. Treat any non-zero
"down", "failed" or "problems" value as a prompt to open the dashboard.

## Security notes

- **Never expose this dashboard to the public internet as-is.** It links to every admin panel you own, and the AI endpoint has no auth. Keep it on your tailnet/LAN, or put real authentication (e.g. a reverse proxy with SSO) in front.
- `.env` holds all keys and is gitignored — check with `git status` before committing config changes.
- `HOMEPAGE_ALLOWED_HOSTS` is a hard allowlist; requests with other `Host` headers are rejected.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `API Error: queryAaaa ENOTFOUND <name>.ts.net` on a widget | The container can't resolve MagicDNS — use an IP or `localhost` in `widget.url`/`ping` (see the two-URL pattern) |
| "Host validation failed" page | Add the exact host:port you're browsing from to `HOMEPAGE_ALLOWED_HOSTS` in `.env`, then `docker compose up -d --force-recreate` |
| custom.js changes don't appear | Hard-refresh; on iOS standalone apps, remove and re-add the home-screen app (Safari caches aggressively) |
| Ask AI: "Could not reach AI" | The endpoint must be reachable from the *browser's* network and allow CORS; test with `curl <AI_URL>` from your laptop/phone network |
| custom.js stopped loading after an image update | Re-run `./scripts/patch-document.sh` |
| Widget stat boxes overflow a narrow card | Already handled (`.service-container { flex-wrap: wrap }` in custom.css); reduce section `columns` in `settings.yaml` if you want fewer wraps |

## Credits

Built on [gethomepage/homepage](https://gethomepage.dev). Icons from [dashboard-icons](https://github.com/homarr-labs/dashboard-icons). Markdown by [marked](https://github.com/markedjs/marked), sanitized by [DOMPurify](https://github.com/cure53/DOMPurify).
