# 04 — Confirmation card actions

**What to build:** From the confirmation card the User saves everything with one tap, removes an Item, or changes an Item's date with the date picker. Tapping a button on an old card never acts twice.

**Blocked by:** 03

**Status:** done (phone sign-off pending: date picker)

- [x] "Save all" turns the batch's drafts into active Items and replies with confirmation copy — a separate Flex message after the carousels (`a=save&b=<batchId>`); batch `read → saved`, drafts `→ active`, reply `copy.saved(n)` (or `nothingToSave` if every draft was removed)
- [x] Remove drops one draft; date picker sets that draft's Reminder Date — bubble footer: `datetimepicker` (mode `date`, `initial` = Reminder Date, `a=date&i=<itemId>`; date read from `postback.params.date`) and Remove (`a=remove&i=<itemId>`). The card is not re-rendered; the reply names the new date
- [x] Each Item records whether its date was edited before saving (for the 95% "confirmed without edit" metric) — `items.date_edited`, set by the date picker on a draft; label date fields stay as read
- [x] Postbacks on an already-saved or removed draft reply with a harmless no-op message — every action is one conditional `updateMany` (draft / unsaved batch, scoped to the LINE user); 0 rows → `copy.noop`. Postbacks are logged (`event: "postback"`)
- [x] Webhook-seam tests cover save, remove, date change and the repeated-tap cases — 6 tests in "Confirmation card actions" (incl. remove-all-then-save and another user's ids), plus footer/Save-all action shapes on the card; 35 pass
- [x] Live chat check (agent-run, per `conventions.md`): on a card from a fixture batch, tap Remove on one Item, change one date with the date picker, tap Save all, then tap Save all again on the same card and see the no-op reply
  - Sent batch-003 (25 JPEGs, extension split 10/10/5): ONE `photo_batch` (25 photos), one read ($0.0599), 13 Items matching `expected.json` exactly (groups and dates, no double reads), 2 carousels (12 + 1), Save all, close-up text.
  - Remove on Item 13 (Dr.Pong Inner Deo) → "เอา Dr.Pong Inner Deo ออกแล้วน้า 👋", status `removed`.
  - Date picker: the extension opens a "Choose a date" popup pre-filled with `initial` (06/01/2027), but its Done sends the postback WITHOUT `params` (3 tries, logged as `{"data":"a=date&i=…"}` only), so the server replied no-op. Date change via the picker is left for the phone sign-off; the `params.date` path is covered by the seam tests.
  - Save all → "บันทึกแล้ว 12 อย่าง 🎉 …" (12 active, 1 removed, batch saved). Save all again → "อันนี้ปุกปุยจัดการไปแล้วน้า ไม่ต้องกดซ้ำก็ได้ 😊".
  - The extension does not always refresh the chat after a postback reply; reload the page to see it.
