import type Anthropic from "@anthropic-ai/sdk";
import sharp from "sharp";
import { anthropic, logUsage, SONNET } from "../claude";
import type { BarcodeHint } from "./barcode";

// Copied from spikes/label-reader/src/read.ts (prompt v4; v5 adds front_image and date_image; v6 adds the "BF" marker; v7 adds date_box; v8: a marker covers a date on the next line, separator-less dates like "120127" are DDMMYY). Spike-only parts (cache, budget, CLI, batch runner) dropped.

export const PROMPT_VERSION = "v8";
export const LONG_EDGE = 1024;

export const SYSTEM = `You read product labels on kitchen items (inside and outside the fridge) from a Photo Batch: photos a Thai user sent at once. Photos are numbered by the "[image N]" marker before each one. Several photos may show the same product (front, back, lid, bottom), in any order.

Return one item per physical product. "images" lists every image id showing that product.

For each item:
- name: short product name as printed (Thai or English), e.g. "มะนาวดอง ตราเซพแพ็ค".
- mfg / exp / bbf: dates by the marker printed next to them.
  - MFG: "MFG", "MFD", "ผลิต", "วันผลิต", "P".
  - EXP: "EXP", "หมดอายุ", "วันหมดอายุ", "E".
  - BBF (any best-before date): "BBF", "BF", "BB", "BBD", "BBE", "Best before", "Best before end", "Best by", "Best if used by", "ควรบริโภคก่อน", "賞味期限".
  - A marker also covers a date printed beside it or on the next line, e.g. "ควรบริโภคก่อน/Before" above "120127 1BH2" is a BBF.
  - Write as YYYY-MM-DD. If the label has only month and year, write YYYY-MM. Do not invent a day.
  - Thai labels usually print day first (DD/MM/YY). Six digits with no separator are DDMMYY: "120127" is 2027-01-12. Letters or digits after the date (e.g. "1BH2") are a lot code, not a date. Use month names or impossible values (>12) to resolve order when present.
  - Buddhist Era years: 4-digit years above 2400 are BE; subtract 543. Two-digit years 50-99 are BE (25YY); 00-49 are CE (20YY).
  - Absent from the label: null.
- shelf_life: a keeping period counted from MFG, e.g. "อายุ 12 เดือน", "best within 6 months of manufacture". Otherwise null.
- unlabeled_dates: dates printed without any marker, converted to the same YYYY-MM-DD or YYYY-MM format. Never guess their type.
- raw_text: the date-related text exactly as printed, across all of the item's images, e.g. "MFG 12/03/24 EXP 12/03/26".
- front_image: the image id from "images" that best shows the product's front (brand, name, packaging art) for a thumbnail, not the date or barcode panel; null if none does.
- date_image: the image id from "images" where the printed date used for the reminder (EXP, else BBF, else MFG) is clearest; null if no image shows a date.
- date_box: [x0, y0, x1, y1], pixel coordinates in date_image as you see it, tightly around that printed date and its marker; null if date_image is null.
- barcode: one value from the barcode hints for this item's images, or null. Never read barcode digits yourself.
- confidence: "low" if any date is blurry, cut off, ambiguous in day/month order, or its type is unclear; "medium" if mostly sure; "high" if every date is crisp and unambiguous.

Items with no visible date still count as items.`;

const DATE = { type: ["string", "null"] };

export const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["items"],
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "name",
          "images",
          "front_image",
          "date_image",
          "date_box",
          "barcode",
          "mfg",
          "exp",
          "bbf",
          "shelf_life",
          "unlabeled_dates",
          "raw_text",
          "confidence",
        ],
        properties: {
          name: { type: "string" },
          images: { type: "array", items: { type: "integer" } },
          front_image: { type: ["integer", "null"] },
          date_image: { type: ["integer", "null"] },
          date_box: { anyOf: [{ type: "array", items: { type: "number" } }, { type: "null" }] },
          barcode: { type: ["string", "null"] },
          mfg: DATE,
          exp: DATE,
          bbf: DATE,
          shelf_life: {
            anyOf: [
              {
                type: "object",
                additionalProperties: false,
                required: ["amount", "unit"],
                properties: { amount: { type: "integer" }, unit: { type: "string", enum: ["day", "month", "year"] } },
              },
              { type: "null" },
            ],
          },
          unlabeled_dates: { type: "array", items: { type: "string" } },
          raw_text: { type: "string" },
          confidence: { type: "string", enum: ["high", "medium", "low"] },
        },
      },
    },
  },
};

export type ShelfLife = { amount: number; unit: "day" | "month" | "year" };
export type RawItem = {
  name: string;
  images: number[];
  front_image?: number | null; // optional so older fakes and outputs still type-check
  date_image?: number | null; // same
  date_box?: number[] | null; // same; in date_image as the reader saw it (toJpeg)
  barcode: string | null;
  mfg: string | null;
  exp: string | null;
  bbf: string | null;
  shelf_life: ShelfLife | null;
  unlabeled_dates: string[];
  raw_text: string;
  confidence: "high" | "medium" | "low";
};
export type RawOutput = { items: RawItem[] };

/** Photos of one Photo Batch (in order; ids are 1-based) + barcodes the library found → raw Items. The webhook seam gets a fake. */
export type LabelReader = (photos: Uint8Array[], hints: BarcodeHint[]) => Promise<RawOutput>;

/** Long edge 1024 px, JPEG q85, EXIF orientation applied. Never upscales. */
export const toJpeg = (photo: Uint8Array) =>
  sharp(photo)
    .rotate()
    .resize(LONG_EDGE, LONG_EDGE, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toBuffer();

export function createLabelReader(apiKey: string): LabelReader {
  const client = anthropic(apiKey);
  return async (photos, hints) => {
    const jpegs = await Promise.all(photos.map(toJpeg));
    const content: Anthropic.ContentBlockParam[] = jpegs.flatMap((jpeg, i) => [
      { type: "text" as const, text: `[image ${i + 1}]` },
      {
        type: "image" as const,
        source: { type: "base64" as const, media_type: "image/jpeg" as const, data: jpeg.toString("base64") },
      },
    ]);
    const hintText = hints.length
      ? hints.map((h) => `image ${h.image}: ${h.value} (${h.format})`).join("\n")
      : "none found";
    content.push({ type: "text", text: `Barcode hints:\n${hintText}` });
    const started = performance.now();
    const res = await client.messages.create({
      model: SONNET,
      max_tokens: 16000,
      // Fixed prefix first so it caches; images are the per-request tail.
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      messages: [{ role: "user", content }],
    });
    logUsage("label_read", SONNET, res, {
      prompt_version: PROMPT_VERSION,
      photos: photos.length,
      latency_ms: Math.round(performance.now() - started),
    });
    const text = res.content.find((b) => b.type === "text")?.text;
    if (res.stop_reason !== "end_turn" || !text) throw new Error(`label reader: stop_reason=${res.stop_reason}`);
    return JSON.parse(text) as RawOutput;
  };
}
