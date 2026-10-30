import type { GroundTruth, GtItem } from "./groundtruth";
import type { Item } from "./interpret";

export type ItemClass = "correct" | "flagged_error" | "silent_error" | "missing" | "extra";
export const FIELDS = ["mfg", "exp", "bbf", "bbe", "shelf_life"] as const;
export type Field = (typeof FIELDS)[number];

export type ScoredItem = {
  gt: GtItem | null;
  got: Item | null;
  class: ItemClass;
  grouping: boolean | null; // null when unmatched
  fields: Record<Field, boolean> | null; // null when unmatched
};

export type Score = {
  items: ScoredItem[]; // ground-truth order, then extras
  total: number; // ground-truth Items
  correct: number;
  flagged_errors: number;
  silent_errors: number;
  missing: number;
  extra: number;
  accuracy: number; // primary metric: correct Reminder Dates / ground-truth Items
  grouping: number; // equal image sets / ground-truth Items
  fields: Record<Field, number>; // exact-match rate over matched Items
};

// Sorted keys so a hand-edited {unit, amount} still equals {amount, unit}.
const same = (a: unknown, b: unknown) => JSON.stringify(a, a && typeof a === "object" ? Object.keys(a).sort() : undefined) === JSON.stringify(b, b && typeof b === "object" ? Object.keys(b).sort() : undefined);
const overlap = (a: number[], b: number[]) => a.filter((x) => b.includes(x)).length;
const sameSet = (a: number[], b: number[]) => a.length === b.length && overlap(a, b) === a.length;

/** Pure: approved ground truth + interpreted Items → per-Item classes and aggregate metrics. */
export function score(truth: GroundTruth, items: Item[]): Score {
  // ponytail: greedy by largest image overlap, O(n·m log) — fine for batches of tens; Hungarian if ties start mis-pairing.
  const pairs = truth.items.flatMap((g, gi) => items.map((it, ii) => ({ gi, ii, n: overlap(g.images, it.images) })))
    .filter((p) => p.n > 0)
    .sort((a, b) => b.n - a.n);
  const gtTo = new Map<number, number>(), used = new Set<number>();
  for (const p of pairs) {
    if (gtTo.has(p.gi) || used.has(p.ii)) continue;
    gtTo.set(p.gi, p.ii);
    used.add(p.ii);
  }

  const scored: ScoredItem[] = truth.items.map((g, gi) => {
    const got = gtTo.has(gi) ? items[gtTo.get(gi)!]! : null;
    if (!got) return { gt: g, got: null, class: "missing", grouping: null, fields: null };
    const cls: ItemClass = got.reminder_date === g.reminder_date ? "correct" : got.flags.length ? "flagged_error" : "silent_error";
    const fields = Object.fromEntries(FIELDS.map((f) => [f, same(g[f], got[f])])) as Record<Field, boolean>;
    return { gt: g, got, class: cls, grouping: sameSet(g.images, got.images), fields };
  });
  items.forEach((it, ii) => used.has(ii) || scored.push({ gt: null, got: it, class: "extra", grouping: null, fields: null }));

  const count = (c: ItemClass) => scored.filter((s) => s.class === c).length;
  const matched = scored.filter((s) => s.fields);
  const rate = (n: number, d: number) => (d ? n / d : 0);
  const total = truth.items.length;
  return {
    items: scored,
    total,
    correct: count("correct"),
    flagged_errors: count("flagged_error"),
    silent_errors: count("silent_error"),
    missing: count("missing"),
    extra: count("extra"),
    accuracy: rate(count("correct"), total),
    grouping: rate(scored.filter((s) => s.grouping).length, total),
    fields: Object.fromEntries(FIELDS.map((f) => [f, rate(matched.filter((s) => s.fields![f]).length, matched.length)])) as Record<Field, number>,
  };
}
