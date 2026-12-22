// Exports the review log into spike fixtures: one spikes/label-reader/fixtures/review-<read date>-<n>/ per Photo Batch
// with Items whose read_flags show a missed date: their photos from review/ (01.jpg…), expected.draft.json in the spike's
// ground-truth format (Reminder Date prefilled when the User set it) and items.json (the Item ids, so a rerun skips them).
// Run from apps/server: bun --env-file=../../.env scripts/export-review.ts
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { bangkok, isoDay } from "../src/dates";
import { createDb, type Db } from "../src/db";
import { REVIEW_FLAGS } from "../src/label-reader/interpret";
import { createStorage, type Storage } from "../src/storage";

export async function exportReview(db: Db, storage: Storage, fixtures: string) {
  const dirs = (await readdir(fixtures)).filter((d) => d.startsWith("review-"));
  const done = new Set<string>();
  for (const d of dirs) {
    const f = Bun.file(join(fixtures, d, "items.json"));
    if (await f.exists()) for (const id of (await f.json()) as string[]) done.add(id);
  }
  const items = await db.item.findMany({
    where: { readFlags: { hasSome: REVIEW_FLAGS }, id: { notIn: [...done] } },
    include: { batch: { select: { createdAt: true } } },
    orderBy: [{ batch: { createdAt: "asc" } }, { images: "asc" }],
  });
  const made: string[] = [];
  for (const group of Map.groupBy(items, (it) => it.batchId).values()) {
    const { userId, batchId, batch } = group[0]!;
    const day = isoDay(bangkok(batch.createdAt).today);
    let n = 1;
    while (dirs.includes(`review-${day}-${n}`)) n++;
    const name = `review-${day}-${n}`;
    dirs.push(name);
    const dir = join(fixtures, name);

    const images = [...new Set(group.flatMap((it) => it.images))].sort((a, b) => a - b);
    const id = (img: number) => images.indexOf(img) + 1;
    for (const img of images) {
      const photo = await storage
        .file(`review/${userId}/${batchId}/${img}.jpg`)
        .arrayBuffer()
        .catch(() => null);
      if (photo) await Bun.write(join(dir, `${String(id(img)).padStart(2, "0")}.jpg`), photo);
    }
    const draft = group.map((it) => ({
      name: it.name,
      images: it.images.map(id),
      mfg: it.mfg,
      exp: it.exp,
      bbf: it.bbf,
      shelf_life: it.shelfLife,
      reminder_date: it.reminderSource === "user" && it.reminderDate ? isoDay(it.reminderDate) : null,
    }));
    await Bun.write(join(dir, "expected.draft.json"), `${JSON.stringify({ items: draft }, null, 2)}\n`);
    await Bun.write(join(dir, "items.json"), `${JSON.stringify(group.map((it) => it.id))}\n`);
    made.push(name);
  }
  return made;
}

if (import.meta.main) {
  const db = createDb(Bun.env.DATABASE_URL!);
  const storage = createStorage({
    endpoint: Bun.env.S3_ENDPOINT!,
    accessKeyId: Bun.env.S3_ACCESS_KEY_ID!,
    secretAccessKey: Bun.env.S3_SECRET_ACCESS_KEY!,
    bucket: Bun.env.S3_BUCKET!,
  });
  const made = await exportReview(db, storage, join(import.meta.dir, "../../../spikes/label-reader/fixtures"));
  console.log(
    `${made.length} new review fixture(s): ${made.join(", ")}; check each draft, then save it as expected.json`,
  );
  await db.$disconnect();
}
