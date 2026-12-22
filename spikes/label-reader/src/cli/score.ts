// Usage: bun run score <batch-dir>... [--model sonnet|haiku|opus] [--edge 1568] [--effort low|medium|high]
// Reads each batch and scores it against approved ground truth (expected.json). Batches without it are skipped.
import { basename, resolve } from "node:path";
import { loadApproved } from "../groundtruth";
import { cliConfig, runBatch, writeLog } from "../read";
import { score } from "../score";

const { config, args } = cliConfig("bun run score <batch-dir>...");
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

for (const dir of args) {
  const batch = basename(resolve(dir));
  const truth = await loadApproved(dir);
  if (!truth) {
    console.log(`${batch}: skipped — no approved expected.json`);
    continue;
  }
  const { result, items, log: data } = await runBatch(dir, config);
  const s = score(truth, items);
  const log = await writeLog("score", batch, { ...data, score: s });

  if (!result.ok) console.error(`${batch}: FAILED ${result.error}`);
  console.table(s.items.map((i) => ({
    class: i.class, gt: i.gt?.name ?? "", read: i.got?.name ?? "",
    "gt date": i.gt?.reminder_date ?? "", "read date": i.got?.reminder_date ?? "",
    flags: i.got?.flags.join(",") ?? "", grouping: i.grouping ?? "",
  })));
  console.log(
    `${batch}: Reminder Date ${s.correct}/${s.total} (${pct(s.accuracy)}) · Silent Errors ${s.silent_errors} · flagged ${s.flagged_errors} · missing ${s.missing} · extra ${s.extra}`,
  );
  console.log(`  grouping ${pct(s.grouping)} · ${Object.entries(s.fields).map(([f, r]) => `${f} ${pct(r)}`).join(" · ")}`);
  console.log(`  $${result.costUsd.toFixed(4)} · ${result.latencyMs} ms · log: ${log}`);
}
