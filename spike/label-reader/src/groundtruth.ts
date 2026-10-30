import { readdir } from "node:fs/promises";
import { join } from "node:path";
import type { Item } from "./interpret";
import { listPhotos } from "./prepare";
import type { ShelfLife } from "./read";

export type GtItem = {
  name: string;
  images: number[];
  mfg: string | null;
  exp: string | null;
  bbf: string | null;
  bbe: string | null;
  shelf_life: ShelfLife | null;
  reminder_date: string | null;
};
export type GroundTruth = { items: GtItem[] };

export const FIXTURES = join(import.meta.dir, "..", "fixtures");
export const draftPath = (dir: string) => join(dir, "expected.draft.json");
export const approvedPath = (dir: string) => join(dir, "expected.json");

/** Drops reading-only fields so the draft can be promoted to expected.json as-is. */
export const toGroundTruth = (items: Item[]): GroundTruth => ({
  items: items.map(({ name, images, mfg, exp, bbf, bbe, shelf_life, reminder_date }) => ({ name, images, mfg, exp, bbf, bbe, shelf_life, reminder_date })),
});

/** Approved ground truth only — the draft is never read as ground truth. */
export async function loadApproved(dir: string): Promise<GroundTruth | null> {
  const f = Bun.file(approvedPath(dir));
  return (await f.exists()) ? ((await f.json()) as GroundTruth) : null;
}

export type BatchStatus = "approved" | "pending review" | "no draft";
export type Batch = { name: string; dir: string; photos: number; status: BatchStatus };

export async function listBatches(root = FIXTURES): Promise<Batch[]> {
  const entries = await readdir(root, { withFileTypes: true });
  return Promise.all(
    entries.filter((e) => e.isDirectory()).sort((a, b) => a.name.localeCompare(b.name)).map(async (e) => {
      const dir = join(root, e.name);
      const status: BatchStatus = (await Bun.file(approvedPath(dir)).exists())
        ? "approved"
        : (await Bun.file(draftPath(dir)).exists()) ? "pending review" : "no draft";
      return { name: e.name, dir, photos: (await listPhotos(dir)).length, status };
    }),
  );
}
