// Usage: bun run read <batch-dir> [--model sonnet|haiku|opus] [--edge 1568] [--effort low|medium|high]
import { cliConfig, runBatch, writeLog } from "../read";

const { config, args } = cliConfig("bun run read <batch-dir>");
const { batch, result, items, log } = await runBatch(args[0]!, config);
const path = await writeLog("read", batch, log);

if (!result.ok) console.error(`FAILED: ${result.error}`);
console.table(items.map((it) => ({
  name: it.name, images: it.images.join(","), barcode: it.barcode, exp: it.exp, bbf: it.bbf, bbe: it.bbe, mfg: it.mfg,
  shelf: it.shelf_life && `${it.shelf_life.amount} ${it.shelf_life.unit}`, reminder: it.reminder_date, flags: it.flags.join(","),
})));
const u = result.usage;
console.log(`${log.images.length} images · ${items.length} items · in ${u?.input_tokens} (cache read ${u?.cache_read_input_tokens ?? 0}) · out ${u?.output_tokens} · $${result.costUsd.toFixed(4)} · ${result.latencyMs} ms`);
console.log(`log: ${path}`);
