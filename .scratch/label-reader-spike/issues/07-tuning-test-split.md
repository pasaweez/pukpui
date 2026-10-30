# 07 — Tuning / test split

**What to build:** Approved Photo Batches are split 70% tuning / 30% test, derived from the batch name with a fixed seed so adding batches never moves existing ones. Reports show full error detail for the tuning split but only aggregate scores for the test split.

**Blocked by:** 06 — Matrix runner with budget control

**Status:** ready-for-agent

- [ ] Split is deterministic from batch name + seed; adding a batch doesn't change others' assignment
- [ ] Test-split output contains aggregate metrics only — no per-Item details, raw text, or names
- [ ] Tuning-split output contains full per-Item error detail including raw label text
- [ ] The split each batch belongs to is visible in listings
