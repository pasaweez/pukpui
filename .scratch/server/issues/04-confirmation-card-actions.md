# 04 — Confirmation card actions

**What to build:** From the confirmation card the User saves everything with one tap, removes an Item, or changes an Item's date with the date picker. Tapping a button on an old card never acts twice.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] "Save all" turns the batch's drafts into active Items and replies with confirmation copy
- [ ] Remove drops one draft; date picker sets that draft's Reminder Date
- [ ] Each Item records whether its date was edited before saving (for the 95% "confirmed without edit" metric)
- [ ] Postbacks on an already-saved or removed draft reply with a harmless no-op message
- [ ] Webhook-seam tests cover save, remove, date change and the repeated-tap cases
- [ ] Live chat check (agent-run, per `conventions.md`): on a card from a fixture batch, tap Remove on one Item, change one date with the date picker, tap Save all, then tap Save all again on the same card and see the no-op reply
