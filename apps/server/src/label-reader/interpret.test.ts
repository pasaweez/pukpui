import { expect, test } from "bun:test";
import { interpret } from "./interpret";
import type { RawItem } from "./read";

const TODAY = "2026-10-30";
const item = (o: Partial<RawItem>): RawItem => ({
  name: "x",
  images: [1],
  barcode: null,
  mfg: null,
  exp: null,
  bbf: null,
  shelf_life: null,
  unlabeled_dates: [],
  raw_text: "",
  confidence: "high",
  ...o,
});
const one = (o: Partial<RawItem>, barcodes?: string[]) => interpret({ items: [item(o)] }, TODAY, barcodes)[0]!;

test("Reminder Date order: EXP, then BBF, then MFG + Shelf Life, then null", () => {
  expect(
    one({ exp: "2027-01-05", bbf: "2027-02-01", mfg: "2026-01-01", shelf_life: { amount: 1, unit: "year" } }),
  ).toMatchObject({ reminder_date: "2027-01-05", reminder_source: "exp" });
  expect(one({ bbf: "2027-02-01", mfg: "2026-01-01", shelf_life: { amount: 1, unit: "year" } })).toMatchObject({
    reminder_date: "2027-02-01",
    reminder_source: "bbf",
  });
  expect(one({ mfg: "2026-01-01", shelf_life: { amount: 1, unit: "year" } })).toMatchObject({
    reminder_date: "2027-01-01",
    reminder_source: "mfg+shelf_life",
  });
  expect(one({ mfg: "2026-01-01" })).toMatchObject({ reminder_date: null, reminder_source: null });
});

test("no marked date: latest parseable unlabeled date, always flagged", () => {
  expect(one({ unlabeled_dates: ["2025-12-18", "2026-10-14", "1446M140926"] })).toMatchObject({
    reminder_date: "2026-10-14",
    reminder_source: "unlabeled",
    flags: ["unlabeled_date"],
  });
  expect(one({ bbf: "2027-06-14", unlabeled_dates: ["2027-09-01"] })).toMatchObject({
    reminder_source: "bbf",
    flags: [],
  });
  expect(one({ unlabeled_dates: ["1446M140926"] }).reminder_date).toBe(null);
});

test("MFG + Shelf Life in days, months (clamped to month end), years", () => {
  expect(one({ mfg: "2026-10-20", shelf_life: { amount: 30, unit: "day" } }).reminder_date).toBe("2026-11-19");
  expect(one({ mfg: "2026-08-31", shelf_life: { amount: 6, unit: "month" } }).reminder_date).toBe("2027-02-28");
  expect(one({ mfg: "2028-02-29", shelf_life: { amount: 1, unit: "year" } }).reminder_date).toBe("2029-02-28");
});

test("YYYY-MM becomes the last day of that month, including leap-year February", () => {
  expect(one({ exp: "2027-04" }).reminder_date).toBe("2027-04-30");
  expect(one({ exp: "2028-02" }).reminder_date).toBe("2028-02-29");
  expect(one({ exp: "2027-02" }).reminder_date).toBe("2027-02-28");
  expect(one({ bbf: "2027-12" }).reminder_date).toBe("2027-12-31");
});

test("month-only MFG counts from the first day (earliest possible Reminder Date)", () => {
  expect(one({ mfg: "2026-09", shelf_life: { amount: 3, unit: "month" } }).reminder_date).toBe("2026-12-01");
});

test("Buddhist Era years that slipped through are converted", () => {
  expect(one({ exp: "2570-03-15" }).reminder_date).toBe("2027-03-15");
  expect(one({ exp: "2570-02" }).reminder_date).toBe("2027-02-28");
});

test("invalid dates are treated as unreadable and flagged", () => {
  expect(one({ exp: "2027-13-01" })).toMatchObject({
    reminder_date: null,
    flags: ["no_reminder_date", "unreadable_date"],
  });
  expect(one({ exp: "12/03/27", bbf: "2027-05-01" })).toMatchObject({
    reminder_date: "2027-05-01",
    flags: ["unreadable_date"],
  });
  expect(one({ exp: "2027-02-30" }).reminder_date).toBe(null);
  expect(one({ exp: "12/03/27" }).reminder_date).toBe(null);
});

test("Flag boundaries: more than 1 year before today, more than 3 years after", () => {
  expect(one({ exp: "2025-10-30" }).flags).toEqual([]);
  expect(one({ exp: "2025-10-29" }).flags).toEqual(["too_old"]);
  expect(one({ exp: "2029-10-30" }).flags).toEqual([]);
  expect(one({ exp: "2029-10-31" }).flags).toEqual(["too_far"]);
});

test("Flag on low confidence and on null Reminder Date", () => {
  expect(one({ exp: "2027-01-01", confidence: "low" }).flags).toEqual(["low_confidence"]);
  expect(one({ exp: "2027-01-01", confidence: "medium" }).flags).toEqual([]);
  expect(one({ confidence: "low" }).flags).toEqual(["no_reminder_date", "low_confidence"]);
});

test("barcode is kept only when the library produced it", () => {
  expect(one({ barcode: "8850097180374" }, ["8850097180374"]).barcode).toBe("8850097180374");
  expect(one({ barcode: "8850097180375" }, ["8850097180374"]).barcode).toBe(null);
  expect(one({ barcode: "8850097180374" }).barcode).toBe(null);
});

test("month-year-only EXP/BBF/unlabeled resolve to month end with a note; full dates and MFG get none", () => {
  expect(one({ exp: "2027-04" })).toMatchObject({ reminder_date: "2027-04-30", notes: ["month_end"], flags: [] });
  expect(one({ bbf: "2027-12" }).notes).toEqual(["month_end"]);
  expect(one({ unlabeled_dates: ["2027-01-05", "2027-03"] })).toMatchObject({
    reminder_date: "2027-03-31",
    notes: ["month_end"],
  });
  expect(one({ exp: "2027-04-12", bbf: "2027-05" }).notes).toEqual([]);
  expect(one({ mfg: "2026-09", shelf_life: { amount: 3, unit: "month" } }).notes).toEqual([]);
  expect(one({}).notes).toEqual([]);
});

test("range Flags apply to every Reminder Date source", () => {
  expect(one({ bbf: "2030-01-01" }).flags).toEqual(["too_far"]);
  expect(one({ mfg: "2020-01-01", shelf_life: { amount: 1, unit: "year" } }).flags).toEqual(["too_old"]);
  expect(one({ unlabeled_dates: ["2024-01-01"] }).flags).toEqual(["too_old", "unlabeled_date"]);
  expect(one({ exp: "2025-09" }).flags).toEqual(["too_old"]); // month end 2025-09-30 is before 2025-10-30
});
