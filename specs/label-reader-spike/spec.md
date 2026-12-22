Status: ready-for-agent

# Spike: reading labels from a Photo Batch with Claude

## Problem Statement

All of Pukpui depends on reading labels from photos. If a date is read wrong and the user trusts it, Pukpui hurts the user instead of helping; if reading is too expensive, the per-user cost doesn't pay off. The developer does not yet know which prompt, model, effort level, and how small an image can be before accuracy drops, so the LINE MVP can't be built with confidence. (PRD phase 2: the pass bar is at least 95% of expiry dates read correctly.)

## Solution

A standalone experiment tool, separate from the real system. It takes Photo Batches the developer photographs, sends them to Claude to read, and measures the results against developer-approved ground truth — both accuracy and token usage — across many configs (model × image size × effort). Every run is logged for later optimization, and an agent iterates on the prompt and code until it finds the cheapest config that passes the bar. The final output is the prompt, schema, and recommended config to lift into the server.

## User Stories

1. As a developer, I want to drop phone photos into a Photo Batch folder as-is, without renaming or converting, so that adding test cases is not a chore
2. As a developer, I want iPhone HEIC files to work directly, so that I don't have to convert them first
3. As a developer, I want a Photo Batch to contain several Items mixed together and unordered, so that test cases look like what users actually send
4. As a developer, I want a script to draft ground truth from full-resolution images using Opus, so that I don't have to type hundreds of fields myself
5. As a developer, I want the draft ground truth in a separate file from approved ground truth, so that an unreviewed draft is never used for scoring by accident
6. As a developer, I want Photo Batches without approved ground truth to be skipped during eval, so that scores are not contaminated
7. As a developer, I want ground truth tracked in git but photos never committed, so that I see the edit history of ground truth without putting hundreds of MB of private photos in the repo
8. As a developer, I want each Item's reading to include product name, which photos belong to it, MFG, EXP, BBF, Shelf Life, unlabeled dates, raw label text, and confidence, so that I can see what the model actually read
9. As a developer, I want fields absent from the label to be null, so that "absent" is distinct from "unreadable" and comparison with ground truth is straightforward
10. As a developer, I want the model to classify the type of every date it sees, so that mistakes like reading MFG as EXP show up in tests instead of disappearing silently
11. As a developer, I want code to compute the Reminder Date itself (EXP → BBF → MFG + Shelf Life), so that deterministic work doesn't depend on AI
12. As a developer, I want month-and-year-only labels converted by code to the last day of the month, so that it matches the PRD and is verifiable
13. As a developer, I want Buddhist Era years and two-digit years converted correctly to ISO, so that Thai labels are read correctly
14. As a developer, I want barcodes read by a library from the original image before resizing, so that the number is either exactly right or absent — never guessed
15. As a developer, I want barcode results sent to Claude as hints for Grouping, so that Grouping is more accurate without Claude reading digits itself
16. As a developer, I want Items whose dates fall outside the PRD range rules or have low confidence to get a Flag, so that the real system's behaviour is simulated
17. As a developer, I want the primary score to be the share of Items whose Reminder Date matches ground truth exactly, so that it matches the PRD's 95% metric
18. As a developer, I want the report to separate Silent Errors from flagged errors, so that the truly dangerous errors are visible
19. As a developer, I want per-field scores (MFG, EXP, BBF, Shelf Life), so that I know where it went wrong, e.g. day/month swapped
20. As a developer, I want a Grouping score, so that I know whether Grouping should become a separate call
21. As a developer, I want product names shown next to ground truth in the report without automatic scoring, so that I can judge by eye whether they're recognizable
22. As a developer, I want extra or missing Items versus ground truth counted and shown, so that no error slips through
23. As a developer, I want to run the full matrix (Sonnet 5.5 / Haiku 5.5 × long edge 2576 / 1568 / 1024 / 768 × effort low / medium), so that I compare accuracy and cost in one go
24. As a developer, I want to run only selected configs or Photo Batches, so that experimenting while editing the prompt is fast and cheap
25. As a developer, I want each config repeatable for several runs, so that I see how unstable results are
26. As a developer, I want token and cost estimates via count_tokens before a real run, so that I don't overspend by accident
27. As a developer, I want every run to log everything (request, raw response, usage, timing, image size before and after resizing, barcode results, prompt version), so that I can come back to optimize and debug
28. As a developer, I want the report to show average tokens and cost per Item and per Photo Batch for every config, so that I can pick the most cost-effective config
29. As a developer, I want cumulative spike spend tracked across runs, so that the $20 budget is not exceeded
30. As a developer, I want Photo Batches split 70% tuning / 30% test with a fixed seed, so that the prompt doesn't memorize the test
31. As a developer, I want the test split report to show only aggregate scores, so that the agent tuning the prompt never sees test-split error details
32. As a tuning agent, I want to see tuning-split error details with raw label text, so that I can diagnose causes and fix the prompt or code precisely
33. As a tuning agent, I want the prompt versioned and every result tied to its version, so that rounds can be compared
34. As a tuning agent, I want to stop and ask the developer at 50% and 90% of budget, so that the developer keeps control of spend
35. As a tuning agent, I want a clear stopping rule (test split ≥ 95% and zero Silent Errors at the cheapest config, or 3 rounds without improvement), so that the loop terminates
36. As a developer, I want the system prompt and schema placed at the start of the request for prompt caching, so that cost matches real usage
37. As a developer, I want Claude's output forced to schema-valid JSON via structured outputs, so that there are no malformed parses
38. As a developer, I want API refusals or errors recorded as failures of that Photo Batch without crashing the whole run, so that the matrix finishes
39. As a developer, I want a final report recommending the prompt, schema, and config for the server, so that they can go straight into the MVP
40. As a developer, I want the prompt, schema, and result-interpretation logic written in TypeScript, so that they move into a same-language server without rewriting

