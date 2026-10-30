import { expect, test } from "bun:test";
import type { GtItem } from "./groundtruth";
import type { Item } from "./interpret";
import { score } from "./score";

const gt = (o: Partial<GtItem>): GtItem => ({
  name: "gt", images: [1], mfg: null, exp: null, bbf: null, bbe: null, shelf_life: null, reminder_date: null, ...o,
});
const got = (o: Partial<Item>): Item => ({
  name: "got", images: [1], barcode: null, mfg: null, exp: null, bbf: null, bbe: null, shelf_life: null,
  unlabeled_dates: [], raw_text: "", confidence: "high", reminder_date: null, reminder_source: null, flags: [], ...o,
});

test("correct when Reminder Date matches, regardless of name", () => {
  const s = score({ items: [gt({ exp: "2027-01-01", reminder_date: "2027-01-01" })] }, [got({ exp: "2027-01-01", reminder_date: "2027-01-01" })]);
  expect(s.items[0]!.class).toBe("correct");
  expect(s).toMatchObject({ total: 1, correct: 1, accuracy: 1, silent_errors: 0, grouping: 1 });
  expect(s.items[0]!.gt!.name).toBe("gt");
  expect(s.items[0]!.got!.name).toBe("got");
});

test("wrong Reminder Date with a Flag is a flagged error; without one it is a Silent Error", () => {
  const truth = { items: [gt({ images: [1], reminder_date: "2027-01-01" }), gt({ images: [2], reminder_date: "2027-02-01" })] };
  const s = score(truth, [
    got({ images: [1], reminder_date: "2027-01-02", flags: ["low_confidence"] }),
    got({ images: [2], reminder_date: "2027-01-02" }),
  ]);
  expect(s.items.map((i) => i.class)).toEqual(["flagged_error", "silent_error"]);
  expect(s).toMatchObject({ correct: 0, flagged_errors: 1, silent_errors: 1, accuracy: 0 });
});

test("null vs null Reminder Date counts as correct; null vs date is an error", () => {
  const s = score({ items: [gt({ images: [1] }), gt({ images: [2], reminder_date: "2027-01-01" })] }, [
    got({ images: [1], flags: ["no_reminder_date"] }),
    got({ images: [2], flags: ["no_reminder_date"] }),
  ]);
  expect(s.items.map((i) => i.class)).toEqual(["correct", "flagged_error"]);
});

test("unmatched ground-truth Items are missing; unmatched read Items are extra", () => {
  const s = score({ items: [gt({ images: [1, 2] }), gt({ images: [3] })] }, [got({ images: [2] }), got({ images: [4] })]);
  expect(s.items.map((i) => i.class)).toEqual(["correct", "missing", "extra"]);
  expect(s).toMatchObject({ total: 2, correct: 1, missing: 1, extra: 1, accuracy: 0.5 });
});

test("matching picks the largest image overlap, each Item used once", () => {
  const truth = { items: [gt({ images: [1, 2], reminder_date: "2027-01-01" }), gt({ images: [3, 4], reminder_date: "2027-02-01" })] };
  const s = score(truth, [got({ images: [2, 3, 4], reminder_date: "2027-02-01" }), got({ images: [1], reminder_date: "2027-01-01" })]);
  expect(s.items.map((i) => [i.class, i.got?.images])).toEqual([["correct", [1]], ["correct", [2, 3, 4]]]);
  expect(s.items.map((i) => i.grouping)).toEqual([false, false]);
  expect(s.grouping).toBe(0);
});

test("Grouping requires an equal image set, ignoring order", () => {
  const s = score({ items: [gt({ images: [2, 1] })] }, [got({ images: [1, 2] })]);
  expect(s.items[0]!.grouping).toBe(true);
});

test("per-field exact match over matched Items, null equals null", () => {
  const truth = { items: [
    gt({ images: [1], mfg: "2026-01-01", exp: null, bbf: "2027-01", shelf_life: { amount: 12, unit: "month" } }),
    gt({ images: [2], mfg: null }),
    gt({ images: [9] }), // missing: excluded from field rates
  ] };
  const s = score(truth, [
    got({ images: [1], mfg: "2026-01-02", exp: null, bbf: "2027-01", shelf_life: { amount: 12, unit: "month" } }),
    got({ images: [2], mfg: null, shelf_life: { amount: 1, unit: "year" } }),
  ]);
  expect(s.items[0]!.fields).toEqual({ mfg: false, exp: true, bbf: true, bbe: true, shelf_life: true });
  expect(s.items[2]!.fields).toBe(null);
  expect(s.fields).toEqual({ mfg: 0.5, exp: 1, bbf: 1, bbe: 1, shelf_life: 0.5 });
});

test("empty read result: everything missing, no division by zero", () => {
  const s = score({ items: [gt({})] }, []);
  expect(s).toMatchObject({ total: 1, missing: 1, accuracy: 0, grouping: 0, fields: { mfg: 0, exp: 0, bbf: 0, bbe: 0, shelf_life: 0 } });
});
