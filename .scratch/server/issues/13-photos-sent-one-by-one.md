# 13 — Photos sent one by one join the open card

**What to build:** A User who takes photos with the LINE in-app camera sends them one at a time, seconds apart, so each photo became its own Photo Batch and card (date panel on one card, front on another). A photo that arrives while the User's latest card is still unsaved and recent joins that card's Photo Batch: the whole batch is read again and a fresh card replaces the old one.

**Blocked by:** 03, 04, 12 (done)

**Status:** ready-for-agent

- [x] A new photo batch from a User whose latest Photo Batch is unsaved (status "read") and was read less than 5 minutes ago merges with it: one batch with the old photos first, read again as one; the old card's drafts are replaced so its buttons become harmless no-ops (done: `readBatch` claims the latest batch with a conditional delete, cascading its drafts; a Save all tapped first wins and a new batch starts; `createdAt` comes from the injected clock)
- [x] The fresh card says it was updated with the new photo (Thai copy), shows one bubble per Item with the right front photo, and Save all saves the merged batch only once (done: `copy.cardUpdated` text line before the card; a new batch id, so old Save all is a no-op)
- [x] Batches older than 5 minutes, or already saved, start a new Photo Batch as today (done)
- [x] Duplicate checks and MinIO originals still hold (photos stored once; re-read uses stored originals) (done: new photos stored under the new batch, old ones referenced by their original keys and read back from MinIO; the old batch's hashes count as within-batch repeats; a re-send of the unsaved card's own photo still gives a fresh card)
- [x] Webhook-seam tests: date photo then front photo 20 s apart → one Item with the front as hero; stale old-card taps are no-ops; a gap over 5 minutes gives two cards (done: "Photos sent one by one" in `webhook.test.ts`, plus a photo after Save all)
- [x] Live chat check (agent-run, per `conventions.md`): send a date-panel photo, wait ~15 s, send the front photo of the same product; see one updated card (done: batch-006 De La Lita back then front 18 s apart → one batch with both photos, but the hero still showed the back: LINE caches a hero by URL and the barcode-keyed thumbnail kept its URL, so thumbnails are now keyed per Item; rerun with Tatua Chocolate Mousse date panel then front 23 s apart → "ปุกปุยรวมรูปใหม่…" + one bubble "Tatua Chocolate Mousse, ควรบริโภคก่อน 30 มี.ค. 70" with the front as hero; Save all saved it)
