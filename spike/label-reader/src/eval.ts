import { PROMPT_VERSION } from "./read";
import type { Config } from "./read";
import { FIELDS, type Field, type Score } from "./score";

export type Split = "tuning" | "test";
export const SEED = "pukpui-split-v1";

/** 70% tuning / 30% test from FNV-1a of seed + batch name; a batch's split never depends on other batches. */
export function splitOf(batch: string, seed = SEED): Split {
  let h = 0x811c9dc5;
  for (const c of seed + batch) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0;
  return h % 100 < 70 ? "tuning" : "test";
}

/** One (config, batch, repeat) request. A failed request is scored against no Items, so its ground truth counts as missing. */
export type Run = {
  config: Config;
  batch: string;
  split: Split;
  repeat: number;
  ok: boolean;
  error: string | null;
  score: Score;
  tokens: { input: number; output: number } | null;
  costUsd: number;
};

export const configKey = (c: Config) => `${c.model}/${c.longEdge}/${c.effort}`;

export type ConfigRow = {
  key: string;
  runs: number;
  failed: number;
  items: number; // ground-truth Items summed over runs
  correct: number;
  silent_errors: number;
  flagged_errors: number;
  missing: number;
  extra: number;
  accuracy: number; // pooled correct / items
  min_accuracy: number; // across repeats (each repeat pooled over batches)
  max_accuracy: number;
  grouping: number;
  fields: Record<Field, number>; // mean over successful runs
  tokens_per_item: number;
  cost_per_item: number;
  cost_per_batch: number;
};

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const rate = (n: number, d: number) => (d ? n / d : 0);

/** Pure: runs → one row per config, in matrix order. */
export function aggregate(runs: Run[]): ConfigRow[] {
  const byKey = Map.groupBy(runs, (r) => configKey(r.config));
  return [...byKey].map(([key, rs]) => {
    const items = sum(rs.map((r) => r.score.total));
    const total = (f: (s: Score) => number) => sum(rs.map((r) => f(r.score)));
    const perRepeat = [...Map.groupBy(rs, (r) => r.repeat).values()].map((g) => rate(sum(g.map((r) => r.score.correct)), sum(g.map((r) => r.score.total))));
    const ok = rs.filter((r) => r.ok);
    const fields = Object.fromEntries(FIELDS.map((f) => [f, rate(sum(ok.map((r) => r.score.fields[f])), ok.length)])) as Record<Field, number>;
    const cost = sum(rs.map((r) => r.costUsd));
    return {
      key, runs: rs.length, failed: rs.length - ok.length, items,
      correct: total((s) => s.correct), silent_errors: total((s) => s.silent_errors), flagged_errors: total((s) => s.flagged_errors),
      missing: total((s) => s.missing), extra: total((s) => s.extra),
      accuracy: rate(total((s) => s.correct), items),
      min_accuracy: Math.min(...perRepeat), max_accuracy: Math.max(...perRepeat),
      grouping: rate(sum(rs.map((r) => r.score.grouping * r.score.total)), items),
      fields,
      tokens_per_item: rate(sum(rs.map((r) => (r.tokens ? r.tokens.input + r.tokens.output : 0))), items),
      cost_per_item: rate(cost, items),
      cost_per_batch: rate(cost, rs.length),
    };
  });
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

function table(rows: ConfigRow[]): string {
  const head = "| config | Reminder Date | min–max | Silent Errors | flagged | missing | extra | grouping | mfg | exp | bbf | bbe | shelf | tokens/Item | $/Item | $/batch | failed |";
  const lines = rows.map((r) =>
    `| ${r.key} | ${pct(r.accuracy)} (${r.correct}/${r.items}) | ${pct(r.min_accuracy)}–${pct(r.max_accuracy)} | ${r.silent_errors} | ${r.flagged_errors} | ${r.missing} | ${r.extra} | ${pct(r.grouping)} | ${pct(r.fields.mfg)} | ${pct(r.fields.exp)} | ${pct(r.fields.bbf)} | ${pct(r.fields.bbe)} | ${pct(r.fields.shelf_life)} | ${Math.round(r.tokens_per_item)} | ${r.cost_per_item.toFixed(4)} | ${r.cost_per_batch.toFixed(4)} | ${r.failed}/${r.runs} |`);
  return [head, `|${"---|".repeat(17)}`, ...lines].join("\n");
}

const cell = (s: unknown) => String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");

/** Markdown report. Test-split runs contribute aggregate rows only — never names, raw text, batch names, or errors. */
export function report(runs: Run[]): string {
  const out: string[] = [`Prompt version: ${PROMPT_VERSION}`];
  for (const split of ["tuning", "test"] as const) {
    const rs = runs.filter((r) => r.split === split);
    if (rs.length) out.push(`## ${split} split (${new Set(rs.map((r) => r.batch)).size} batches)\n\n${table(aggregate(rs))}`);
  }
  const tuning = runs.filter((r) => r.split === "tuning");
  const failures = tuning.filter((r) => !r.ok).map((r) => `- ${configKey(r.config)} · ${r.batch} · repeat ${r.repeat}: ${cell(r.error)}`);
  if (failures.length) out.push(`## Failed requests (tuning)\n\n${failures.join("\n")}`);
  const rows = tuning.flatMap((r) => r.score.items.filter((i) => i.class !== "correct").map((i) =>
    `| ${configKey(r.config)} | ${r.batch} | ${r.repeat} | ${i.class} | ${cell(i.gt?.name)} | ${cell(i.gt?.reminder_date)} | ${cell(i.got?.name)} | ${cell(i.got?.reminder_date)} | ${cell(i.got?.flags.join(","))} | ${cell(i.got?.raw_text)} |`));
  if (rows.length) out.push(`## Errors (tuning)\n\n| config | batch | repeat | class | gt name | gt date | read name | read date | flags | raw_text |\n|${"---|".repeat(10)}\n${rows.join("\n")}`);
  return out.join("\n\n") + "\n";
}
