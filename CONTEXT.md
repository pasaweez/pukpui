# Pukpui (ปุกปุย)

A LINE OA assistant that remembers expiry dates for kitchen ingredients, both inside and outside the fridge. The user sends label photos; Pukpui reads, records, and reminds.

## Language

**Photo Batch (ชุดรูป)**:
All photos the user sends into the chat at once. May contain several Items mixed together, in no particular order.
_Avoid_: album, upload

**Item (ชิ้น)**:
One product whose expiry Pukpui tracks. One Item may have several photos in a Photo Batch.
_Avoid_: entry, product (when meaning the tracked thing)

**Grouping (การจัดกลุ่มรูป)**:
Deciding which photos in a Photo Batch belong to which Item.
_Avoid_: pairing, matching

**Flag (คำเตือนบนการ์ด)**:
A marker on the confirmation card saying Pukpui is unsure about that Item's reading, so the user should check it before saving.

**Silent Error (ผิดเงียบ)**:
An Item whose Reminder Date is wrong but carries no Flag, so the user is likely to trust it — the most dangerous kind of error.
_Avoid_: false negative

### Label dates

**MFG (วันผลิต)**:
The manufacturing date printed on the label. Not an expiry date.
_Avoid_: production date, made-on (as a field name)

**EXP (วันหมดอายุ)**:
The date the label says the product expires; it should not be consumed after this date.

**BBF (ควรบริโภคก่อน)**:
The date the label says quality is best before. Past it the product may still be fine, but Pukpui never makes that call for the user.
_Avoid_: Best before

**BBE (ควรบริโภคก่อนสิ้น)**:
"Best before end": a best-before date the label marks with "BBE". Recorded separately from BBF and ranked after it.

**Shelf Life (อายุสินค้า)**:
The keeping period the label states, counted from MFG, e.g. "consume within 6 months".

**Reminder Date (วันที่ใช้เตือน)**:
The single date per Item that Pukpui counts down to for reminders. Chosen from EXP first, then BBF, then BBE, then MFG + Shelf Life.
_Avoid_: expiry date (when meaning the system-computed value)
