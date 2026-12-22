# 07 — Daily reminder

**What to build:** Once a day at the User's reminder time, Pukpui pushes one message listing every active Item whose Reminder Date (or snooze date) is within the advance window, as a horizontal carousel with "หมดแล้ว" and "เตือนพรุ่งนี้" buttons. Nothing is sent on days with nothing due. Marking an Item used up offers undo.

**Blocked by:** 04

**Status:** ready-for-agent

- [x] In-process tick every minute selects Users whose reminder time (Asia/Bangkok) has passed today, not blocked, with no reminder today (`src/reminders/tick.ts`, started by `setInterval` in `src/index.ts`; snoozed Items wait for their snooze date, Items past their date stay listed)
- [x] Reminder row (unique per User per date) written before the push; LINE message id stored (a failed push is not retried; a day with nothing due still gets a row with empty `item_ids` and no push, so an Item saved later that day waits for tomorrow)
- [x] "หมดแล้ว" marks consumed with an undo button; "เตือนพรุ่งนี้" snoozes one day; both idempotent on old cards (undo is a quick-reply postback; snooze sets tomorrow in Bangkok, a second tap is a no-op)
- [x] Copy never says an Item past its date is safe (past date: "เลยวันที่บนฉลากมา N วันแล้ว เช็กให้ดีก่อนกินน้า")
- [x] Tick tests with a fixed clock: who is pushed, what is in it, and a second tick or restart the same day pushes nothing (`src/reminders/tick.test.ts`, 6 tests; postback tests in `webhook.test.ts`)
- [x] Live chat check (agent-run, per `conventions.md`): with saved Items due soon, set `remind_at` a minute ahead and see exactly one reminder arrive in the chat (2026-10-31, dev DB only: set "Pop Secret Movie Theater Butter" `reminder_date` 2026-11-08 → 2026-11-02 and `remind_at` 08:00 → 19:27. At 19:27:07 Bangkok one carousel arrived in "ปุกปุย [DEV]": one bubble "ควรบริโภคก่อน 2 พ.ย. 69 / อีก 2 วันจะถึงวันที่บนฉลาก" with หมดแล้ว and เตือนพรุ่งนี้; one `reminders` row with the item id and LINE message id. Ticks at 19:28 and 19:29 pushed nothing, still one row. Tapping หมดแล้ว replied "เก็บ Pop Secret Movie Theater Butter ออกจากรายการแล้วน้า ✅" and set the Item consumed; the extension does not show the undo quick reply, so undo and snooze need the phone. Restored afterwards: Item active with 2026-11-08, `remind_at` 08:00; today's reminders row left in place.)
