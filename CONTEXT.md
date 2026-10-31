# Pukpui (ปุกปุย)

A LINE OA assistant that remembers expiry dates for kitchen ingredients, both inside and outside the fridge. The user sends label photos; Pukpui reads, records, and reminds.

## Language

### People

**User (ผู้ใช้)**:
A person who uses Pukpui through the LINE chat and LIFF to track their own Items.
_Avoid_: customer, member

**Operator (ผู้ดูแลระบบ)**:
The person who runs Pukpui: monitors usage and changes system settings. Not a User role; an Operator does not track Items through this role.
_Avoid_: admin (as a domain term), owner

### Photos and reading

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
A marker on the saved card (การ์ดที่จำไว้แล้ว) saying Pukpui is unsure about that Item's reading, so the user should check it and fix it with the card's buttons. The Item is saved anyway; there is no confirm step.

**Silent Error (ผิดเงียบ)**:
An Item whose Reminder Date is wrong but carries no Flag, so the user is likely to trust it — the most dangerous kind of error. Items are remembered as soon as they are read (ticket 17), so a Silent Error is caught only if the user reads the saved card.
_Avoid_: false negative

**Review Case (เคสให้ทบทวน)**:
An Item whose date was missed at read time (Flag `no_reminder_date` or `unlabeled_date`, kept in its read Flags) plus its photos, kept for the Operator to turn into spike fixtures for tuning the label-reader prompt. A date the user later sets on such an Item is its expected Reminder Date.

### Label dates

**MFG (วันผลิต)**:
The manufacturing date printed on the label. Not an expiry date.
_Avoid_: production date, made-on (as a field name)

**EXP (วันหมดอายุ)**:
The date the label says the product expires; it should not be consumed after this date.

**BBF (ควรบริโภคก่อน)**:
The date the label says quality is best before. Past it the product may still be fine, but Pukpui never makes that call for the user.
Covers every best-before marker on labels: BBF, BBD, BBE ("best before end", often month and year only), "Best by", "Best if used by". They mean the same thing, so they are one field.
_Avoid_: Best before, BBE, BBD (as field names)

**Shelf Life (อายุสินค้า)**:
The keeping period the label states, counted from MFG, e.g. "consume within 6 months".

**Reminder Date (วันที่ใช้เตือน)**:
The single date per Item that Pukpui counts down to for reminders. Chosen from EXP first, then BBF, then MFG + Shelf Life, then the latest date printed with no marker (always Flagged).
_Avoid_: expiry date (when meaning the system-computed value)
