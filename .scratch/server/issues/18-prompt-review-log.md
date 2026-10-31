# 18 — Review log of photos where the date was missed

**What to build:** The Operator collects the photos where Pukpui could not find or label the date, so they can become spike fixtures for tuning the label-reader prompt. Example: HBD Sparkling "BF140627" was read as an unlabeled date until "BF" was added to the prompt (v6).

**Blocked by:** 17 (done)

**Status:** ready-for-agent

- [ ] When a read Item has Flag `no_reminder_date` or `unlabeled_date`, the server copies that Item's original photos and a `case.json` (prompt version, raw reader output for the Item, barcode hints, Flags, read time; no LINE user id, no name of the User) to MinIO under `review/<userId>/<batchId>/`. Not under the 30-day `originals/` rule
- [ ] When the User later fixes that Item's date (card date picker or typed set-date), the correction is added to its `case.json` as the expected Reminder Date: a free ground-truth label
- [ ] Delete-all removes `review/<userId>/` too (it is the User's data)
- [ ] One `bun` script exports review cases into `spike/label-reader/fixtures/review-<date>-<n>/` (photos + `expected.draft.json` in the spike's format, prefilled from the correction when there is one), so the existing spike runner can score a new prompt against them; it skips cases already exported. Photos stay gitignored as today
- [ ] A `review_case` log line per case (event, flags, prompt version), no photo bytes
- [ ] Privacy: README or spec states that photos with an unread date are kept for prompt tuning until the User deletes their data; Operator-only access (MinIO credentials), nothing public
- [ ] Webhook-seam tests: a no-date Item writes the case; a clean Item writes nothing; a later date fix updates `case.json`; delete-all removes it
- [ ] Live chat check (agent-run, per `conventions.md`): send a fixture photo whose date is unreadable or unlabeled; see the case in MinIO; run the export script and see the fixture folder
