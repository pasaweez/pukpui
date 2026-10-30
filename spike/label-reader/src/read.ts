import Anthropic from "@anthropic-ai/sdk";
import { mkdir } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { readBarcodes } from "./barcode";
import { interpret } from "./interpret";
import { listPhotos, prepareImage, type PreparedImage } from "./prepare";

// Pinned so a shell-level ANTHROPIC_BASE_URL / ANTHROPIC_AUTH_TOKEN (e.g. from an agent harness) can't hijack the spike.
export const client = () => new Anthropic({ baseURL: "https://api.anthropic.com", authToken: null });

export const PROMPT_VERSION = "v2";

export const SYSTEM = `You read product labels on kitchen items (inside and outside the fridge) from a Photo Batch: photos a Thai user sent at once. Photos are numbered by the "[image N]" marker before each one. Several photos may show the same product (front, back, lid, bottom), in any order.

Return one item per physical product. "images" lists every image id showing that product.

For each item:
- name: short product name as printed (Thai or English), e.g. "มะนาวดอง ตราเซพแพ็ค".
- mfg / exp / bbf / bbe: dates by the marker printed next to them.
  - MFG: "MFG", "MFD", "ผลิต", "วันผลิต", "P".
  - EXP: "EXP", "หมดอายุ", "วันหมดอายุ", "E".
  - BBF: "BBF", "BB", "BBD", "Best before", "Best by", "Best if used by", "ควรบริโภคก่อน", "賞味期限".
  - BBE: "BBE", "Best before end". Kept separate from BBF — never merge the two.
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
        required: ["name", "images", "barcode", "mfg", "exp", "bbf", "bbe", "shelf_life", "unlabeled_dates", "raw_text", "confidence"],
        properties: {
          name: { type: "string" },
          images: { type: "array", items: { type: "integer" } },
          barcode: { type: ["string", "null"] },
          mfg: DATE,
          exp: DATE,
          bbf: DATE,
          bbe: DATE,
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
  bbe: string | null;
  shelf_life: ShelfLife | null;
  unlabeled_dates: string[];
  raw_text: string;
  confidence: "high" | "medium" | "low";
};
export type RawOutput = { items: RawItem[] };

export const MODELS = { sonnet: "claude-sonnet-5-5", haiku: "claude-haiku-5-5", opus: "claude-opus-5-5" } as const;
export type ModelName = keyof typeof MODELS;
export type Effort = "low" | "medium" | "high";
export type Config = { model: ModelName; longEdge: number; effort: Effort };
export type BarcodeHint = { image: number; value: string; format: string };

// $ per 1M tokens (input, output) — re-check pricing before trusting budget numbers.
export const PRICES: Record<ModelName, [number, number]> = { sonnet: [2, 10], haiku: [0.1, 0.5], opus: [4, 20] };

export function cost(model: ModelName, u: Anthropic.Usage): number {
  const [inp, out] = PRICES[model];
  const input = u.input_tokens + (u.cache_creation_input_tokens ?? 0) * 1.25 + (u.cache_read_input_tokens ?? 0) * 0.1;
  return (input * inp + u.output_tokens * out) / 1e6;
}

export function buildRequest(images: PreparedImage[], hints: BarcodeHint[], config: Config): Anthropic.MessageCreateParamsNonStreaming {
  const content: Anthropic.ContentBlockParam[] = images.flatMap((img) => [
    { type: "text" as const, text: `[image ${img.id}]` },
    { type: "image" as const, source: { type: "base64" as const, media_type: "image/jpeg" as const, data: img.jpeg.toString("base64") } },
  ]);
  const hintText = hints.length
    ? hints.map((h) => `image ${h.image}: ${h.value} (${h.format})`).join("\n")
    : "none found";
  content.push({ type: "text", text: `Barcode hints:\n${hintText}` });
  return {
    model: MODELS[config.model],
    max_tokens: 16000,
    // Fixed prefix first so it caches; images and hints are the per-request tail.
    system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
    output_config: { effort: config.effort, format: { type: "json_schema", schema: SCHEMA } },
    messages: [{ role: "user", content }],
  };
}

export type ReadResult = {
  ok: boolean;
  output: RawOutput | null;
  error: string | null;
  stopReason: string | null;
  usage: Anthropic.Usage | null;
  costUsd: number;
  latencyMs: number;
};

export async function readBatch(client: Anthropic, images: PreparedImage[], hints: BarcodeHint[], config: Config) {
  const request = buildRequest(images, hints, config);
  const started = performance.now();
  let result: ReadResult;
  let response: Anthropic.Message | null = null;
  try {
    response = await client.messages.create(request);
    const text = response.content.find((b) => b.type === "text")?.text;
    let output: RawOutput | null = null;
    let error = `stop_reason=${response.stop_reason}${response.stop_details ? ` ${JSON.stringify(response.stop_details)}` : ""}`;
    if (response.stop_reason === "end_turn" && text) {
      try {
        output = JSON.parse(text);
      } catch (e) {
        error = `unparseable output: ${e}`; // billed anyway, so cost below still counts
      }
    }
    const ok = !!output;
    result = {
      ok,
      output,
      error: ok ? null : error,
      stopReason: response.stop_reason,
      usage: response.usage,
      costUsd: cost(config.model, response.usage),
      latencyMs: 0,
    };
  } catch (e) {
    result = { ok: false, output: null, error: String(e), stopReason: null, usage: null, costUsd: 0, latencyMs: 0 };
  }
  result.latencyMs = Math.round(performance.now() - started);
  return { result, request, response };
}

export const RUNS = join(import.meta.dir, "..", "runs");

/** Writes everything about one call (image bytes stripped) to runs/; returns the log path. */
export async function writeLog(kind: string, batch: string, data: Record<string, unknown>): Promise<string> {
  await mkdir(RUNS, { recursive: true });
  const path = join(RUNS, `${new Date().toISOString().replace(/[:.]/g, "-")}-${kind}-${batch}.json`);
  const strip = (k: string, v: unknown) => (k === "data" && typeof v === "string" && v.length > 1000 ? `<${v.length} b64 chars>` : k === "jpeg" ? undefined : v);
  await Bun.write(path, JSON.stringify({ prompt_version: PROMPT_VERSION, ...data }, strip, 2));
  // Single choke point for spend: every live call is logged, so every live call counts against the budget.
  const usd = (data.result as ReadResult | undefined)?.costUsd;
  if (usd) {
    const b = await loadBudget();
    await saveBudget({ ...b, spent_usd: b.spent_usd + usd });
  }
  return path;
}

export const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" });

/** Shared CLI flags: [--model sonnet|haiku|opus] [--edge 1568] [--effort low|medium|high]; returns config + positional args. */
export function cliConfig(usage: string): { config: Config; args: string[] } {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { model: { type: "string", default: "sonnet" }, edge: { type: "string", default: "1568" }, effort: { type: "string", default: "low" } },
  });
  if (!positionals.length || !(values.model! in MODELS)) throw new Error(`usage: ${usage} [--model sonnet|haiku|opus] [--edge N] [--effort low|medium|high]`);
  return { config: { model: values.model as ModelName, longEdge: Number(values.edge), effort: values.effort as Effort }, args: positionals };
}

/** Photo Batch folder → images resized to `longEdge` + barcode hints from the originals. */
export async function prepareBatch(dir: string, longEdge: number) {
  const files = await listPhotos(dir);
  const images = await Promise.all(files.map((f, i) => prepareImage(i + 1, f, longEdge)));
  const barcodes = await Promise.all(files.map((f, i) => readBarcodes(i + 1, f))); // per image, [] when none found
  return { files, images, barcodes, hints: barcodes.flat() };
}
export type PreparedBatch = Awaited<ReturnType<typeof prepareBatch>>;

/** Photo Batch folder → prepared images + barcode hints → Claude → Interpret. Everything needed for the log. */
export async function runBatch(dir: string, config: Config, prepared?: PreparedBatch) {
  const { files, images, barcodes, hints } = prepared ?? (await prepareBatch(dir, config.longEdge));
  const date = today();
  const { result, request, response } = await readBatch(client(), images, hints, config);
  const items = result.output ? interpret(result.output, date, hints.map((h) => h.value)) : [];
  return {
    batch: basename(resolve(dir)), result, items,
    log: { config, today: date, images, barcodes: barcodes.map((found, i) => ({ image: i + 1, file: files[i], found })), hints, request, response, result, items },
  };
}

/** Input tokens for a request, via the free count_tokens endpoint. */
export async function countInputTokens(c: Anthropic, request: Anthropic.MessageCreateParamsNonStreaming): Promise<number> {
  const { max_tokens, ...rest } = request;
  return (await c.messages.countTokens(rest)).input_tokens;
}

export const BUDGET_USD = 20;
const BUDGET = join(RUNS, "budget.json");
export type Budget = { spent_usd: number; warned: number[] }; // warned: thresholds (0.5, 0.9) already confirmed

export async function loadBudget(): Promise<Budget> {
  const f = Bun.file(BUDGET);
  return (await f.exists()) ? await f.json() : { spent_usd: 0, warned: [] };
}
export async function saveBudget(b: Budget) {
  await mkdir(RUNS, { recursive: true });
  await Bun.write(BUDGET, JSON.stringify(b, null, 2));
}
