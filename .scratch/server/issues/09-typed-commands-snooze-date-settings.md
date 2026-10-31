# 09 — Typed commands: snooze, set date, settings

**What to build:** The User can type to snooze an Item ("เลื่อนเตือนนม 2 วัน"), set or fix a date ("ขนมปังหมด 12 พ.ย."), and change advance-notice days or reminder time. Settings changes show the old value against the new one and save only after the User confirms.

**Blocked by:** 07, 08

**Status:** ready-for-agent

- [x] `snooze_reminder` sets the snooze date; the Item returns in the reminder that day (Haiku answers an absolute CE date from today's Bangkok date in the prompt; one match acts at once, several get a pick reusing the card's `snooze` postback with `d=`; tested through `remindTick`: absent the day before, present that day)
- [x] `set_expiry` sets the Reminder Date from typed dates, including Buddhist Era years (prompt asks for CE; the server also folds a year ≥ 2400 by −543; a new date clears any snooze; `dateEdited` untouched since it is the card metric)
- [x] `update_settings` replies with old-versus-new and a confirm button; nothing changes before the confirm (Flex bubble, not a quick reply; `a=settings&n=&t=` postback validated with the same zod schema; repeat tap is a no-op; values already set get a "already like this" reply)
- [x] Webhook-seam tests with a fake parser cover each command and the unconfirmed-settings case (6 new tests; 62 pass)
- [x] Live chat check (agent-run, per `conventions.md`): type each command (snooze, set a date, change settings) in Thai and see the right reply and data change (2026-10-31, dev OA)
  - "เลื่อนเตือน Vitamin C ไป 2 วัน" → "…Vitamin C GPO อีกทีวันที่ 2 พ.ย. 69…"; DB snooze_until 2026-11-02.
  - "ชา Puer หมดอายุ 15 ม.ค. 70" → "แก้วันที่ของ Teazen Puer Tea เป็น 15 ม.ค. 70…"; DB reminder_date 2027-01-15 (Haiku folded the BE year itself).
  - "เตือนตอน 7 โมงเช้า" → Flex "เวลาเตือน: 08:00 น. → 07:00 น." with a confirm button; profile still 08:00 until the tap, 07:00 after. "เตือนล่วงหน้า 5 วัน" → "3 วัน → 5 วัน", confirmed, 5; a second tap got the no-op reply.
  - Restored: "เตือนล่วงหน้า 3 วัน ตอน 8 โมงเช้า" (both rows on one card) confirmed → 3 / 08:00. Item changes undone in SQL (Vitamin C GPO snooze_until null, Teazen Puer Tea back to 2027-01-06).
  - Several-match picks are quick replies, which the extension does not render: covered by tests only.
  - Haiku cost: 5 `command_parse` calls, about 2,700 input + 65-93 output tokens each, $0.00154 total.
