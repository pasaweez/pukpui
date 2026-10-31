# 14 — See everything I have

**What to build:** The User can ask for all their Items, not only the ones expiring within 7 days ("มีของกี่ชิ้นแล้ว", "ดูของทั้งหมด", "มีอะไรบ้าง"), and gets a count plus every active Item, nearest Reminder Date first, with photos.

**Blocked by:** 08, 12 (done)

**Status:** ready-for-agent

- [ ] New Haiku command tool `list_all` (keep `list_expiring` for "what's expiring soon"); questions about how many Items there are use it too
- [ ] Reply: a count line, then carousels of the reminder-style bubbles (photo, name, date, หมดแล้ว / เตือนพรุ่งนี้), nearest date first; snoozed Items included and marked
- [ ] More Items than fit in one reply (5 messages × 12 bubbles, minus the count line) end with a text line saying how many more there are
- [ ] Empty list gets a friendly Thai reply pointing to sending photos
- [ ] Webhook-seam tests with a fake parser: count + order, overflow line, empty list
- [ ] Live chat check (agent-run, per `conventions.md`): type "มีของกี่ชิ้นแล้ว" and "ดูของทั้งหมด"; see the count and the cards
