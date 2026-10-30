import { expect, test } from "bun:test";
import { interpret } from "./interpret";
import type { RawItem } from "./read";

const TODAY = "2026-10-30";
const item = (o: Partial<RawItem>): RawItem => ({
  name: "x", images: [1], barcode: null, mfg: null, exp: null, bbf: null, bbe: null,
  shelf_life: null, unlabeled_dates: [], raw_text: "", confidence: "high", ...o,
});
const one = (o: Partial<RawItem>, barcodes?: string[]) => interpret({ items: [item(o)] }, TODAY, barcodes)[0]!;

test("Reminder Date order: EXP, then BBF, then MFG + Shelf Life, then null", () => {
  expect(one({ exp: "2027-01-05", bbf: "2027-02-01", mfg: "2026-01-01", shelf_life: { amount: 1, unit: "year" } }))
    .toMatchObject({ reminder_date: "2027-01-05", reminder_source: "exp" });
  expect(one({ bbf: "2027-02-01", mfg: "2026-01-01", shelf_life: { amount: 1, unit: "year" } }))
    .toMatchObject({ reminder_date: "2027-02-01", reminder_source: "bbf" });
  expect(one({ mfg: "2026-01-01", shelf_life: { amount: 1, unit: "year" } }))
    .toMatchObject({ reminder_date: "2027-01-01", reminder_source: "mfg+shelf_life" });
  expect(one({ mfg: "2026-01-01" })).toMatchObject({ reminder_date: null, reminder_source: null });
});

test("BBE ranks after BBF and before MFG + Shelf Life", () => {
  expect(one({ bbf: "2027-02-01", bbe: "2027-03" })).toMatchObject({ reminder_date: "2027-02-01", reminder_source: "bbf" });
  expect(one({ bbe: "2027-03", mfg: "2026-01-01", shelf_life: { amount: 1, unit: "year" } }))
    .toMatchObject({ reminder_date: "2027-03-31", reminder_source: "bbe" });
  expect(one({ bbe: "31/03/27", mfg: "2026-01-01", shelf_life: { amount: 1, unit: "year" } }).flags).toEqual(["unreadable_date"]);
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
  expect(one({ exp: "2027-13-01" })).toMatchObject({ reminder_date: null, flags: ["no_reminder_date", "unreadable_date"] });
  expect(one({ exp: "12/03/27", bbf: "2027-05-01" })).toMatchObject({ reminder_date: "2027-05-01", flags: ["unreadable_date"] });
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
