# 11 — Compose deployment

**What to build:** The Operator starts the whole stack on the home machine with one Compose command: server, Postgres, MinIO and cloudflared, with no ports published (ADR 0001). Migrations apply before the server starts.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] Server Dockerfile: Prisma client generated at build; migrations applied before start
- [ ] Compose file with server, postgres, minio (named volumes) and cloudflared; `.env.production` via `env_file`
- [ ] Health check endpoint used by Compose
- [ ] Tunnel routes `/webhook/line` and `/api/*` to the server
- [ ] Manual: stack starts from a clean machine checkout and answers a webhook through the tunnel
- [ ] Live chat check (agent-run, per `conventions.md`): with the Compose stack serving the dev webhook, repeat the text check (01) and one fixture batch (03)
