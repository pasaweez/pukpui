// Usage: bun run read <batch-dir> [--model sonnet|haiku|opus] [--edge 1568] [--effort low|medium|high]
import { basename, resolve } from "node:path";
import { parseArgs } from "node:util";
import { interpret } from "../interpret";
import { listPhotos, prepareImage } from "../prepare";
import { client, MODELS, readBatch, writeLog, type Config, type Effort, type ModelName } from "../read";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { model: { type: "string", default: "sonnet" }, edge: { type: "string", default: "1568" }, effort: { type: "string", default: "low" } },
});
const dir = positionals[0];
if (!dir || !(values.model! in MODELS)) throw new Error("usage: bun run read <batch-dir> [--model sonnet|haiku|opus] [--edge N] [--effort low|medium|high]");

const config: Config = { model: values.model as ModelName, longEdge: Number(values.edge), effort: values.effort as Effort };
const batch = basename(resolve(dir));
const images = await Promise.all((await listPhotos(dir)).map((f, i) => prepareImage(i + 1, f, config.longEdge)));
const hints: never[] = [];
const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" });

const { result, request, response } = await readBatch(client(), images, hints, config);
const items = result.output ? interpret(result.output, today) : [];
const log = await writeLog("read", batch, { config, today, images, hints, request, response, result, items });

if (!result.ok) console.error(`FAILED: ${result.error}`);
console.table(items.map((it) => ({
  name: it.name, images: it.images.join(","), exp: it.exp, bbf: it.bbf, mfg: it.mfg,
  shelf: it.shelf_life && `${it.shelf_life.amount} ${it.shelf_life.unit}`, reminder: it.reminder_date, flags: it.flags.join(","),
})));
const u = result.usage;
console.log(`${images.length} images · ${items.length} items · in ${u?.input_tokens} (cache read ${u?.cache_read_input_tokens ?? 0}) · out ${u?.output_tokens} · $${result.costUsd.toFixed(4)} · ${result.latencyMs} ms`);
console.log(`log: ${log}`);
