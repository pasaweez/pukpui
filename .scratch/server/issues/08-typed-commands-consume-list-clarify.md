# 08 — Typed commands: used up, what's expiring, clarify

**What to build:** The User types in plain Thai. "นมหมดแล้ว" removes the matching Item; when several match, Pukpui asks which with quick-reply buttons including "all of them"; when none match, it says so. "มีอะไรใกล้หมดบ้าง" lists Items due within 7 days, nearest first.

**Blocked by:** 04

**Status:** ready-for-agent

- [ ] Command parser: Haiku 5.5 with tool use, given the text and a compact list of active Items, returns exactly one tool call
- [ ] `consume_item`, `list_expiring` and `ask_clarify` are executed by the server; replies come from templates, except `ask_clarify`'s question
- [ ] Quick-reply choices are postbacks with Item ids, idempotent
- [ ] Webhook-seam tests with a fake parser cover single match, several matches, no match and listing
- [ ] Live chat check (agent-run, per `conventions.md`): type each command (consume, list, an unclear message) in Thai and see the right reply and data change
