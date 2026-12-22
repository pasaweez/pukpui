import { $ } from "bun";
import { mkdir, readdir, stat } from "node:fs/promises";
import { basename, join } from "node:path";

// ponytail: macOS `sips` instead of sharp — sharp's prebuilt libvips can't decode HEIC.
// This makes the spike macOS-only; the server gets JPEG from LINE, so it can use sharp there.

const PHOTO = /\.(heic|heif|jpe?g|png)$/i;
const CACHE = join(import.meta.dir, "..", "runs", "cache");

export type Size = { w: number; h: number; bytes: number };
export type PreparedImage = { id: number; file: string; original: Size; resized: Size; jpeg: Buffer };

/** Photos in a Photo Batch folder, sorted by file name; ids are 1-based in this order. */
export async function listPhotos(dir: string): Promise<string[]> {
  return (await readdir(dir)).filter((f) => PHOTO.test(f)).sort().map((f) => join(dir, f));
}

async function size(file: string): Promise<Size> {
  const out = await $`sips -g pixelWidth -g pixelHeight ${file}`.text();
  const num = (k: string) => Number(out.match(new RegExp(`${k}: (\\d+)`))![1]);
  return { w: num("pixelWidth"), h: num("pixelHeight"), bytes: (await stat(file)).size };
}

/** Converts to JPEG q85; `longEdge` null keeps full resolution. Never upscales. Cached on disk. */
export async function toJpeg(file: string, longEdge: number | null): Promise<string> {
  const dir = join(CACHE, basename(join(file, "..")));
  await mkdir(dir, { recursive: true });
  const out = join(dir, `${basename(file).replace(/\.\w+$/, "")}-${longEdge ?? "full"}.jpg`);
  if (await Bun.file(out).exists()) return out;
  const { w, h } = await size(file);
  const resize = longEdge && Math.max(w, h) > longEdge ? ["-Z", String(longEdge)] : [];
  await $`sips -s format jpeg -s formatOptions 85 ${resize} ${file} --out ${out}`.quiet();
  return out;
}

export async function prepareImage(id: number, file: string, longEdge: number): Promise<PreparedImage> {
  const out = await toJpeg(file, longEdge);
  return { id, file, original: await size(file), resized: await size(out), jpeg: Buffer.from(await Bun.file(out).arrayBuffer()) };
}
