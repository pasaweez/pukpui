import Anthropic from "@anthropic-ai/sdk";
import type { Db } from "./db";

/** Haiku's answer for a food the table doesn't know; null when it isn't a perishable food it can judge. */
export type Estimate = { fridge_days: number; confidence: "high" | "medium" | "low" };
/** Item name → fridge keeping time. The webhook seam gets a fake. */
export type Estimator = (name: string) => Promise<Estimate | null>;

/**
 * Fridge days for an Item with no printed date: the researched table first, then the estimator (saved back to the
 * table so the next time is a table hit). Null when neither knows.
 */
export async function fridgeDays(db: Db, estimator: Estimator, name: string): Promise<number | null> {
  // ponytail: the longest table name contained in the Item name wins (Thai has no word breaks to match on).
  const [hit] = await db.$queryRaw<{ fridge_days: number }[]>`
    SELECT fridge_days FROM shelf_life WHERE strpos(${name}, name) > 0 ORDER BY length(name) DESC LIMIT 1`;
  if (hit) return hit.fridge_days;
  // Estimating is a bonus: a failure leaves the Item without a date (picker only), it must not cost the card.
  const est = await estimator(name).catch((e) => {
    console.error("shelf-life estimate failed", e);
    return null;
  });
  if (!est) return null;
  await db.shelfLife.upsert({
    where: { name },
    create: { name, category: "unknown", fridgeDays: est.fridge_days, source: "haiku", confidence: est.confidence },
    update: {},
  });
  return est.fridge_days;
}

const MODEL = "claude-haiku-5-5";
const SYSTEM = `A Thai user photographed a kitchen item whose label shows no date. Given its name, say how many whole days it keeps in a home fridge (4°C) from today, counted conservatively for food safety (the shorter end of the usual range).

Return null fridge_days when the item is not a fresh or perishable food (e.g. packaged goods that normally carry a printed date, non-food), or when you can't tell what it is.
confidence: "high" for a common food with a well-known keeping time, "medium" if mostly sure, "low" if guessing.`;
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["fridge_days", "confidence"],
  properties: {
    fridge_days: { type: ["integer", "null"] },
    confidence: { type: "string", enum: ["high", "medium", "low"] },
  },
};
// $ per 1M tokens for Haiku 5.5 (input, output), checked 2026-10-31.
export const HAIKU_PRICE = [0.1, 0.5] as const;

export function createEstimator(apiKey: string): Estimator {
  // Pinned so a shell-level ANTHROPIC_BASE_URL / ANTHROPIC_AUTH_TOKEN can't redirect the calls.
  const client = new Anthropic({ apiKey, baseURL: "https://api.anthropic.com", authToken: null });
  return async (name) => {
    const res = await client.messages.create({
      model: MODEL,
      max_tokens: 2000,
      system: SYSTEM,
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      messages: [{ role: "user", content: name }],
    });
    const u = res.usage;
    const text = res.content.find((b) => b.type === "text")?.text;
    console.log(
      JSON.stringify({
        event: "shelf_life_estimate",
        name,
        answer: text,
        stop_reason: res.stop_reason,
        usage: u,
        cost_usd: Number(((u.input_tokens * HAIKU_PRICE[0] + u.output_tokens * HAIKU_PRICE[1]) / 1e6).toFixed(6)),
      }),
    );
    if (res.stop_reason !== "end_turn" || !text) throw new Error(`estimator: stop_reason=${res.stop_reason}`);
    const out = JSON.parse(text) as { fridge_days: number | null; confidence: Estimate["confidence"] };
    return out.fridge_days === null ? null : { fridge_days: out.fridge_days, confidence: out.confidence };
  };
}
