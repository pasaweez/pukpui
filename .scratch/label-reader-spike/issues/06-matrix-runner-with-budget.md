# 06 — Matrix runner with budget control

**What to build:** A runner that executes every config (model × long edge × effort) against every approved Photo Batch for N repeats — or a selected subset — and writes a comparison report of accuracy, Silent Errors, tokens, and cost per Item and per Photo Batch. Cost is estimated with count_tokens before running, and cumulative spike spend is tracked across runs against the $20 budget.

**Blocked by:** 05 — Score a Photo Batch against ground truth

**Status:** ready-for-agent

- [ ] Default matrix: Sonnet 5.5 / Haiku 5.5 × 2576 / 1568 / 1024 / 768 × effort low / medium, 2 repeats
- [ ] Configs, batches, and repeat count can be narrowed from the command line
- [ ] Estimated cost is shown before running and the run waits for confirmation
- [ ] Actual cost is computed from usage at each model's per-token price and added to a persisted cumulative total
- [ ] The runner warns and stops for confirmation when cumulative spend crosses 50% and 90% of budget
- [ ] A failed or refused request marks that batch as failed in the report without aborting the run
- [ ] Report shows, per config: Reminder Date accuracy, Silent Error count, per-field scores, Grouping score, mean tokens and cost per Item and per batch, and run-to-run variance
