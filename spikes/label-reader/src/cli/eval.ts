// Usage: bun run eval [--models sonnet,haiku] [--edges 2576,1568,1024,768] [--efforts low,medium] [--repeats 2]
//                     [--batches batch-001,...] [--split tuning|test|all] [--yes]
// Runs the matrix over approved Photo Batches, estimates cost first, tracks the $20 budget, writes a markdown report.
import { join } from "node:path";
import { parseArgs } from "node:util";
import { configKey, report, splitOf, type Run } from "../eval";
import { listBatches, loadApproved } from "../groundtruth";
import {
  buildRequest, BUDGET_USD, client, countInputTokens, loadBudget, MODELS, prepareBatch, PRICES, RUNS, runBatch, saveBudget, writeLog,
  type Config, type Effort, type ModelName, type PreparedBatch,
} from "../read";
import { score } from "../score";

const { values } = parseArgs({
  options: {
    models: { type: "string", default: "sonnet,haiku" },
    edges: { type: "string", default: "2576,1568,1024,768" },
    efforts: { type: "string", default: "low,medium" },
    repeats: { type: "string", default: "2" },
    batches: { type: "string" },
    split: { type: "string", default: "tuning" },
    yes: { type: "boolean", default: false },
  },
});
const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
const models = list(values.models!) as ModelName[];
const edges = list(values.edges!).map(Number);
const efforts = list(values.efforts!) as Effort[];
const repeats = Number(values.repeats);
if (models.some((m) => !(m in MODELS)) || !["tuning", "test", "all"].includes(values.split!)) throw new Error("bad --models or --split");

const wanted = values.batches ? new Set(list(values.batches)) : null;
const batches = (await listBatches()).filter((b) =>
  b.status === "approved" && (!wanted || wanted.has(b.name)) && (values.split === "all" || splitOf(b.name) === values.split));
if (!batches.length) {
  console.log(`No approved batches in the ${values.split} split${wanted ? " matching --batches" : ""}. Draft and approve ground truth first (bun run batches).`);
  process.exit(0);
}
const configs: Config[] = models.flatMap((model) => edges.flatMap((longEdge) => efforts.map((effort) => ({ model, longEdge, effort }))));

// Prepare once per (batch, edge); reused by the estimate and every repeat.
const prepared = new Map<string, PreparedBatch>();
for (const b of batches) for (const e of edges) prepared.set(`${b.name}/${e}`, await prepareBatch(b.dir, e));

// ponytail: output allowance is a flat guess per request (thinking + JSON); replace with the mean from earlier logs once there are some.
const OUTPUT_ALLOWANCE = 5000;
const c = client();
let estimate = 0;
for (const b of batches) for (const e of edges) for (const m of models) {
  const p = prepared.get(`${b.name}/${e}`)!;
  const input = await countInputTokens(c, buildRequest(p.images, p.hints, { model: m, longEdge: e, effort: "low" }));
  const [inp, out] = PRICES[m];
  const usd = ((input * inp + OUTPUT_ALLOWANCE * out) / 1e6) * efforts.length * repeats;
  estimate += usd;
  console.log(`  ${b.name} · ${m}/${e} · ${input} input tokens · ~$${usd.toFixed(4)} for ${efforts.length * repeats} requests`);
}
const budget = await loadBudget();
console.log(`${configs.length} configs × ${batches.length} batches × ${repeats} repeats = ${configs.length * batches.length * repeats} requests`);
console.log(`Estimated ~$${estimate.toFixed(2)} · spent so far $${budget.spent_usd.toFixed(2)} of $${BUDGET_USD}`);
if (budget.spent_usd + estimate > BUDGET_USD) console.log(`⚠ Estimate exceeds the remaining $${(BUDGET_USD - budget.spent_usd).toFixed(2)}; the run stops at the budget.`);
if (!values.yes && !confirm("Run?")) process.exit(0);

const runs: Run[] = [];
stop: for (let repeat = 1; repeat <= repeats; repeat++) for (const config of configs) for (const b of batches) {
  const b0 = await loadBudget();
  if (b0.spent_usd >= BUDGET_USD) {
    console.log(`⛔ Budget of $${BUDGET_USD} reached ($${b0.spent_usd.toFixed(2)} spent) — stopping.`);
    break stop;
  }
  for (const t of [0.5, 0.9]) {
    if (b0.spent_usd < t * BUDGET_USD || b0.warned.includes(t)) continue;
    console.log(`⚠ Spent $${b0.spent_usd.toFixed(2)} — crossed ${t * 100}% of the $${BUDGET_USD} budget.`);
    if (!confirm("Continue?")) break stop;
    b0.warned.push(t);
    await saveBudget(b0);
  }
  const { result, items, log } = await runBatch(b.dir, config, prepared.get(`${b.name}/${config.longEdge}`));
  const s = score((await loadApproved(b.dir))!, items);
  // Test-split logs are named "eval-test-*"; the tuning agent must not open them (ticket 08).
  await writeLog(`eval-${splitOf(b.name)}`, b.name, { ...log, repeat, score: s });
  const u = result.usage;
  runs.push({
    config, batch: b.name, split: splitOf(b.name), repeat, ok: result.ok, error: result.error, score: s,
    tokens: u && { input: u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0), output: u.output_tokens },
    costUsd: result.costUsd,
  });
  console.log(`${configKey(config)} · repeat ${repeat} · ${result.ok ? `${s.correct}/${s.total}` : "FAILED"} · $${result.costUsd.toFixed(4)}`);
}

const md = `# Eval ${new Date().toISOString()}\n\n${report(runs)}`;
const path = join(RUNS, `${new Date().toISOString().replace(/[:.]/g, "-")}-eval-${values.split}.md`);
await Bun.write(path, md);
console.log(md.split("## Failed")[0]!.split("## Errors")[0]); // console gets the aggregate tables; detail is in the file
console.log(`Spent this run $${runs.reduce((a, r) => a + r.costUsd, 0).toFixed(4)} · total $${(await loadBudget()).spent_usd.toFixed(2)} · report: ${path}`);
