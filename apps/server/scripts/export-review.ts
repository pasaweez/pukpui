// Exports review cases (MinIO review/<userId>/<batchId>/) into spike fixtures, one folder per case:
// spike/label-reader/fixtures/review-<read date>-<n>/ with the flagged Items' photos (01.jpg…), an expected.draft.json
// in the spike's ground-truth format (Reminder Date prefilled from the User's correction, if any) and case.json
// (the case without its MinIO path, plus `batch` to skip it next time and `photos`: fixture image id → case image id).
// Run from apps/server: bun --env-file=../../.env scripts/export-review.ts
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import type { RawItem } from "../src/label-reader/read";
import { createStorage } from "../src/storage";

const FIXTURES = join(import.meta.dir, "../../../spike/label-reader/fixtures");
const storage = createStorage({
  endpoint: Bun.env.S3_ENDPOINT!,
  accessKeyId: Bun.env.S3_ACCESS_KEY_ID!,
  secretAccessKey: Bun.env.S3_SECRET_ACCESS_KEY!,
  bucket: Bun.env.S3_BUCKET!,
});

type Case = {
  prompt_version: string;
  read_at: string;
  items: Record<string, { raw: RawItem; flags: string[]; expected_reminder_date?: string }>;
};

const keys: string[] = [];
let continuationToken: string | undefined;
do {
  const page = await storage.list({ prefix: "review/", continuationToken });
  keys.push(...(page.contents ?? []).map((o) => o.key));
  continuationToken = page.isTruncated ? page.nextContinuationToken : undefined;
} while (continuationToken);

const dirs = (await readdir(FIXTURES)).filter((d) => d.startsWith("review-"));
const exported = new Set(
  await Promise.all(
    dirs.map(async (d) => {
      const f = Bun.file(join(FIXTURES, d, "case.json"));
      return (await f.exists()) ? ((await f.json()) as { batch: string }).batch : "";
    }),
  ),
);

let made = 0;
for (const key of keys.filter((k) => k.endsWith("/case.json"))) {
  const prefix = key.slice(0, -"case.json".length);
  const batch = prefix.split("/").at(-2)!;
  if (exported.has(batch)) continue;
  const c = (await storage.file(key).json()) as Case;
  const day = c.read_at.slice(0, 10);
  let n = 1;
  while (dirs.includes(`review-${day}-${n}`)) n++;
  const name = `review-${day}-${n}`;
  dirs.push(name);
  const dir = join(FIXTURES, name);

  const images = [...new Set(Object.values(c.items).flatMap((it) => it.raw.images))].sort((a, b) => a - b);
  const id = (img: number) => images.indexOf(img) + 1;
  for (const img of images) {
    const photo = keys.find((k) => k.startsWith(prefix) && k.slice(prefix.length).split(".")[0] === String(img));
    if (!photo) continue;
    const ext = photo.split(".").at(-1);
    await Bun.write(join(dir, `${String(id(img)).padStart(2, "0")}.${ext}`), await storage.file(photo).arrayBuffer());
  }
  const draft = {
    items: Object.values(c.items).map(({ raw, expected_reminder_date }) => ({
      name: raw.name,
      images: raw.images.map(id),
      mfg: raw.mfg,
      exp: raw.exp,
      bbf: raw.bbf,
      shelf_life: raw.shelf_life,
      reminder_date: expected_reminder_date ?? null,
    })),
  };
  await Bun.write(join(dir, "expected.draft.json"), `${JSON.stringify(draft, null, 2)}\n`);
  const photos = Object.fromEntries(images.map((img) => [id(img), img]));
  await Bun.write(join(dir, "case.json"), `${JSON.stringify({ batch, photos, ...c }, null, 2)}\n`);
  console.log(`${name}: ${draft.items.length} Item(s), ${images.length} photo(s)`);
  made++;
}
console.log(`${made} new review fixture(s); review them, then save as expected.json`);
