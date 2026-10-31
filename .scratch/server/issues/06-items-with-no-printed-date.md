# 06 — Items with no printed date

**What to build:** When a label has no date, the User picks one from a calendar or accepts Pukpui's estimate of how long that fresh food keeps. Estimates come from the researched shelf-life table first, then Haiku 5.5 for unknown foods (saved back into the table), and are always Flagged as estimates.

**Blocked by:** 04

**Status:** ready-for-agent

- [ ] Researched fresh-food table loaded as seed data
- [ ] Card for a no-date Item offers the date picker and, when available, the estimated date
- [ ] Unknown foods: Haiku returns fridge days + confidence; the result is stored in the table
- [ ] Estimated Reminder Dates always carry a Flag
- [ ] Webhook-seam tests with a fake estimator cover table hit, table miss and the picker path
- [ ] Live chat check (agent-run, per `conventions.md`): send a fixture photo with no printed date and see the shelf-life-based Reminder Date and its Flag on the card
