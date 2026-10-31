# 01 — Walking skeleton: webhook replies

**What to build:** A User who messages the Pukpui [dev] OA (`@147mgygl`) gets a reply from our own server. This sets up the monorepo (Bun workspaces + Vite+, per `conventions.md`), the server app built by an app factory that takes its dependencies (LINE client, clock) so tests can pass fakes, startup config validation, and a signed-webhook endpoint.

**Blocked by:** None — can start immediately

**Status:** ready-for-agent

- [x] Bun workspace with Vite+ (`vp check` runs lint/format/typecheck); if `vp` cannot work with Bun workspaces, fall back to Turborepo and note why in `conventions.md`
- [x] Server starts only when every required env var is present; otherwise exits naming the missing one
- [x] Webhook rejects a bad or missing signature (401) and acknowledges valid requests (200)
- [x] A text message gets a reply via the reply token (placeholder copy in Pukpui voice)
- [x] Webhook-seam test: signed fake payload through `app.request()`, fake LINE client records the reply; bad signature rejected
- [ ] Manual: Tailscale Funnel exposes the dev server; webhook URL set and verified in the OA manager for `@147mgygl` only; a typed message gets the reply on a real phone
- [ ] Live chat check (agent-run, per `conventions.md`): send a text to ปุกปุย [DEV] from the LINE extension in ego-browser and see our server's reply
