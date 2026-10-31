import Anthropic from "@anthropic-ai/sdk";
import sharp from "sharp";
import type { BarcodeHint } from "./barcode";

// Copied from spike/label-reader/src/read.ts (prompt v4). Spike-only parts (cache, budget, CLI, batch runner) dropped.

export const PROMPT_VERSION = "v4";
const MODEL = "claude-sonnet-5-5";
const LONG_EDGE = 1024;

export const SYSTEM = `You read product labels on kitchen items (inside and outside the fridge) from a Photo Batch: photos a Thai user sent at once. Photos are numbered by the "[image N]" marker before each one. Several photos may show the same product (front, back, lid, bottom), in any order.

Return one item per physical product. "images" lists every image id showing that product.

For each item:
- name: short product name as printed (Thai or English), e.g. "มะนาวดอง ตราเซพแพ็ค".
- mfg / exp / bbf: dates by the marker printed next to them.
  - MFG: "MFG", "MFD", "ผลิต", "วันผลิต", "P".
  - EXP: "EXP", "หมดอายุ", "วันหมดอายุ", "E".
  - BBF (any best-before date): "BBF", "BB", "BBD", "BBE", "Best before", "Best before end", "Best by", "Best if used by", "ควรบริโภคก่อน", "賞味期限".
  - Write as YYYY-MM-DD. If the label has only month and year, write YYYY-MM. Do not invent a day.
  - Thai labels usually print day first (DD/MM/YY). Use month names or impossible values (>12) to resolve order when present.
  - Buddhist Era years: 4-digit years above 2400 are BE; subtract 543. Two-digit years 50-99 are BE (25YY); 00-49 are CE (20YY).
  - Absent from the label: null.
- shelf_life: a keeping period counted from MFG, e.g. "อายุ 12 เดือน", "best within 6 months of manufacture". Otherwise null.
- unlabeled_dates: dates printed without any marker, in the same format. Never guess their type.
- raw_text: the date-related text exactly as printed, across all of the item's images, e.g. "MFG 12/03/24 EXP 12/03/26".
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

// $ per 1M tokens for Sonnet 5.5 (input, output), checked 2026-10-31. Cache writes 1.25x, reads 0.1x of input.
const PRICE = [2, 10] as const;
export const cost = (u: Anthropic.Usage) =>
  ((u.input_tokens + (u.cache_creation_input_tokens ?? 0) * 1.25 + (u.cache_read_input_tokens ?? 0) * 0.1) * PRICE[0] +
    u.output_tokens * PRICE[1]) /
  1e6;

/** Long edge 1024 px, JPEG q85, EXIF orientation applied. Never upscales. */
export const toJpeg = (photo: Uint8Array) =>
  sharp(photo)
    .rotate()
    .resize(LONG_EDGE, LONG_EDGE, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toBuffer();

export function createLabelReader(apiKey: string): LabelReader {
  // Pinned so a shell-level ANTHROPIC_BASE_URL / ANTHROPIC_AUTH_TOKEN can't redirect the calls.
  const client = new Anthropic({ apiKey, baseURL: "https://api.anthropic.com", authToken: null });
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
      model: MODEL,
      max_tokens: 16000,
      // Fixed prefix first so it caches; images are the per-request tail.
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      messages: [{ role: "user", content }],
    });
    console.log(
      JSON.stringify({
        event: "label_read",
        prompt_version: PROMPT_VERSION,
        photos: photos.length,
        stop_reason: res.stop_reason,
        usage: res.usage,
        cost_usd: Number(cost(res.usage).toFixed(5)),
        latency_ms: Math.round(performance.now() - started),
      }),
    );
    const text = res.content.find((b) => b.type === "text")?.text;
    if (res.stop_reason !== "end_turn" || !text) throw new Error(`label reader: stop_reason=${res.stop_reason}`);
    return JSON.parse(text) as RawOutput;
  };
}
