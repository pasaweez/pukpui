# 06 — Items with no printed date

**What to build:** When a label has no date, the User picks one from a calendar or accepts Pukpui's estimate of how long that fresh food keeps. Estimates come from the researched shelf-life table first, then Haiku 5.5 for unknown foods (saved back into the table), and are always Flagged as estimates.

**Blocked by:** 04

**Status:** ready-for-agent

- [x] Researched fresh-food table loaded as seed data — `shelf_life` migration inserts 87 lookup keys from the fridge rows (`days_use`) of `docs/research/fresh-food-shelf-life.md`, Thai names shortened to lookup keys; matched as the longest key contained in the Item name. The research file is still unreviewed/untracked: the developer should review it, then the seed values.
- [x] Card for a no-date Item offers the date picker and, when available, the estimated date — "ปุกปุยกะว่าควรกินก่อน <date>" (today Bangkok + fridge days, `reminder_source` `estimate`), picker preset to it; no close-up request for estimated Items. Accepting = Save all.
- [x] Unknown foods: Haiku returns fridge days + confidence; the result is stored in the table — `src/shelf-life.ts`, `claude-haiku-5-5` effort low, JSON schema; `fridge_days` may be null (not a perishable food), which is not stored. A failed call falls back to the picker.
- [x] Estimated Reminder Dates always carry a Flag — `estimated` replaces `no_reminder_date`.
- [x] Webhook-seam tests with a fake estimator cover table hit, table miss and the picker path — plus estimator failure; 42 pass.
- [x] Live chat check (agent-run, per `conventions.md`): send a fixture photo with no printed date and see the shelf-life-based Reminder Date and its Flag on the card — no fresh-food fixture exists, so sent batch-001 image 21 (Lemon Me lime juice, front only, no date) + batch-004 image 7 (McCormick vanilla, no date) as one batch. Card: "มะนาวแป้น 100% Pure Lime (Lemon Me)" → "ปุกปุยกะว่าควรกินก่อน 10 พ.ย. 69" + estimated Flag (table hit on มะนาว, 10 days); vanilla → Haiku `fridge_days: null` → "ไม่เจอวันหมดอายุบนฉลาก" + picker + close-up request. Cost: label_read $0.00785 + shelf_life_estimate $0.00006. Date picker still unverifiable from the extension; phone sign-off pending.
