# 05 — Duplicate photos and barcode memory

**What to build:** Duplicate photos in a Photo Batch are ignored. Barcodes are read by a library, not the AI. When a User buys a product again, a photo of the back alone is enough: the remembered name and front thumbnail are reused.

**Blocked by:** 04

**Status:** ready-for-agent

- [x] Exact duplicate photos (same content hash) are dropped before reading
  - SHA-256 per photo, stored as `photo_batches.photo_hashes`. Dropped before storing, numbering and reading: repeats within the batch, and photos already in one of the User's *saved* batches (interpretation of the live-check bullet; an unsaved card's photos can be sent again). An all-duplicate batch is not read and gets `copy.alreadySaved`. Logged as `photo_batch_dedup` (hash prefixes).
- [x] Barcodes read with zxing-wasm (as in the spike) and passed to the label reader
  - `src/label-reader/barcode.ts` (spike's retail formats, full size then 2000 px). Hints are formatted as in the spike's `buildRequest`; prompt v4 already had the hints paragraph, so no prompt change. `interpret()` now gets the barcode values (before, every barcode was dropped).
- [x] On save, barcode → product name + front thumbnail (`thumbs/` prefix) is remembered
  - `barcodes` table keyed per User (`user_id`, `code`) so thumbnails stay private and cascade with the User. Front = the Item's first photo with no barcode on it (`ponytail:` heuristic); the 320 px thumbnail is written at read time to `thumbs/<userId>/<code>.jpg`, the row is created on Save all (first save wins).
- [x] A later Item with a known barcode uses the remembered name and thumbnail
  - Card shows the remembered name plus a "remembered" note; the Item's `thumb_key` is the remembered one.
- [x] Webhook-seam tests cover duplicates and a repeat purchase
  - Within-batch duplicate; saved-batch resend (unsaved resend is read again); repeat purchase with a real EAN-13 image from `zxing-wasm/writer`. 38 tests green.
- [x] Live chat check (agent-run, per `conventions.md`): send an already-saved fixture batch again and see the duplicate handling; send a barcode photo of a saved product and see the remembered name
  - The batch-003 save from ticket 04 predates hashes, so a fresh pair was used: batch-003 images 14+15 (Dr.PONG Omega-3 front + back, EAN 8859542702970). Card "Dr.PONG Daily Omega-3 Odourless Fish Oil 1000 mg, หมดอายุ 1 พ.ย. 70", barcode stored; Save all → `barcodes` row.
  - Same two JPEGs sent again → both dropped (same hashes: LINE's re-encode is byte-deterministic), no read, reply "รูปชุดนี้ปุกปุยบันทึกไว้แล้วน้า ไม่ต้องส่งซ้ำก็ได้ 😊".
  - Back only, resized to 1400 px (new bytes) → card with the remembered name and the "ปุกปุยจำของชิ้นนี้ได้ ใช้ชื่อเดิมจากครั้งก่อนน้า" note, remembered `thumb_key`.
  - API: $0.0086 + $0.0035 (`label_read`). Phone sign-off still open (does a re-sent phone photo hash the same?).
