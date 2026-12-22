import sharp from "sharp";
import { prepareZXingModule, readBarcodes as zxing } from "zxing-wasm/reader";

// Adapted from spikes/label-reader/src/barcode.ts: the library reads barcodes, never the AI.

// zxing-wasm fetches its .wasm from jsDelivr by default; load the bundled copy instead (offline-safe in the container).
prepareZXingModule({
  overrides: {
    wasmBinary: await Bun.file(Bun.resolveSync("zxing-wasm/reader/zxing_reader.wasm", import.meta.dir)).arrayBuffer(),
  },
});

export type BarcodeHint = { image: number; value: string; format: string };

// ponytail: retail formats only (EAN/UPC/DataBar). Label QR codes are URLs, not product barcodes.
const OPTIONS = { formats: ["AllRetail" as const], tryHarder: true };
// Full resolution first; a 2000 px copy as fallback (zxing's own downscaling missed one in the spike).
// EAN/UPC check digits (isValid) keep the value exact, never guessed.
const SCALES = [
  async (photo: Uint8Array) => photo,
  (photo: Uint8Array) => sharp(photo).resize(2000, 2000, { fit: "inside", withoutEnlargement: true }).jpeg().toBuffer(),
];

/** Barcodes in one photo (image id `id`), read from the original. Empty if none. */
export async function readBarcodes(id: number, photo: Uint8Array): Promise<BarcodeHint[]> {
  for (const scale of SCALES) {
    const found = (await zxing(await scale(photo), OPTIONS)).filter((r) => r.isValid);
    if (found.length)
      return [...new Map(found.map((r) => [r.text, { image: id, value: r.text, format: r.format }])).values()];
  }
  return [];
}
