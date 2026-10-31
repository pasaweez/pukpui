# Copy review (ticket 16)

Every User-facing string that changed, edited with the `/no-ai-slop` skill (edit job) against the README voice ("น้ำเสียงปุกปุย", now with no emoji). Keys are in `apps/server/src/copy.ts` unless noted. Strings not listed were already in Pukpui's voice and are unchanged.

Patterns:

- **emoji**: the developer's no-emoji decision (the old rule allowed one per message).
- **system word**: system wording instead of the friend's (README: "จำไว้เลย!" not "บันทึก", "อย่าง" not "รายการ"; also เรียบร้อย, จัดการ, ไม่สำเร็จ, การตั้งค่า as a subject).
- **capability list**: a generic list of everything Pukpui can do instead of one specific question.
- **comma list**: a Thai list joined with ", ".
- **name blur**: a product name with spaces runs into the next phrase ("อ๊ะ คนอร์ ซุปก้อนรสหมู ปุกปุยอ่าน…").
- **parenthetical instruction**: an instruction tucked into brackets like a system note.
- **stiff phrasing**: word-for-word, form-like Thai.

| Key | Before | After | Pattern |
| --- | --- | --- | --- |
| greeting | สวัสดีจ้า ปุกปุยเองน้า ⭐ (…) | สวัสดีจ้า ปุกปุยเองน้า (…) | emoji |
| notUnderstood | งือ ปุกปุยยังไม่เข้าใจเลย 🥺 บอกได้นะว่าอะไรหมดแล้ว เช่น "นมหมดแล้ว" ถามว่า "มีอะไรใกล้หมดอายุบ้าง" หรือ "เลื่อนเตือนนม 2 วัน" ก็ได้น้า | งือ ปุกปุยยังไม่เข้าใจเลย ลองพิมพ์อีกทีได้ไหมน้า เช่น "นมหมดแล้ว" หรือ "เลื่อนเตือนนม 2 วัน" | emoji, capability list |
| noMatch | อืม ปุกปุยหา {name} ในรายการไม่เจอเลยน้า 🤔 | อืม ปุกปุยหา {name} ในของที่จำไว้ไม่เจอเลยน้า | emoji, system word |
| whichOne.used | มี {name} หลายอันเลย อันไหนหมดแล้วน้า? 👇 | มี {name} หลายอันเลย อันไหนหมดแล้วน้า? | emoji |
| whichOne.snooze | … จะให้เลื่อนเตือนอันไหนน้า? 👇 | … จะให้เลื่อนเตือนอันไหนน้า? | emoji |
| whichOne.expiry | … จะแก้วันที่อันไหนน้า? 👇 | … จะแก้วันที่อันไหนน้า? | emoji |
| snoozedUntil | โอเคจ้า ปุกปุยจะมาสะกิดเรื่อง {name} อีกทีวันที่ {date} น้า ⏰ | (same without ⏰) | emoji |
| expirySet | แก้วันที่ของ {name} เป็น {date} แล้วน้า ✏️ | แก้วันที่ของ {name} เป็น {date} แล้วน้า | emoji |
| settingsAsk | จะเปลี่ยนการตั้งค่าแบบนี้ใช่ไหมน้า? 🛠️ | จะให้ปุกปุยเปลี่ยนแบบนี้ใช่ไหมน้า? | emoji, system word |
| confirm (button) | ใช่เลย เปลี่ยนเลย ✅ | ใช่เลย เปลี่ยนเลย | emoji |
| settingsSaved | ตั้งค่าใหม่เรียบร้อยแล้วน้า ✨ | ปุกปุยเปลี่ยนให้แล้วน้า | emoji, system word |
| settingsSame | ตอนนี้ปุกปุยตั้งไว้แบบนี้อยู่แล้วน้า 😊 | ตอนนี้ปุกปุยตั้งไว้แบบนี้อยู่แล้วน้า | emoji |
| deleteAsk | จะให้ปุกปุยลบข้อมูลทั้งหมดของเราจริงๆ ใช่ไหมน้า? 🥺 | (same without 🥺) | emoji |
| deleteWhat | ของทุกอย่างในรายการ รูปฉลาก และการตั้งค่า จะหายไปหมดเลย กู้คืนไม่ได้นะ | ของทุกอย่างที่ปุกปุยจำไว้ รูปฉลาก และการตั้งค่าจะหายหมดเลย กู้คืนไม่ได้นะ | system word, Thai spacing |
| deleteConfirm (button) | ลบทั้งหมดเลย 🗑️ | ลบทั้งหมดเลย | emoji |
| deletedAll | ลบข้อมูลทั้งหมดเรียบร้อยแล้วน้า 👋 ถ้าอยาก… | ลบข้อมูลทั้งหมดแล้วน้า ถ้าอยาก… | emoji, system word |
| allCount (text + altText) | ตอนนี้มีของในรายการ {n} อย่างน้า 📋 เรียงจากใกล้ถึงวันก่อนเลย | ตอนนี้ปุกปุยจำของไว้ {n} อย่างน้า เรียงจากใกล้ถึงวันก่อนเลย | emoji, system word |
| allMore | ยังมีอีก {n} อย่างที่ใส่ไม่พอในข้อความนี้น้า 🙏 | ยังมีอีก {n} อย่างที่ใส่ไม่ลงน้า | emoji, stiff phrasing |
| nothingYet | ตอนนี้ยังไม่มีของในรายการเลยน้า ถ่ายรูปฉลากส่งมาได้เลย ปุกปุยจะช่วยจำวันหมดอายุให้ 📸 | ปุกปุยยังไม่ได้จำของอะไรไว้เลยน้า ถ่ายรูปฉลากส่งมาได้เลย เดี๋ยวปุกปุยจำวันหมดอายุให้ | emoji, system word |
| nothingExpiring | … สบายใจได้ 😊 | … สบายใจได้ | emoji |
| expiring | ของที่ใกล้ถึงวันใน 7 วันนี้ 📋 | ของที่ใกล้ถึงวันใน 7 วันนี้จ้า | emoji (header read like a system title; จ้า makes it Pukpui's) |
| cardAlt | ปุกปุยอ่านฉลากได้ {n} อย่าง ✨ ช่วยเช็กอีกทีน้า | ปุกปุยอ่านฉลากได้ {n} อย่าง ช่วยเช็กอีกทีน้า | emoji |
| saveAll (button + altText) | บันทึกทั้งหมดเลย ✨ | จำไว้ทั้งหมดเลย! | emoji, system word |
| cardUpdated | ปุกปุยรวมรูปใหม่เข้ากับการ์ดเมื่อกี้ให้แล้วน้า ✨ นี่การ์ดอันใหม่ ใช้อันนี้ได้เลย 👇 | ปุกปุยรวมรูปใหม่กับรูปเมื่อกี้ให้แล้วน้า ใช้การ์ดอันใหม่นี้ได้เลย | emoji, stiff phrasing |
| saved | บันทึกแล้ว {n} อย่าง 🎉 ใกล้หมดอายุเมื่อไหร่ ปุกปุยจะมาสะกิดน้า | เย้! ปุกปุยจำไว้แล้ว {n} อย่าง ใกล้ถึงวันเมื่อไหร่จะมาสะกิดน้า | emoji, system word |
| nothingToSave | ชุดนี้ไม่เหลือของให้บันทึกแล้วน้า ถ้ามีของใหม่ ถ่ายรูปส่งมาได้เลย 📸 | ชุดนี้ไม่เหลือของให้จำแล้วน้า มีของใหม่เมื่อไหร่ ถ่ายรูปส่งมาได้เลย | emoji, system word |
| removed | เอา {name} ออกแล้วน้า 👋 | เอา {name} ออกแล้วน้า | emoji |
| dateChanged | แก้วันที่ของ {name} เป็น {date} แล้วน้า ✏️ (กดบันทึกทั้งหมดเพื่อเก็บไว้นะ) | แก้วันที่ของ {name} เป็น {date} แล้ว อย่าลืมกด "จำไว้ทั้งหมดเลย!" ด้วยน้า | emoji, parenthetical instruction, system word |
| noop | อันนี้ปุกปุยจัดการไปแล้วน้า ไม่ต้องกดซ้ำก็ได้ 😊 | อันนี้ปุกปุยทำให้แล้วน้า ไม่ต้องกดซ้ำจ้า | emoji, system word |
| closeUp | อ๊ะ {a, b} ปุกปุยอ่านวันที่ไม่ชัดเลย ถ่ายตรงวันที่ใกล้ๆ ส่งมาอีกทีได้น้า 📸 | อ๊ะ ปุกปุยอ่านวันที่ของ {a และ b} ไม่ชัดเลย ถ่ายใกล้ๆ ตรงวันที่ส่งมาอีกทีได้ไหมน้า | emoji, name blur, comma list |
| noItems | … ลองถ่ายให้เห็นฉลากชัดๆ อีกทีน้า 👀 | … ลองถ่ายให้เห็นฉลากชัดๆ อีกทีน้า | emoji |
| alreadySaved | รูปชุดนี้ปุกปุยบันทึกไว้แล้วน้า ไม่ต้องส่งซ้ำก็ได้ 😊 | รูปชุดนี้ปุกปุยจำไว้แล้วน้า ไม่ต้องส่งซ้ำจ้า | emoji, system word |
| readFailed | งือ ปุกปุยอ่านรูปชุดนี้ไม่สำเร็จ ลองส่งมาใหม่อีกทีได้น้า 🥺 | งือ ปุกปุยอ่านรูปชุดนี้ไม่ได้ ลองส่งมาใหม่อีกทีน้า | emoji, system word |
| reminderAlt | ปุกปุยมาสะกิดแล้วน้า มีของ {n} อย่างใกล้ถึงวันแล้ว 🔔 | ปุกปุยมาสะกิดน้า มีของ {n} อย่างใกล้ถึงวันแล้ว | emoji, repeated แล้ว |
| consumed | เก็บ {name} ออกจากรายการแล้วน้า ✅ | โอเคจ้า ปุกปุยเอา {name} ออกให้แล้วน้า | emoji, system word |
| undone | เอา {name} กลับมาในรายการแล้วน้า ↩️ | เอา {name} กลับมาให้แล้วน้า | emoji, system word |
| snoozedTill | เลื่อนเตือนไว้ถึง {date} น้า ⏰ | เลื่อนเตือนไว้ถึง {date} น้า | emoji |
| snoozed | โอเคจ้า พรุ่งนี้ปุกปุยจะมาสะกิดเรื่อง {name} อีกทีน้า ⏰ | (same without ⏰) | emoji |
| Names joined in a reply (`line/actions.ts`: consumed, undone, expirySet, snoozedUntil, snoozed) | นมเปรี้ยว, นมสด | นมเปรี้ยว และ นมสด (`and()` in copy.ts) | comma list |
| Confirm card altText (`line/commands.ts`) | {ask} {row1}, {row2} | {ask} {row1} {row2} | comma list |
| ask_clarify (Haiku prompt, `line/commands.ts`) | "…saying what Pukpui can do: tell it something is used up, snooze a reminder, …" | One short question about what they just wrote, never a capability list; voice rules, no emoji, Thai spacing; 3 examples ("นม" → "นมหมดแล้ว หรือจะให้ปุกปุยเลื่อนเตือนนมเอ่ย?"). Emoji (plus VS16/ZWJ) stripped from the answer before sending | capability list, emoji |

Unchanged on purpose:

- Dates: every date already goes through `thaiDate()` ("5 พ.ย. 69"); counts already use "{n} อย่าง". No format change was needed.
- `label-reader/shelf-life.ts`: Haiku answers JSON (fridge days) only. No text from it reaches the User, so the prompt is unchanged.
- Card flags, notes and source labels: already in Pukpui's voice, with no emoji.
- Greeting: emoji removed only (above). It is a follow event, so the live check can't trigger it again without unfollowing the dev OA. The test covers it.

Guard: `apps/server/src/copy.test.ts` fails if any non-test server source line contains `\p{Extended_Pictographic}`. That covers copy, button labels, altText and prompts.

## Ticket 17: remember right away (no Save all)

| Key | Before | After | Note |
| --- | --- | --- | --- |
| savedCard (new) | (Save all button: จำไว้ทั้งหมดเลย!) | เย้! ปุกปุยจำไว้แล้ว {n} อย่าง ถ้าอันไหนผิด กดแก้ที่การ์ดได้เลยน้า | closing line of the saved card, replaces the Save all bubble |
| noDateYet (new) | ไม่เจอวันหมดอายุบนฉลาก (list bubble) | ยังไม่มีวัน | list bubble of an active Item with no Reminder Date; the card keeps noDate |
| dateChanged (removed) | แก้วันที่ของ {name} เป็น {date} แล้ว อย่าลืมกด "จำไว้ทั้งหมดเลย!" ด้วยน้า | expirySet: แก้วันที่ของ {name} เป็น {date} แล้วน้า | the card's picker now replies like the typed set-date command |
| saveAll, saved, nothingToSave (removed) | จำไว้ทั้งหมดเลย! / เย้! ปุกปุยจำไว้แล้ว {n} อย่าง ใกล้ถึงวันเมื่อไหร่จะมาสะกิดน้า / ชุดนี้ไม่เหลือของให้จำแล้วน้า … | (gone) | an old card's Save all tap gets noop |
