# 07 — Daily reminder

**What to build:** Once a day at the User's reminder time, Pukpui pushes one message listing every active Item whose Reminder Date (or snooze date) is within the advance window, as a horizontal carousel with "หมดแล้ว" and "เตือนพรุ่งนี้" buttons. Nothing is sent on days with nothing due. Marking an Item used up offers undo.

**Blocked by:** 04

**Status:** ready-for-agent

- [ ] In-process tick every minute selects Users whose reminder time (Asia/Bangkok) has passed today, not blocked, with no reminder today
- [ ] Reminder row (unique per User per date) written before the push; LINE message id stored
- [ ] "หมดแล้ว" marks consumed with an undo button; "เตือนพรุ่งนี้" snoozes one day; both idempotent on old cards
- [ ] Copy never says an Item past its date is safe
- [ ] Tick tests with a fixed clock: who is pushed, what is in it, and a second tick or restart the same day pushes nothing
- [ ] Live chat check (agent-run, per `conventions.md`): with saved Items due soon, set `remind_at` a minute ahead and see exactly one reminder arrive in the chat
