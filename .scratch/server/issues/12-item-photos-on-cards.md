# 12 — Item photos on cards

**What to build:** Each bubble on the confirmation card and the reminder card shows a small photo of that Item, taken from the photos the User sent, because people recognise their things by sight faster than by name.

**Blocked by:** 03, 07 (done)

**Status:** ready-for-agent

- [x] When a batch is read, each Item gets a thumbnail (1024 px JPEG q85, the Flex image max; 400 px looked blurry) of its front photo, stored in MinIO under the User's prefix and kept as long as the Item exists (not removed by the 30-day `originals/` rule) — done: 400 px JPEG of the front photo (first Item photo without a barcode) at `thumbs/<userId>/<barcode>.jpg` (barcode memory, reused) or `thumbs/<userId>/<itemId>.jpg`; the lifecycle rule only covers `originals/`. Older Items have none.
- [x] The server serves thumbnails at `/api/photos/<token>`; the token is an HMAC (keyed by an existing secret) over the object key, so a guessed URL serves nothing; unknown or deleted keys give 404 — done: `src/photos.ts`; token `<base64url key>.<HMAC-SHA256(BETTER_AUTH_SECRET, "photo:"+key)>`, timing-safe compare; new `PUBLIC_URL` env (HTTPS origin; dev Funnel, prod tunnel domain, `.env.production` needs it). Tunnel already routes `/api/`.
- [x] Confirmation card and reminder card bubbles show the thumbnail as a hero image; Items without one keep today's layout — done: `hero()` in card.ts (full, 4:3, cover); LINE Flex image limits checked in `@line/bot-sdk` FlexImage (HTTPS, JPEG/PNG, ≤1024×1024, ≤10 MB).
- [x] Deleting all data removes thumbnails too (LINE may still show cached images in old chat cards; accepted) — done: covered by the existing `thumbs/<userId>/` prefix delete; test checks the hero URL 404s afterwards.
- [x] Webhook-seam tests: bubble has a hero URL that the server serves; a tampered token gets 404 — done: "Item photos" test (hero served as image/jpeg with the right photo, tampered / malformed / deleted-object tokens 404, reminder bubble has the same hero, photo-less Item keeps today's layout).
- [x] Live chat check (agent-run, per `conventions.md`): send one fixture batch and see photos on the card; trigger a reminder and see photos there — done 2026-10-31 via the Funnel: batch-006 photos 1–4 gave a 2-bubble card, each with its front photo as hero (Sunbites, Fitwin), names and dates match expected.json; Save all; Sunbites set due, today's reminders row deleted, remind_at a minute ahead: the reminder card showed the Sunbites photo; remind_at back to 08:00 and the date restored. Label read $0.013.
