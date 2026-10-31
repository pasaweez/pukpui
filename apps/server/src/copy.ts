import type { Flag, Item, Note } from "./label-reader/interpret";

// All User-facing Thai text lives here (Pukpui voice).
export const copy = {
  greeting: "สวัสดีจ้า ปุกปุยเองน้า ⭐\nซื้ออะไรเข้าครัวมา ถ่ายรูปฉลากส่งมาได้เลย ปุกปุยจะจำวันหมดอายุไว้ แล้วมาสะกิดก่อนของเสียน้า",

  // Typed commands
  notUnderstood:
    'งือ ปุกปุยยังไม่เข้าใจเลย 🥺 บอกได้นะว่าอะไรหมดแล้ว เช่น "นมหมดแล้ว" ถามว่า "มีอะไรใกล้หมดอายุบ้าง" หรือ "เลื่อนเตือนนม 2 วัน" ก็ได้น้า',
  noMatch: (name: string) => `อืม ปุกปุยหา ${name} ในรายการไม่เจอเลยน้า 🤔`,
  whichOne: {
    used: (name: string) => `มี ${name} หลายอันเลย อันไหนหมดแล้วน้า? 👇`,
    snooze: (name: string) => `มี ${name} หลายอันเลย จะให้เลื่อนเตือนอันไหนน้า? 👇`,
    expiry: (name: string) => `มี ${name} หลายอันเลย จะแก้วันที่อันไหนน้า? 👇`,
  },
  allOfThem: { used: "หมดทุกอันเลย", snooze: "เลื่อนทุกอันเลย", expiry: "แก้ทุกอันเลย" },
  snoozedUntil: (name: string, date: string) => `โอเคจ้า ปุกปุยจะมาสะกิดเรื่อง ${name} อีกทีวันที่ ${date} น้า ⏰`,
  expirySet: (name: string, date: string) => `แก้วันที่ของ ${name} เป็น ${date} แล้วน้า ✏️`,
  settingsAsk: "จะเปลี่ยนการตั้งค่าแบบนี้ใช่ไหมน้า? 🛠️",
  setting: { advanceDays: "เตือนล่วงหน้า", remindAt: "เวลาเตือน" },
  settingValue: { advanceDays: (n: number) => `${n} วัน`, remindAt: (t: string) => `${t} น.` },
  confirm: "ใช่เลย เปลี่ยนเลย ✅",
  settingsSaved: (rows: string[]) => `ตั้งค่าใหม่เรียบร้อยแล้วน้า ✨\n${rows.join("\n")}`,
  settingsSame: "ตอนนี้ปุกปุยตั้งไว้แบบนี้อยู่แล้วน้า 😊",
  deleteAsk: "จะให้ปุกปุยลบข้อมูลทั้งหมดของเราจริงๆ ใช่ไหมน้า? 🥺",
  deleteWhat: "ของทุกอย่างในรายการ รูปฉลาก และการตั้งค่า จะหายไปหมดเลย กู้คืนไม่ได้นะ",
  deleteConfirm: "ลบทั้งหมดเลย 🗑️",
  deletedAll: "ลบข้อมูลทั้งหมดเรียบร้อยแล้วน้า 👋 ถ้าอยากให้ปุกปุยช่วยจำอีก ถ่ายรูปฉลากส่งมาได้ทุกเมื่อเลย",
  nothingExpiring: "ช่วง 7 วันนี้ยังไม่มีอะไรใกล้ถึงวันเลยน้า สบายใจได้ 😊",
  expiring: (lines: string[]) => `ของที่ใกล้ถึงวันใน 7 วันนี้ 📋\n${lines.join("\n")}`,
  expiringLine: (name: string, date: string, days: number) =>
    `• ${name} (${date}) ${days > 0 ? `อีก ${days} วัน` : days === 0 ? "วันนี้" : `เลยมา ${-days} วันแล้ว`}`,

  // Confirmation card
  cardAlt: (n: number) => `ปุกปุยอ่านฉลากได้ ${n} อย่าง ✨ ช่วยเช็กอีกทีน้า`,
  cardIndex: (i: number, n: number) => `อย่างที่ ${i} จาก ${n}`,
  noDate: "ไม่เจอวันหมดอายุบนฉลาก",
  source: {
    exp: "หมดอายุ",
    bbf: "ควรบริโภคก่อน",
    "mfg+shelf_life": "หมดอายุ (นับจากวันผลิต)",
    unlabeled: "วันที่บนฉลาก",
    estimate: "ปุกปุยกะว่าควรกินก่อน",
  } satisfies Record<NonNullable<Item["reminder_source"]>, string>,
  flag: {
    no_reminder_date: "อ๊ะ ปุกปุยหาวันหมดอายุไม่เจอ",
    unreadable_date: "มีวันที่ที่ปุกปุยอ่านไม่ออก ช่วยเช็กหน่อยน้า",
    too_old: "วันที่นี้ผ่านมาเกิน 1 ปีแล้ว ปุกปุยอาจอ่านผิด เช็กอีกทีน้า",
    too_far: "วันที่นี้ไกลเกิน 3 ปี ปุกปุยอาจอ่านผิด เช็กอีกทีน้า",
    low_confidence: "ตัวหนังสือไม่ค่อยชัด ปุกปุยไม่แน่ใจ ช่วยเช็กหน่อยน้า",
    unlabeled_date: "ฉลากไม่ได้บอกว่าเป็นวันอะไร ปุกปุยเดาว่าเป็นวันหมดอายุ",
    estimated: "ฉลากไม่มีวันที่ ปุกปุยเลยกะจากอายุของสดในตู้เย็นให้ ถ้าไม่ตรง กดแก้วันที่ได้เลยน้า",
  } satisfies Record<Flag, string>,
  note: {
    month_end: "ฉลากบอกแค่เดือนกับปี ปุกปุยเลยตั้งเป็นวันสุดท้ายของเดือนให้",
    remembered: "ปุกปุยจำของชิ้นนี้ได้ ใช้ชื่อเดิมจากครั้งก่อนน้า",
  } satisfies Record<Note, string>,
  changeDate: "แก้วันที่",
  remove: "ไม่เอาอันนี้",
  saveAll: "บันทึกทั้งหมดเลย ✨",
  cardUpdated: "ปุกปุยรวมรูปใหม่เข้ากับการ์ดเมื่อกี้ให้แล้วน้า ✨ นี่การ์ดอันใหม่ ใช้อันนี้ได้เลย 👇",

  // Card actions (postbacks)
  saved: (n: number) => `บันทึกแล้ว ${n} อย่าง 🎉 ใกล้หมดอายุเมื่อไหร่ ปุกปุยจะมาสะกิดน้า`,
  nothingToSave: "ชุดนี้ไม่เหลือของให้บันทึกแล้วน้า ถ้ามีของใหม่ ถ่ายรูปส่งมาได้เลย 📸",
  removed: (name: string) => `เอา ${name} ออกแล้วน้า 👋`,
  dateChanged: (name: string, date: string) => `แก้วันที่ของ ${name} เป็น ${date} แล้วน้า ✏️ (กดบันทึกทั้งหมดเพื่อเก็บไว้นะ)`,
  noop: "อันนี้ปุกปุยจัดการไปแล้วน้า ไม่ต้องกดซ้ำก็ได้ 😊",
  closeUp: (names: string[]) => `อ๊ะ ${names.join(", ")} ปุกปุยอ่านวันที่ไม่ชัดเลย ถ่ายตรงวันที่ใกล้ๆ ส่งมาอีกทีได้น้า 📸`,
  noItems: "อ๊ะ ปุกปุยหาฉลากในรูปไม่เจอเลย ลองถ่ายให้เห็นฉลากชัดๆ อีกทีน้า 👀",
  alreadySaved: "รูปชุดนี้ปุกปุยบันทึกไว้แล้วน้า ไม่ต้องส่งซ้ำก็ได้ 😊",
  readFailed: "งือ ปุกปุยอ่านรูปชุดนี้ไม่สำเร็จ ลองส่งมาใหม่อีกทีได้น้า 🥺",

  // Daily reminder. Never say an Item past its date is still fine to eat.
  reminderAlt: (n: number) => `ปุกปุยมาสะกิดแล้วน้า มีของ ${n} อย่างใกล้ถึงวันแล้ว 🔔`,
  daysLeft: (n: number) =>
    n > 0 ? `อีก ${n} วันจะถึงวันที่บนฉลาก` : n === 0 ? "ถึงวันที่บนฉลากวันนี้แล้วน้า" : `เลยวันที่บนฉลากมา ${-n} วันแล้ว เช็กให้ดีก่อนกินน้า`,
  usedUp: "หมดแล้ว",
  snoozeTomorrow: "เตือนพรุ่งนี้",
  consumed: (name: string) => `เก็บ ${name} ออกจากรายการแล้วน้า ✅`,
  undo: "ย้อนกลับ",
  undone: (name: string) => `เอา ${name} กลับมาในรายการแล้วน้า ↩️`,
  snoozed: (name: string) => `โอเคจ้า พรุ่งนี้ปุกปุยจะมาสะกิดเรื่อง ${name} อีกทีน้า ⏰`,
};
