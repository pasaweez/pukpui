# 14 — See everything I have

**What to build:** The User can ask for all their Items, not only the ones expiring within 7 days ("มีของกี่ชิ้นแล้ว", "ดูของทั้งหมด", "มีอะไรบ้าง"), and gets a count plus every active Item, nearest Reminder Date first, with photos.

**Blocked by:** 08, 12 (done)

**Status:** ready-for-agent

- [x] New Haiku command tool `list_all` (keep `list_expiring` for "what's expiring soon"); questions about how many Items there are use it too (done: tool + SYSTEM prompt; `list_expiring` now only "what's expiring soon")
- [x] Reply: a count line, then carousels of the reminder-style bubbles (photo, name, date, หมดแล้ว / เตือนพรุ่งนี้), nearest date first; snoozed Items included and marked (done: `reminderBubble` exported from `reminders/tick.ts`, with a snoozed-until line while a snooze is pending; `textCommand` may return several messages)
- [x] More Items than fit in one reply (5 messages × 12 bubbles, minus the count line) end with a text line saying how many more there are (done: ≤48 Items → count + 4 carousels; more → count + 3 carousels of 12 + `copy.allMore`)
- [x] Empty list gets a friendly Thai reply pointing to sending photos (done: `copy.nothingYet`)
- [x] Webhook-seam tests with a fake parser: count + order, overflow line, empty list (done: "list all" in `webhook.test.ts`)
- [x] Live chat check (agent-run, per `conventions.md`): type "มีของกี่ชิ้นแล้ว" and "ดูของทั้งหมด"; see the count and the cards (done: both typed messages → list_all; reply "ตอนนี้มีของในรายการ 1 อย่างน้า…" + the Tatua reminder bubble with photo, "อีก 150 วัน", หมดแล้ว / เตือนพรุ่งนี้)
