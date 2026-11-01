# 11 — Compose deployment

**What to build:** The Operator starts the whole stack on the home machine with one Compose command: server, Postgres, MinIO and cloudflared, with no ports published (ADR 0001). Migrations apply before the server starts.

**Blocked by:** 03

**Status:** ready-for-agent

- [x] Server Dockerfile: Prisma client generated at build; migrations applied before start — `apps/server/Dockerfile` (`oven/bun:1-slim`, linux/arm64 image 1.07 GB); on an empty Postgres all 6 migrations applied, then the server started. sharp and zxing-wasm checked in the image with `--network none` (zxing now loads its bundled .wasm).
- [x] Compose file with server, postgres, minio (named volumes) and cloudflared; `.env.production` via `env_file` — `compose.prod.yaml`, project `pukpui-prod`, no published ports; run with `--env-file .env.production` (see conventions.md Deployment).
- [x] Health check endpoint used by Compose — `GET /health`; server healthy in about 5 s; cloudflared waits for it.
- [x] Tunnel routes `/webhook/line` and `/api/*` to the server — `infra/cloudflared.yml`; `cloudflared tunnel ingress rule` sends `/webhook/line` and `/api/auth/ok` to `server:3000`, `/liff/x`, `/health` and `/webhook/line2` to 404. Local config only applies to a locally managed tunnel. Superseded 2026-11-01: `cloudflared` and `infra/cloudflared.yml` are gone; the same rule lives on `helix-hs-01`'s remotely managed tunnel, targeting `pukpui-server:3000` on the host's `proxy` network (ADR 0001, conventions.md Deployment).
- [x] Manual: stack starts from a clean machine checkout and answers a webhook through the tunnel — done 2026-11-01 by HELIX Home Lab `pukpui-deploy` ticket 02: image `620c3e1` from GHCR on `helix-hs-01`, 8 migrations applied on an empty Postgres, unsigned `POST /webhook/line` through the tunnel answers 401, LINE's webhook test for the production OA answers 200.
- [x] Live chat check (agent-run, per `conventions.md`): with the Compose stack serving the dev webhook, repeat the text check (01) and one fixture batch (03) — prod definition on the dev `.env`, server published on 3001 by an uncommitted override, Funnel pointed at 3001 (restored to 3000 afterwards). "สวัสดี" got the ask_clarify reply ("สวัสดีน้า ปุกปุยช่วยได้หลายอย่างเลย ..."); batch-006 (10 JPEGs) got a 5-Item card matching `expected.json` (Sunbites Daily Nuts, fitwin Pistachio & Cream, De La Lita Whole Wheat Chips, Tatua Chocolate Mousse, Tatua Dairy Whip). API cost $0.0276.
