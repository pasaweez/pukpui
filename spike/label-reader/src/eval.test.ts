import { expect, test } from "bun:test";
import { aggregate, report, splitOf, type Run } from "./eval";
import type { GroundTruth } from "./groundtruth";
import type { Item } from "./interpret";
import type { Config } from "./read";
import { score } from "./score";

test("split is deterministic, roughly 70/30, and independent of other batches", () => {
  const names = Array.from({ length: 1000 }, (_, i) => `batch-${String(i).padStart(3, "0")}`);
  const first = names.map((n) => splitOf(n));
  expect(names.map((n) => splitOf(n))).toEqual(first);
  const tuning = first.filter((s) => s === "tuning").length / names.length;
  expect(tuning).toBeGreaterThan(0.65);
  expect(tuning).toBeLessThan(0.75);
});

const gt = (name: string, images: number[], reminder_date: string): GroundTruth["items"][number] =>
  ({ name, images, mfg: null, exp: reminder_date, bbf: null, bbe: null, shelf_life: null, reminder_date });
const got = (name: string, images: number[], date: string | null, flags: Item["flags"] = []): Item => ({
  name, images, barcode: null, mfg: null, exp: date, bbf: null, bbe: null, shelf_life: null, unlabeled_dates: [],
  raw_text: `RAW ${name}`, confidence: "high", reminder_date: date, reminder_source: date ? "exp" : null, flags,
});
const truth: GroundTruth = { items: [gt("Milk", [1, 2], "2026-11-10"), gt("Jam", [3], "2027-01-01")] };
const SONNET: Config = { model: "sonnet", longEdge: 1568, effort: "low" };
const HAIKU: Config = { model: "haiku", longEdge: 768, effort: "low" };

const run = (config: Config, repeat: number, items: Item[], ok = true, costUsd = 0.02): Run => ({
  config, batch: "batch-001", split: "tuning", repeat, ok, error: ok ? null : "stop_reason=refusal",
  score: score(truth, ok ? items : []), tokens: ok ? { input: 1000, output: 200 } : null, costUsd,
});

const runs: Run[] = [
  run(SONNET, 1, [got("Milk", [1, 2], "2026-11-10"), got("Jam", [3], "2027-01-01")]),
  run(SONNET, 2, [got("Milk", [1, 2], "2026-11-10"), got("Jam", [3], "2027-01-02")]), // Silent Error
  run(HAIKU, 1, [], false, 0), // failed request: everything missing
];

test("aggregate pools Items across runs, tracks variance, failures, and cost per Item", () => {
  const [s, h] = aggregate(runs);
  expect(s).toMatchObject({ key: "sonnet/1568/low", runs: 2, failed: 0, items: 4, correct: 3, silent_errors: 1, accuracy: 0.75, min_accuracy: 0.5, max_accuracy: 1 });
  expect(s!.cost_per_item).toBeCloseTo(0.01);
  expect(s!.cost_per_batch).toBeCloseTo(0.02);
  expect(s!.tokens_per_item).toBeCloseTo(600);
  expect(s!.fields.exp).toBeCloseTo(0.75);
  expect(h).toMatchObject({ key: "haiku/768/low", runs: 1, failed: 1, accuracy: 0, missing: 2 });
});

test("tuning report shows per-Item error detail including raw label text", () => {
  const md = report(runs);
  expect(md).toContain("sonnet/1568/low");
  expect(md).toContain("silent_error");
  expect(md).toContain("RAW Jam");
  expect(md).toContain("stop_reason=refusal");
});

test("test-split report contains aggregate metrics only — no names, raw text, or per-Item rows", () => {
  const md = report(runs.map((r) => ({ ...r, batch: "batch-099", split: "test" as const })));
  expect(md).toContain("sonnet/1568/low");
  expect(md).toContain("75.0%");
  for (const leak of ["Milk", "Jam", "RAW", "silent_error", "batch-099", "refusal"]) expect(md).not.toContain(leak);
});
