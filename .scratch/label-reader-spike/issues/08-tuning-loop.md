# 08 — Tuning loop and recommendation

**What to build:** The agent iterates on the prompt (and Interpret logic where needed) using tuning-split errors, re-running the matrix each round, until it finds the cheapest config that reaches ≥ 95% Reminder Date accuracy with zero Silent Errors on the test split, or 3 rounds pass with no improvement. It ends with a recommendation report: the prompt, schema, and config to use in the server.

**Blocked by:** 02 — Barcodes as hints; 04 — Collect Photo Batches and approve ground truth; 07 — Tuning / test split

**Status:** done — 95% not reached (test 90.7%, zero Silent Errors); developer accepted. See `../report.md`.

- [x] Every prompt change bumps the prompt version; every result references its version
- [x] Diagnosis uses tuning-split detail only; the test split is consulted only for aggregate scores (never open `runs/*eval-test-*` logs)
- [ ] The agent stops and asks the developer at 50% and 90% of the $20 budget
- [ ] Stops on: cheapest passing config found (test ≥ 95%, zero Silent Errors), or 3 rounds without improvement
- [x] Final report: round-by-round history, per-config comparison, recommended prompt/schema/config, and remaining failure patterns
