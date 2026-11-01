import type { Span } from "./dates";
import type { Flag, Item, Note } from "./label-reader/interpret";

// All User-facing Thai text lives here (Pukpui voice, README "น้ำเสียงปุกปุย"). No emoji anywhere (copy.test.ts).
/** Names in a Thai sentence: no comma lists, "นม และ ไข่". */
export const and = (names: string[]) => names.join(" และ ");

/** "1 ปี 4 เดือน 29 วัน", zero parts dropped. */
const duration = ({ y, m, d }: Span) => [y && `${y} ปี`, m && `${m} เดือน`, d && `${d} วัน`].filter(Boolean).join(" ");
export const copy = {
  greeting: "สวัสดีจ้า ปุกปุยเองน้า\nซื้ออะไรเข้าครัวมา ถ่ายรูปฉลากส่งมาได้เลย ปุกปุยจะจำวันหมดอายุไว้ แล้วมาสะกิดก่อนของเสียน้า",

  // Typed commands
  notUnderstood: 'งือ ปุกปุยยังไม่เข้าใจเลย ลองพิมพ์อีกทีได้ไหมน้า เช่น "นมหมดแล้ว" หรือ "เลื่อนเตือนนม 2 วัน"',
  noMatch: (name: string) => `อืม ปุกปุยหา ${name} ในของที่จำไว้ไม่เจอเลยน้า`,
  whichOne: {
    used: (name: string) => `มี ${name} หลายอันเลย อันไหนหมดแล้วน้า?`,
    snooze: (name: string) => `มี ${name} หลายอันเลย จะให้เลื่อนเตือนอันไหนน้า?`,
    expiry: (name: string) => `มี ${name} หลายอันเลย จะแก้วันที่อันไหนน้า?`,
  },
  allOfThem: { used: "หมดทุกอันเลย", snooze: "เลื่อนทุกอันเลย", expiry: "แก้ทุกอันเลย" },
  snoozedUntil: (name: string, date: string) => `โอเคจ้า ปุกปุยจะมาสะกิดเรื่อง ${name} อีกทีวันที่ ${date} น้า`,
  expirySet: (name: string, date: string) => `แก้วันที่ของ ${name} เป็น ${date} แล้วน้า`,
  settingsAsk: "จะให้ปุกปุยเปลี่ยนแบบนี้ใช่ไหมน้า?",
  setting: { advanceDays: "เตือนล่วงหน้า", remindAt: "เวลาเตือน" },
  settingValue: { advanceDays: (n: number) => `${n} วัน`, remindAt: (t: string) => `${t} น.` },
  confirm: "ใช่เลย เปลี่ยนเลย",
  settingsSaved: (rows: string[]) => `ปุกปุยเปลี่ยนให้แล้วน้า\n${rows.join("\n")}`,
  settingsSame: "ตอนนี้ปุกปุยตั้งไว้แบบนี้อยู่แล้วน้า",
  deleteAsk: "จะให้ปุกปุยลบข้อมูลทั้งหมดของเราจริงๆ ใช่ไหมน้า?",
  deleteWhat: "ของทุกอย่างที่ปุกปุยจำไว้ รูปฉลาก และการตั้งค่าจะหายหมดเลย กู้คืนไม่ได้นะ",
  deleteConfirm: "ลบทั้งหมดเลย",
  deletedAll: "ลบข้อมูลทั้งหมดแล้วน้า ถ้าอยากให้ปุกปุยช่วยจำอีก ถ่ายรูปฉลากส่งมาได้ทุกเมื่อเลย",
  allCount: (n: number) => `ตอนนี้ปุกปุยจำของไว้ ${n} อย่างน้า เรียงจากใกล้ถึงวันก่อนเลย`,
  allMore: (n: number) => `ยังมีอีก ${n} อย่างที่ใส่ไม่ลงน้า`,
  nothingYet: "ปุกปุยยังไม่ได้จำของอะไรไว้เลยน้า ถ่ายรูปฉลากส่งมาได้เลย เดี๋ยวปุกปุยจำวันหมดอายุให้",
  nothingExpiring: "ช่วง 7 วันนี้ยังไม่มีอะไรใกล้ถึงวันเลยน้า สบายใจได้",
  expiring: (lines: string[]) => `ของที่ใกล้ถึงวันใน 7 วันนี้จ้า\n${lines.join("\n")}`,
  expiringLine: (name: string, date: string, days: number) =>
    `• ${name} (${date}) ${days > 0 ? `อีก ${days} วัน` : days === 0 ? "วันนี้" : `เลยมา ${-days} วันแล้ว`}`,

  // Saved card: Items are remembered as soon as they are read; the buttons fix mistakes afterwards.
  cardAlt: (n: number) => `ปุกปุยจำไว้แล้ว ${n} อย่าง ถ้าอันไหนผิด กดแก้ที่การ์ดได้เลยน้า`,
  cardSaved: "ปุกปุยจำไว้แล้ว",
  cardIndex: (i: number, n: number) => `อย่างที่ ${i} จาก ${n}`,
  noDate: "ไม่เจอวันหมดอายุบนฉลาก",
  noDateYet: "ยังไม่มีวัน", // list: an active Item without a Reminder Date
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
  cardUpdated: "ปุกปุยรวมรูปใหม่กับรูปเมื่อกี้ให้แล้วน้า ใช้การ์ดอันใหม่นี้ได้เลย",

  // Card actions (postbacks). `said*` is the button's displayText: it shows in the chat as the User's own message on tap.
  saidRemove: (name: string) => `ไม่เอา ${name}`,
  saidUsed: (name: string) => `${name} หมดแล้ว`,
  saidSnooze: (name: string) => `เตือน ${name} พรุ่งนี้`,
  removed: (name: string) => `เอา ${name} ออกแล้วน้า`,
  noop: "อันนี้ปุกปุยทำให้แล้วน้า ไม่ต้องกดซ้ำจ้า",
  closeUp: (names: string[]) => `อ๊ะ ปุกปุยอ่านวันที่ของ ${and(names)} ไม่ชัดเลย ถ่ายใกล้ๆ ตรงวันที่ส่งมาอีกทีได้ไหมน้า`,
  noItems: "อ๊ะ ปุกปุยหาฉลากในรูปไม่เจอเลย ลองถ่ายให้เห็นฉลากชัดๆ อีกทีน้า",
  alreadySaved: "รูปชุดนี้ปุกปุยจำไว้แล้วน้า ไม่ต้องส่งซ้ำจ้า",
  readFailed: "งือ ปุกปุยอ่านรูปชุดนี้ไม่ได้ ลองส่งมาใหม่อีกทีน้า",

  // Daily reminder. Never say an Item past its date is still fine to eat.
  reminderAlt: (n: number) => `ปุกปุยมาสะกิดน้า มีของ ${n} อย่างใกล้ถึงวันแล้ว`,
  daysLeft: (s: Span) =>
    s.days > 0
      ? `อีก ${duration(s)} จะถึงวันที่บนฉลาก`
      : s.days === 0
        ? "ถึงวันที่บนฉลากวันนี้แล้วน้า"
        : `เลยวันที่บนฉลากมา ${duration(s)} แล้ว เช็กให้ดีก่อนกินน้า`,
  usedUp: "หมดแล้ว",
  snoozeTomorrow: "เตือนพรุ่งนี้",
  consumed: (name: string) => `โอเคจ้า ปุกปุยเอา ${name} ออกให้แล้วน้า`,
  undo: "ย้อนกลับ",
  undone: (name: string) => `เอา ${name} กลับมาให้แล้วน้า`,
  snoozedTill: (date: string) => `เลื่อนเตือนไว้ถึง ${date} น้า`,
  snoozed: (name: string) => `โอเคจ้า พรุ่งนี้ปุกปุยจะมาสะกิดเรื่อง ${name} อีกทีน้า`,
};
