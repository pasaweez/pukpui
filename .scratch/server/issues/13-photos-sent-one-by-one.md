# 13 — Photos sent one by one join the open card

**What to build:** A User who takes photos with the LINE in-app camera sends them one at a time, seconds apart, so each photo became its own Photo Batch and card (date panel on one card, front on another). A photo that arrives while the User's latest card is still unsaved and recent joins that card's Photo Batch: the whole batch is read again and a fresh card replaces the old one.

**Blocked by:** 03, 04, 12 (done)

**Status:** ready-for-agent

- [ ] A new photo batch from a User whose latest Photo Batch is unsaved (status "read") and was read less than 5 minutes ago merges with it: one batch with the old photos first, read again as one; the old card's drafts are replaced so its buttons become harmless no-ops
- [ ] The fresh card says it was updated with the new photo (Thai copy), shows one bubble per Item with the right front photo, and Save all saves the merged batch only once
- [ ] Batches older than 5 minutes, or already saved, start a new Photo Batch as today
- [ ] Duplicate checks and MinIO originals still hold (photos stored once; re-read uses stored originals)
- [ ] Webhook-seam tests: date photo then front photo 20 s apart → one Item with the front as hero; stale old-card taps are no-ops; a gap over 5 minutes gives two cards
- [ ] Live chat check (agent-run, per `conventions.md`): send a date-panel photo, wait ~15 s, send the front photo of the same product; see one updated card
