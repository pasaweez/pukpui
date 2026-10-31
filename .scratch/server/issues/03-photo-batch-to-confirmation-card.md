# 03 — Photo Batch to confirmation card

**What to build:** A User sends label photos (any number, any order, no command first) and gets one confirmation card listing each Item read, with its name, Reminder Date and Flags. Pukpui shows the loading animation while reading. Items are held as drafts on the Photo Batch.

**Blocked by:** 02

**Status:** ready-for-agent

- [x] Photo Batch closes when the image-set total arrives, or 3 seconds after the last photo when there is no image set; one reply per batch using the last event's reply token — `src/line/photo-batch.ts`, in-process per LINE user, timers through the injected `schedule`. An incomplete image set closes after 30 s. Photos are ordered by `imageSet.index`. The loading animation (60 s, the API maximum) starts when the read starts.
- [x] Original photos stored in MinIO (Compose service, `photos` bucket, `originals/` prefix) — `originals/<userId>/<batchId>/<imageId>.<ext>`; a 30-day lifecycle rule is set by `minio-init` (Chainguard images, see conventions)
- [x] Label reader copied from the spike (Sonnet 5.5, effort low, 1024 px JPEG q85, prompt v4) with `sharp` replacing `sips`; token usage logged per call — `src/label-reader/read.ts`, which logs a `label_read` JSON line with usage, cost and latency. Barcode hints are always "none found" until ticket 05.
- [x] New Flags: date more than 1 year past or more than 3 years ahead; month-year-only dates resolve to month end with a note — the range Flags were already in the spike. The new `notes: ["month_end"]` is added when the Reminder Date came from a YYYY-MM EXP, BBF or unmarked date (month-only MFG counts from day 1, so it gets no note).
- [x] Items saved as drafts with raw text, confidence, every label date field, Reminder Date and Flags — `items` table (plus notes and image ids); `photo_batches` holds the photo keys
- [x] Flex carousel card; split into several carousels if a batch exceeds LINE's bubble limit (verify the limit) — the Messaging API reference says a carousel holds at most 12 bubbles (50 KB of JSON) and a reply holds at most 5 messages. Messages beyond the first 5 are pushed.
- [x] If the reply token has expired, fall back to one push and log it — when LINE returns 400 "Invalid reply token", the server pushes and logs `reply_token_expired`
- [x] Items with `low_confidence` or `no_reminder_date` prompt for a close-up photo — a text message after the carousel names those Items
- [x] Interpret unit tests carried over and extended for the new rules; webhook-seam test with a fake label reader — 12 interpret tests; 7 Photo Batch seam tests covering the 3 s close, image-set close and order, over 12 Items, range Flags, expired token, empty or failed read, and an unknown sender
- [ ] Verify LINE delivers images as JPEG; note the result in the spec
- [ ] Live chat check (agent-run, per `conventions.md`): send one fixture batch (JPEG copies) as a single Photo Batch; see the loading animation, then one card whose Items match the batch's `expected.json`; also send a batch larger than the bubble limit if fixtures allow
