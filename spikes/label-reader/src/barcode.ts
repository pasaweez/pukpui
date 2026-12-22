import { readBarcodes as zxing } from "zxing-wasm/reader";
import { toJpeg } from "./prepare";
import type { BarcodeHint } from "./read";

// ponytail: retail formats only (EAN/UPC/DataBar). Label QR codes are URLs, not product barcodes; add "QRCode" if one ever is.
const OPTIONS = { formats: ["AllRetail" as const], tryHarder: true };
// Full resolution first; a 2000px copy as fallback found one extra barcode on batch-001 (zxing's own
// downscaling missed it). EAN/UPC check digits (isValid) keep the value exact, never guessed.
const SCALES = [null, 2000];

/** Barcodes in one photo, read by the library from the original photo. Empty if none. */
export async function readBarcodes(id: number, file: string): Promise<BarcodeHint[]> {
  for (const scale of SCALES) {
    const found = (await zxing(await Bun.file(await toJpeg(file, scale)).bytes(), OPTIONS)).filter((r) => r.isValid);
    if (found.length) return [...new Map(found.map((r) => [r.text, { image: id, value: r.text, format: r.format }])).values()];
  }
  return [];
}
