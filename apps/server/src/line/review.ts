import type { BarcodeHint } from "../label-reader/barcode";
import type { Item } from "../label-reader/interpret";
import { PROMPT_VERSION, type RawItem } from "../label-reader/read";
import type { Storage } from "../storage";

// Review log: photos where the reader missed the date, kept as future spike fixtures for prompt tuning
// (scripts/export-review.ts). review/<userId>/<batchId>/: the flagged Items' photos plus one case.json keyed by Item id.
// Not under the 30-day originals/ rule; delete-all removes it. No LINE user id or name in it.
const REVIEW_FLAGS = ["no_reminder_date", "unlabeled_date"];

type Case = {
  prompt_version: string;
  read_at: string;
  items: Record<string, { raw: RawItem; hints: BarcodeHint[]; flags: string[]; expected_reminder_date?: string }>;
};

const casePath = (userId: string, batchId: string) => `review/${userId}/${batchId}/case.json`;

/** Writes the case for a read batch if any Item has a review Flag. `photoKeys[n-1]`/`bytes[n-1]` are image n. */
export async function writeCase(
  storage: Storage,
  o: {
    userId: string;
    batchId: string;
    readAt: Date;
    items: (Item & { id: string })[];
    raw: RawItem[];
    hints: BarcodeHint[];
    photoKeys: string[];
    bytes: Uint8Array[];
  },
) {
  const flagged = o.items.flatMap((it, i) =>
    it.flags.some((f) => REVIEW_FLAGS.includes(f)) ? [{ it, raw: o.raw[i]! }] : [],
  );
  if (!flagged.length) return;
  const images = new Set(flagged.flatMap(({ it }) => it.images));
  await Promise.all(
    [...images].flatMap((n) => {
      const key = o.photoKeys[n - 1];
      const photo = o.bytes[n - 1];
      return key && photo ? [storage.write(`review/${o.userId}/${o.batchId}/${key.split("/").at(-1)}`, photo)] : [];
    }),
  );
  const c: Case = {
    prompt_version: PROMPT_VERSION,
    read_at: o.readAt.toISOString(),
    items: Object.fromEntries(
      flagged.map(({ it, raw }) => [
        it.id,
        { raw, hints: o.hints.filter((h) => it.images.includes(h.image)), flags: it.flags },
      ]),
    ),
  };
  await storage.write(casePath(o.userId, o.batchId), JSON.stringify(c, null, 2), { type: "application/json" });
  for (const { it } of flagged)
    console.log(JSON.stringify({ event: "review_case", flags: it.flags, prompt_version: PROMPT_VERSION }));
}

/** The User set these Items' date: record it as the expected Reminder Date in their batch's case, if they have one. */
export async function addCorrections(
  storage: Storage,
  items: { id: string; userId: string; batchId: string }[],
  date: string,
) {
  // Sequential per batch: concurrent read-modify-writes of one case.json would lose updates.
  for (const [key, group] of Map.groupBy(items, (it) => casePath(it.userId, it.batchId))) {
    const text = await storage
      .file(key)
      .text()
      .catch(() => null); // no case for this batch
    if (!text) continue;
    const c = JSON.parse(text) as Case;
    const hits = group.filter((it) => c.items[it.id]);
    if (!hits.length) continue;
    for (const it of hits) c.items[it.id]!.expected_reminder_date = date;
    await storage.write(key, JSON.stringify(c, null, 2), { type: "application/json" });
  }
}
