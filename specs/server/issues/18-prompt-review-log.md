# 18 — Review log of photos where the date was missed

**What to build:** The Operator collects the photos where Pukpui could not find or label the date, so they can become spike fixtures for tuning the label-reader prompt. Example: HBD Sparkling "BF140627" was read as an unlabeled date until "BF" was added to the prompt (v6).

**Blocked by:** 17 (done)

**Status:** ready-for-agent

Rework (developer review): the first version wrote a `case.json` per batch to MinIO and patched it on date fixes; rejected as too complex next to what Postgres already holds. The case is now the Item row; MinIO keeps only the photos.

- [x] Items get `read_flags` (Flags at read time, never changed afterwards) and `prompt_version` when created from a read (migration `item_read_flags`)
- [x] When a read Item has Flag `no_reminder_date` or `unlabeled_date`, its photos are copied to MinIO `review/<userId>/<batchId>/<imageId>.jpg` from the bytes already in memory, because `originals/` expires after 30 days (photo-batch.ts; final Flags, so an estimated fresh-food Item is not logged; a failed write is logged and never costs the card; a merged batch deletes the old batch's review photos)
- [x] The User's later date fix (card date picker or typed set-date) is the expected Reminder Date: `reminder_date` with `reminder_source = "user"`; it clears `flags` but not `read_flags`. No extra write
- [x] Delete-all removes `review/<userId>/` too (it is the User's data)
- [x] `apps/server/scripts/export-review.ts` (`exportReview(db, storage, fixturesDir)`) queries Items whose `read_flags` show a missed date and writes `spikes/label-reader/fixtures/review-<date>-<n>/` per Photo Batch: photos `01.jpg`… (gitignored), `expected.draft.json` in the spike's format with the User's date prefilled, `items.json` listing the exported Item ids so a rerun skips them
- [x] No `review_case` log line: `read_flags` in Postgres answers the same question
- [x] Privacy: spec.md "Review log (ticket 18)" states that photos with an unread date are kept for prompt tuning until the User deletes their data; Operator-only access, nothing public
- [x] Webhook-seam test: flagged Items get `read_flags`/`prompt_version` and review photos, the clean Item none; a date fix leaves `read_flags`; the export picks the flagged Items, fills the User's date and skips them on a rerun; delete-all removes the review photos
- [x] Live chat check: done on the first version (batch-003 Dr.PONG Zinc, export to a spike fixture); not repeated for the rework. Items read before the migration have empty `read_flags`, so the export skips them
