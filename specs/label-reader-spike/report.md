# Label-reader spike — recommendation report

Date: 2026-10-31. Total spend: $7.90 of $20.

## Recommendation

| | |
|---|---|
| Model | Sonnet 5.5 (`claude-sonnet-5-5`) |
| Image long edge | 1024 px (JPEG q85) |
| Effort | low |
| Prompt / schema | `SYSTEM` and `SCHEMA` in `spikes/label-reader/src/read.ts`, version v4 |
| Interpret | `spikes/label-reader/src/interpret.ts` (v4: unlabeled-date fallback) |
| Cost | ~$0.0045 per Item, ~$0.06 per 25-photo Photo Batch |

Result on the test split (43 Items, 3 batches): **90.7% Reminder Date accuracy, zero Silent Errors**. Every wrong Reminder Date carries a Flag. The 95% target was not reached; the developer accepted this result.

## Data

| batch | photos | Items | split |
|---|---|---|---|
| batch-001 | 53 | 26 | test |
| batch-002 | 24 | 12 | test |
| batch-003 | 25 | 13 | tuning |
| batch-004 | 25 | 13 | tuning |
| batch-006 | 12 | 5 | test |

69 Items with developer-approved ground truth. batch-005 does not exist (the name hashes to the tuning split and was left unused when duplicates were removed).

## Round history

| round | change | config | tuning | test |
|---|---|---|---|---|
| pre | v3, model/size sweep on batch-001 only | see below | — | 84.6% best |
| 0 | v3 baseline | sonnet/1024/low | 92.3% (24/26), 0 Silent | — |
| 1 | v4: Interpret falls back to the latest parseable unlabeled date, always Flagged (`unlabeled_date`) | sonnet/1024/low ×2 | 100% (52/52) | 90.7% (78/86), 0 Silent |
| 2 | config sweep | sonnet/1024/medium | 100% | 90.7%, 0 Silent |
| 2 | config sweep | sonnet/1568/medium | 100% | 90.7%, 0 Silent |

Round 0 errors (tuning detail): TEAZEN and KEWPIE print dates with no marker ("2027.01.06"; "181225 / 141026"). The model correctly put them in `unlabeled_dates`, so the fix was in Interpret, not the prompt.

Stopped after round 2: the tuning split has no errors left to diagnose and the test score did not move across configs.

## Per-config comparison (v3, batch-001 only, 26 Items)

| config | Reminder Date | Silent Errors | $/batch (53 photos) |
|---|---|---|---|
| sonnet/1568/low | 84.6% | 0 | 0.228 |
| sonnet/1024/low | 84.6% | 0 | 0.118 |
| sonnet/768/low | 80.8% | 1 | 0.081 |
| haiku/1568/low | 65.4% | 1 | 0.013 |
| haiku/1568/medium | 69.2% | 0 | 0.015 |
| haiku/2576/low | 73.1% | 3 | 0.027 |

- 1024 px matches 1568 px at half the input tokens. 768 px starts losing small BBF print.
- Haiku is ~17× cheaper but 11–19 points less accurate and produces Silent Errors; larger images make Silent Errors worse.
- Effort medium does not help Sonnet.

## Remaining failure patterns

Test-split detail was not opened. From the ground-truth review (where Opus at 2576 px/high made the same mistakes), the hard cases are:

- Dates stamped on lids or caps, apart from the label (Ottogi ketchup lid is EXP).
- Wrong marker type: BBF read as EXP (Lemon Me Farm), BBE/BBD variants.
- Small or low-contrast dot-matrix print (Maggi, tofu, Avo Fresh).
- Ambiguous `DD.MM.YYYY` vs `MM.DD.YYYY` on imported goods (Pop Secret).

### Test-split errors (opened after tuning ended, at the developer's request)

The same 5 Items fail across all v4 configs, every one Flagged: Avo Fresh ×2 (sideways dot-matrix), Lemon Me Farm (year 28 read as 26), Sepphaek lime pickle (faded year digit), Pantai suki sauce (year digit unclear, effort medium only). All are print-quality problems; the developer accepted them as reasonable. Because the test split has now been inspected, any future tuning needs a fresh test batch.

Production suggestion: when an Item has `low_confidence` or `no_reminder_date`, ask the user for a close-up photo of the date.

## Not covered

- No labels with Thai Buddhist Era years, two-digit BE years, or MFG + Shelf Life appeared in the data (checked `raw_text` in the draft logs), so those paths are tested only by unit tests.
- Barcode hits are low (5/53 on batch-001); barcodes are not useful as a matching key yet.
- Prompt caching works: the system prompt (1,519 tokens) is read from cache on back-to-back requests. It saves little because images dominate input.
- Results come from a single household and one photographer.
