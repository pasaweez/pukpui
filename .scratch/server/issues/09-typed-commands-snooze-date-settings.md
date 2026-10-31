# 09 — Typed commands: snooze, set date, settings

**What to build:** The User can type to snooze an Item ("เลื่อนเตือนนม 2 วัน"), set or fix a date ("ขนมปังหมด 12 พ.ย."), and change advance-notice days or reminder time. Settings changes show the old value against the new one and save only after the User confirms.

**Blocked by:** 07, 08

**Status:** ready-for-agent

- [ ] `snooze_reminder` sets the snooze date; the Item returns in the reminder that day
- [ ] `set_expiry` sets the Reminder Date from typed dates, including Buddhist Era years
- [ ] `update_settings` replies with old-versus-new and a confirm button; nothing changes before the confirm
- [ ] Webhook-seam tests with a fake parser cover each command and the unconfirmed-settings case
- [ ] Live chat check (agent-run, per `conventions.md`): type each command (snooze, set a date, change settings) in Thai and see the right reply and data change
