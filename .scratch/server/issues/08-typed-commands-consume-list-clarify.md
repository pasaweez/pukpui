# 08 — Typed commands: used up, what's expiring, clarify

**What to build:** The User types in plain Thai. "นมหมดแล้ว" removes the matching Item; when several match, Pukpui asks which with quick-reply buttons including "all of them"; when none match, it says so. "มีอะไรใกล้หมดบ้าง" lists Items due within 7 days, nearest first.

**Blocked by:** 04

**Status:** ready-for-agent

- [x] Command parser: Haiku 5.5 with tool use, given the text and a compact list of active Items, returns exactly one tool call — `src/commands.ts`; Items go in as a numbered list (name + date) and `consume_item` returns the numbers, so no UUIDs reach the model; `tool_choice: any` + `disable_parallel_tool_use`, strict tools. Logged as `command_parse` with usage and cost.
- [x] `consume_item`, `list_expiring` and `ask_clarify` are executed by the server; replies come from templates, except `ask_clarify`'s question — one match goes through the reminder card's `a=used` postback logic (same reply + undo); `list_expiring` includes Items already past their date; a parser failure gets `copy.notUnderstood`.
- [x] Quick-reply choices are postbacks with Item ids, idempotent — each choice is `a=used&i=<id>` (label: name + Thai date), "หมดทุกอันเลย" is `a=used&i=<id>,<id>…`; `used`/`undo` now take comma-separated ids. At most 7 choices (300-char postback limit).
- [x] Webhook-seam tests with a fake parser cover single match, several matches, no match and listing — plus parser input order, the "all" choice then repeat/undo, out-of-range indexes, ask_clarify and parser failure.
- [x] Live chat check (agent-run, per `conventions.md`): type each command (consume, list, an unclear message) in Thai and see the right reply and data change — "มีอะไรใกล้หมดอายุบ้าง" → `nothingExpiring` (nearest active Item was 8 days out); "วิตามินซีหมดแล้ว" → "เก็บ Vitamin C GPO ออกจากรายการแล้วน้า ✅", Item consumed in the dev DB (restored to active afterwards via SQL); "วันนี้อากาศดีจัง" → Haiku's ask_clarify question in Pukpui's voice; "น้ำมันปลาหมดแล้ว" → `whichOne` for the two Dr.Pong Omega-3 Items (quick replies don't render in the extension; covered by tests). 4 calls, ~1.45k input / 16–139 output tokens each, $0.00072 total. The dev OA also sends LINE's own auto-response ("ขอบคุณที่ส่งข้อความถึงเรา…") before each reply; that's an OA Manager setting, left untouched.