## Implementation Decisions

- A standalone project in the repo's spike folder, TypeScript run with Bun; touches no other code
- Libraries: Anthropic TypeScript SDK, `sharp` (resize / convert HEIC to JPEG quality 85), `zxing-wasm` (barcode reading)
- Modules
  - **Prepare image**: takes one image file and a target long edge; returns the resized JPEG with sizes before and after
  - **Read barcodes**: takes the original image; returns the barcodes found (possibly empty)
  - **Read Photo Batch**: takes the prepared images + barcode hints + config (model, effort, prompt version); calls Claude once per Photo Batch; returns the raw schema output and usage
  - **Interpret** (pure): takes raw output + barcodes + today; returns Items with Reminder Date and Flag
  - **Score** (pure): takes ground truth + interpreted Items; returns per-Item, per-field, and Grouping scores plus error class (correct / flagged error / Silent Error / extra / missing)
  - **Draft ground truth**: runs Read Photo Batch with Opus 5.5 at full size and high effort, writes a draft next to the photos
  - **Eval runner**: loops matrix × Photo Batch × repeats, estimates cost first, logs, tracks cumulative budget, writes reports
- Raw per-Item schema (concept; field names may change during implementation):
  - `name`, `images` (image ids within the batch), `barcode` (chosen from hints, or null), `mfg`, `exp`, `bbf` (ISO `YYYY-MM-DD`, or `YYYY-MM` when the label has only month and year, or null), `shelf_life` (amount + unit, or null), `unlabeled_dates` (dates with no type marker), `raw_text` (the date text as printed on the label), `confidence` (level)
- Reminder Date = EXP if present, else BBF, else MFG + Shelf Life, else the latest unlabeled date (always Flagged), else null; `YYYY-MM` becomes the last day of that month
- Flag rules per the PRD: Reminder Date more than one year before today, more than three years after today, low confidence, or null Reminder Date
- Images are sent with an image id (their order) so the model can refer to them; real file names are not sent
- System prompt + schema are fixed and placed first for prompt caching; per-request parts (images, hints) go last
- Structured outputs via `output_config.format`; check `stop_reason` before reading results
- Test data layout: one folder per Photo Batch containing photos (gitignored) + draft ground truth + approved ground truth (committed); run logs in a runs folder (gitignored)
- The tuning/test split is derived from the Photo Batch name with a fixed seed, so adding new batches never moves existing ones across the split
- $20 total budget, computed from actual usage at each model's per-token price

## Testing Decisions

- A good test checks external behaviour through the public interface only: JSON in, JSON out; never what is called internally
- The single unit-tested seam (with `bun test`, no API calls): **Interpret** and **Score**, covering
  - Reminder Date selection order, including MFG + Shelf Life
  - `YYYY-MM` → last day of month (including February in leap years)
  - every Flag rule and its boundaries
  - classification into correct / flagged error / Silent Error / extra Item / missing Item
  - matching interpreted Items to ground-truth Items
- Prepare image, Read barcodes, and Read Photo Batch are not mocked — the eval on real photos is their test
- No prior art in the repo yet (no code exists) — these tests will be the first example

## Out of Scope

- Duplicate photo removal (add when real batches contain duplicates)
- Grayscale, contrast adjustment, label cropping, other JPEG qualities (next round, once the accuracy drop-off point is known)
- Effort `high` and above (add only if `medium` misses the target)
- AI judging of product names
- Turning natural-language messages into commands, and estimating fresh-food shelf life
- LINE webhook, database, reminders, and every other part of the server
- Sending images via the Batches API or Files API

## Further Notes

- Prices and limits as of 2026-10: Sonnet 5.5 $2 / $10, Haiku 5.5 $0.10 / $0.50, Opus 5.5 $4 / $20 per 1M tokens (input / output); max image 2576 px long edge ≈ 4,784 tokens per image, tokens ≈ width × height ÷ 750 — re-check current pricing before computing the budget
- 5.5 models cannot disable thinking; effort is the control. Haiku 5.5 and Opus 5.5 default to `medium` effort — always set it explicitly
- All terms follow CONTEXT.md: Photo Batch, Item, Grouping, MFG, EXP, BBF, Shelf Life, Reminder Date, Flag, Silent Error
- Risk of Opus-drafted ground truth: if not reviewed carefully, Opus's mistakes become ground truth. Check dates carefully (Buddhist Era years, day/month swaps, MFG vs EXP)
