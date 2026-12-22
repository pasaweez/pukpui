// Usage: bun run draft <batch-dir>...
// Drafts ground truth with Opus 5.5 at full resolution, high effort. Writes expected.draft.json; never touches expected.json.
import { draftPath, toGroundTruth } from "../groundtruth";
import { runBatch, writeLog, type Config } from "../read";

const dirs = process.argv.slice(2);
if (!dirs.length) throw new Error("usage: bun run draft <batch-dir>...");

const config: Config = { model: "opus", longEdge: 2576, effort: "high" }; // 2576 = API max long edge
for (const dir of dirs) {
  const { batch, result, items, log: data } = await runBatch(dir, config);
  const log = await writeLog("draft", batch, data);
  if (!result.ok) {
    console.error(`${batch}: FAILED ${result.error} (log: ${log})`);
    continue;
  }
  await Bun.write(draftPath(dir), JSON.stringify(toGroundTruth(items), null, 2) + "\n");
  console.log(`${batch}: ${items.length} items → ${draftPath(dir)} · $${result.costUsd.toFixed(4)} · log: ${log}`);
  console.log("  Review every date against the photos (Buddhist Era, day/month swap, MFG vs EXP), then save as expected.json.");
}
