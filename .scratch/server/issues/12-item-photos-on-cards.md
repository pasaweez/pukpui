# 12 — Item photos on cards

**What to build:** Each bubble on the confirmation card and the reminder card shows a small photo of that Item, taken from the photos the User sent, because people recognise their things by sight faster than by name.

**Blocked by:** 03, 07 (done)

**Status:** ready-for-agent

- [ ] When a batch is read, each Item gets a thumbnail (~400 px JPEG) of its front photo, stored in MinIO under the User's prefix and kept as long as the Item exists (not removed by the 30-day `originals/` rule)
- [ ] The server serves thumbnails at `/api/photos/<token>`; the token is an HMAC (keyed by an existing secret) over the object key, so a guessed URL serves nothing; unknown or deleted keys give 404
- [ ] Confirmation card and reminder card bubbles show the thumbnail as a hero image; Items without one keep today's layout
- [ ] Deleting all data removes thumbnails too (LINE may still show cached images in old chat cards; accepted)
- [ ] Webhook-seam tests: bubble has a hero URL that the server serves; a tampered token gets 404
- [ ] Live chat check (agent-run, per `conventions.md`): send one fixture batch and see photos on the card; trigger a reminder and see photos there
