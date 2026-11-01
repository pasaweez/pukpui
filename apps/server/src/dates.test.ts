import { expect, test } from "bun:test";
import { copy } from "./copy";
import { span } from "./dates";

const s = (a: string, b: string) => span(new Date(a), new Date(b));

test("span counts calendar years, months and days", () => {
  expect(s("2026-11-01", "2027-03-30")).toEqual({ days: 149, y: 0, m: 4, d: 29 });
  expect(s("2026-01-31", "2026-03-01")).toEqual({ days: 29, y: 0, m: 1, d: 1 });
  expect(s("2026-11-01", "2028-11-03")).toEqual({ days: 733, y: 2, m: 0, d: 2 });
  expect(s("2026-11-01", "2026-10-30")).toEqual({ days: -2, y: 0, m: 0, d: 2 });
});

test("daysLeft drops zero parts", () => {
  expect(copy.daysLeft(s("2026-11-01", "2027-03-30"))).toBe("อีก 4 เดือน 29 วัน จะถึงวันที่บนฉลาก");
  expect(copy.daysLeft(s("2026-11-01", "2027-11-01"))).toBe("อีก 1 ปี จะถึงวันที่บนฉลาก");
  expect(copy.daysLeft(s("2026-11-01", "2026-10-30"))).toBe("เลยวันที่บนฉลากมา 2 วัน แล้ว เช็กให้ดีก่อนกินน้า");
});
