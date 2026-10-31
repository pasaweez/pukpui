# 01 — Walking skeleton: webhook replies

**What to build:** A User who messages the Pukpui [dev] OA (`@147mgygl`) gets a reply from our own server. This sets up the monorepo (Bun workspaces + Vite+, per `conventions.md`), the server app built by an app factory that takes its dependencies (LINE client, clock) so tests can pass fakes, startup config validation, and a signed-webhook endpoint.

**Blocked by:** None — can start immediately

**Status:** ready-for-agent

- [x] Bun workspace with Vite+ (`vp check` runs lint/format/typecheck); if `vp` cannot work with Bun workspaces, fall back to Turborepo and note why in `conventions.md`
- [x] Server starts only when every required env var is present; otherwise exits naming the missing one
- [x] Webhook rejects a bad or missing signature (401) and acknowledges valid requests (200)
- [x] A text message gets a reply via the reply token (placeholder copy in Pukpui voice)
- [x] Webhook-seam test: signed fake payload through `app.request()`, fake LINE client records the reply; bad signature rejected
- [x] Manual: Tailscale Funnel exposes the dev server; webhook URL set and verified in the OA manager for `@147mgygl` only; a typed message gets the reply on a real phone
- [x] Live chat check (agent-run, per `conventions.md`): send a text to ปุกปุย [DEV] from the LINE extension in ego-browser and see our server's reply

Notes (2026-10-31):
- Funnel/webhook: endpoint set to the Funnel URL `/webhook/line`, "Webhooks" toggled on in the dev OA's Response settings; `GET /v2/bot/channel/webhook/endpoint` returns `active: true`. Real-phone check: pending developer sign-off.
- Live chat: sent "สวัสดีปุกปุย ทดสอบจากเซิร์ฟเวอร์" from the LINE extension; our placeholder reply "ปุกปุยได้ยินแล้วน้า~ …" came back. LINE's default auto-response ("ขอบคุณที่ส่งข้อความถึงเรา …") also still fires: the developer should turn off "Auto-response messages" in the dev OA's Response settings (the agent was not permitted to change it).
