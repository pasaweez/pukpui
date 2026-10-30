# 01 — Read one Photo Batch end to end

**What to build:** A single command that takes one Photo Batch folder and prints the Items Claude read from it. Photos (JPEG or HEIC, any file name) are resized to one fixed long edge, sent to Claude in one request with a fixed system prompt and a structured-output schema, then passed through **Interpret**, which computes each Item's Reminder Date and Flag. Every run writes a full log. This is the tracer bullet the rest of the spike builds on. See the parent spec for the schema concept and rules.

**Blocked by:** None — can start immediately (needs at least one Photo Batch on disk to demo)

**Status:** done

- [x] Standalone TypeScript project run with Bun, separate from any other code; photo and run-log folders are gitignored
- [x] HEIC and JPEG inputs both work; images are resized to the configured long edge as JPEG quality 85
- [x] Model and effort are configurable; effort is always sent explicitly
- [x] Output uses structured outputs; `stop_reason` is checked and refusals/errors are reported, not crashed on
- [x] System prompt and schema are fixed and placed first so prompt caching applies; the prompt carries a version id
- [x] Per Item: name, image ids, MFG, EXP, BBF, Shelf Life, unlabeled dates, raw label text, confidence — absent fields are null
- [x] Interpret computes Reminder Date (EXP → BBF → MFG + Shelf Life → null) and converts `YYYY-MM` to the last day of the month
- [x] Interpret applies Flag rules: Reminder Date > 1 year before today, > 3 years after today, low confidence, or null
- [x] Log per run: request (minus image bytes), raw response, usage, latency, image sizes before/after, prompt version, config
- [x] `bun test` covers Interpret through its public interface (JSON in, JSON out), including leap-year February and every Flag boundary
