# 17 — Remember right away, no Save all

**What to build:** The developer wants Pukpui to remember Items as soon as it reads them. The User no longer taps "จำไว้ทั้งหมดเลย!": the card arrives already saved, and its per-Item buttons fix mistakes after the fact.

**Blocked by:** 16 (done)

**Status:** ready-for-agent

- [x] A read Photo Batch saves its Items as active immediately (status "saved"); the separate Save all message is gone; the card ends with one short line in Pukpui's voice saying how many were remembered and that the User can fix any bubble (no emoji, README voice) (batch status "saved", Items "active" in the read path; closing line copy.savedCard)
- [x] Bubble buttons work on saved Items: "แก้วันที่" sets the date (as the typed set-date path does: source "user", Flags cleared, dateEdited); "ไม่เอาอันนี้" removes the Item; repeat taps stay no-ops; old cards' Save all taps reply with a harmless no-op (picker routed into the typed set-date branch, reply expirySet; same date again is a no-op; `a=save` falls through to noop)
- [x] Flagged Items (low confidence, no date, estimated) are saved too and keep their Flag on the card; an Item with no Reminder Date is saved without one, gets no reminder, and shows "ยังไม่มีวัน" in the list command until the User sets a date (list bubble shows copy.noDateYet; reminder tick skips undated Items)
- [x] Photos sent one by one (ticket 13): the merge window now applies to the User's latest batch read < 5 minutes ago whose Items no one has edited or removed; merging replaces those Items. If any was edited/removed, start a new batch (claim is one deleteMany with `items: { none: touched }`; the replaced Items' barcode memory is deleted too, or the merged Item came back "remembered" from itself)
- [x] Barcode memory and thumbnails are written at read time (they used to wait for Save all)
- [x] Duplicate check: photos of Items still active are skipped as today (a batch whose photos all belong to active Items gets alreadySaved before any merge or read)
- [x] Spec and CONTEXT.md updated: the confirmation card becomes a "saved card" with fix buttons (keep the term Flag); note that Silent Errors are now caught only by the User reading the card
- [x] Webhook-seam tests updated/added: batch → Items active with no tap; remove and date change on saved Items; old Save all tap is a no-op; merge only when untouched (77 pass)
- [x] Live chat check (agent-run, per `conventions.md`): send one fixture batch, see the saved card with no Save all button, remove one Item, list all (batch-006 photos 3-4, fitwin bar: the card came back with no Save all, Item already active, closing line "เย้! ปุกปุยจำไว้แล้ว 1 อย่าง ถ้าอันไหนผิด กดแก้ที่การ์ดได้เลยน้า", low_confidence Flag and close-up request kept, side-by-side hero (front left, date right), "ควรบริโภคก่อน 9 ต.ค. 70" matches expected.json; ไม่เอาอันนี้ set it to removed; "ดูของทั้งหมด" listed the other 3 active Items without it; one read and one parse, about $0.017)
