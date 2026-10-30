// Usage: bun run batches — lists Photo Batches, their ground-truth status, and tuning/test split.
import { splitOf } from "../eval";
import { listBatches } from "../groundtruth";

console.table((await listBatches()).map(({ name, photos, status }) => ({ batch: name, photos, status, split: splitOf(name) })));
