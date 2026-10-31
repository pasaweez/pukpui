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
- [x] Verify LINE delivers images as JPEG; note the result in the spec — 35 of 35 extension uploads arrived as JPEG. Phone HEIC is still unverified (spec.md, "Facts to verify").
- [x] Live chat check (agent-run, per `conventions.md`): send one fixture batch (JPEG copies) as a single Photo Batch; see the loading animation, then one card whose Items match the batch's `expected.json`; also send a batch larger than the bubble limit if fixtures allow — 2026-10-31, through the extension's stubbed `showOpenFilePicker` (see conventions).
  - batch-006 (10 photos, one image set): one Photo Batch and one 5-bubble card. All 5 Items match `expected.json`: names, image grouping and Reminder Dates (BBF 2026-12-28, 2027-10-09, 2027-02-13, 2027-03-30, 2027-03-14). No Flags. 10 originals in MinIO. Cost $0.0272.
  - batch-003 (25 photos, 13 Items): the extension sent sets of 10, 10 and 5, so the server made 3 batches and 3 cards (5+6+6 bubbles plus close-up requests), and the over-12 split was not exercised live (it is covered by a seam test). 11 Items read correctly. The 2 Items straddling set boundaries were split: Clinicare Alcohol Free came out as a correct duplicate, and Dr.PONG B Complex as two Flagged halves. TEAZEN is Flagged `unlabeled_date` with the correct date. Cost $0.0606.
  - Loading animation: the API call succeeded (no warning logged), but the Chrome extension did not show it. Check it on the phone.
