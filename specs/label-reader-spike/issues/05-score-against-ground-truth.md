# 05 — Score a Photo Batch against ground truth

**What to build:** A command that reads a Photo Batch and scores the result against its approved ground truth, printing per-Item and per-field results, Grouping accuracy, and an error class for each Item: correct, flagged error, Silent Error, extra Item, or missing Item. Product names are shown next to ground truth without being scored.

**Blocked by:** 03 — Draft ground truth with Opus

**Status:** done

- [x] Primary metric: share of Items whose Reminder Date exactly matches ground truth
- [x] Silent Errors (wrong Reminder Date, no Flag) are reported separately from flagged errors
- [x] Per-field exact-match scores for MFG, EXP, BBF, Shelf Life (null vs null counts as a match)
- [x] Grouping score: an Item's image set must equal ground truth
- [x] Interpreted Items are matched to ground-truth Items; unmatched ones count as extra or missing
- [x] `bun test` covers Score through its public interface, including every error class and matching edge cases
