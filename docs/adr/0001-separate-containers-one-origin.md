# 1. Separate containers per app, one origin through the tunnel

Date: 2026-10-31. Status: accepted.

## Context

Pukpui runs on one home machine. The monorepo has a backend (`apps/server`) and web frontends (`apps/liff`, later `apps/admin`). The server could serve the frontends' static files itself, but the developer wants each app built and deployed on its own.

## Decision

- Each app has its own Dockerfile and container, run together by Docker Compose (plus Postgres and MinIO).
- `cloudflared` is the only ingress. No container port is published.
- One domain, path-based routing in the tunnel config:
  - `/webhook/line` and `/api/*` go to the server.
  - `/liff/*` goes to the liff container (static files served by Caddy or nginx).
  - `/admin/*` will go to the admin container, when it exists.

## Consequences

- Same origin for frontends and API: no CORS, and session cookies work without cross-site settings.
- Frontends can be rebuilt and redeployed without restarting the server.
- One more container per frontend than "server serves static". Routing lives in the tunnel config, not in code.
- Production runs on the lab host `helix-hs-01` (2026-11-01). The tunnel and its routes belong to the host: its remotely managed tunnel sends `pukpui.helix-code-labs.com` `^/(webhook/line$|api/)` to `http://pukpui-server:3000`, everything else to 404. Pukpui's Compose file brings no `cloudflared`; the server joins the host's external `proxy` network under the alias `pukpui-server`. New routes (`/liff/*`, `/admin/*`) are added on the host's tunnel.
