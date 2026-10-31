# 03 — Photo Batch to confirmation card

**What to build:** A User sends label photos (any number, any order, no command first) and gets one confirmation card listing each Item read, with its name, Reminder Date and Flags. Pukpui shows the loading animation while reading. Items are held as drafts on the Photo Batch.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] Photo Batch closes when the image-set total arrives, or 3 seconds after the last photo when there is no image set; one reply per batch using the last event's reply token
- [ ] Original photos stored in MinIO (Compose service, `photos` bucket, `originals/` prefix)
- [ ] Label reader copied from the spike (Sonnet 5.5, effort low, 1024 px JPEG q85, prompt v4) with `sharp` replacing `sips`; token usage logged per call
- [ ] New Flags: date more than 1 year past or more than 3 years ahead; month-year-only dates resolve to month end with a note
- [ ] Items saved as drafts with raw text, confidence, every label date field, Reminder Date and Flags
- [ ] Flex carousel card; split into several carousels if a batch exceeds LINE's bubble limit (verify the limit)
- [ ] If the reply token has expired, fall back to one push and log it
- [ ] Items with `low_confidence` or `no_reminder_date` prompt for a close-up photo
- [ ] Interpret unit tests carried over and extended for the new rules; webhook-seam test with a fake label reader
- [ ] Verify LINE delivers images as JPEG; note the result in the spec
- [ ] Live chat check (agent-run, per `conventions.md`): send one fixture batch (JPEG copies) as a single Photo Batch; see the loading animation, then one card whose Items match the batch's `expected.json`; also send a batch larger than the bubble limit if fixtures allow
