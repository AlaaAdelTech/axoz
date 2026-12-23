# Axoz Hub

Official integration marketplace for **Axoz**, unifying curated first-party Axoz integrations with live browsing and safe importing of community skills, MCP servers, and plugins from the official **OpenClaw ClawHub** registry (`https://clawhub.ai`).

## Features
- **Official Axoz Catalog** — First-party verified integrations across channels, commerce, automation, governance, and developer tooling (WhatsApp Cloud API, Telegram, WebChat, Salla, Zid, Shopify, Instagram DM, Scoped MCP Gateway, Signed Webhooks, ZATCA Partner Connector, Customer Service Hub, and Deterministic Flow Studio).
- **Live OpenClaw / ClawHub Explorer** — Real-time backend proxy querying `https://clawhub.ai/api/v1/skills`, `/api/v1/packages`, `/api/v1/search`, and `/api/v1/skills/:slug` with in-memory TTL caching and strict host/parameter validation.
- **Explicit Community Responsibility Safeguard** — Importing any non-official skill, plugin, MCP server, or custom manifest requires acknowledging a concise responsibility notice (enforced both in the UI and on the server).
- **Persistent Installed Library** — Enable, disable, inspect, or remove installed integrations (stored safely on the server in `data/hub-installed.json`).
- **Custom Manifest / HTTPS URL Importer** — Safely inspect and import JSON integration manifests from pasted JSON or validated public HTTPS URLs.
- **English & Native Arabic (`LTR` / `RTL`)** — Auto-detects browser language with seamless manual switching and `localStorage` persistence.

## Development

```bash
npm install
npm run dev
```

Verify types and build:

```bash
npm run lint
npm run build
```
