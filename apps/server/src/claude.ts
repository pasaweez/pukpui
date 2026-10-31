import Anthropic from "@anthropic-ai/sdk";

export const HAIKU = "claude-haiku-5-5";
export const SONNET = "claude-sonnet-5-5";
// $ per 1M tokens (input, output), checked 2026-10-31. Cache writes 1.25x, reads 0.1x of input.
const PRICE = { [HAIKU]: [0.1, 0.5], [SONNET]: [2, 10] } as const;

// Pinned so a shell-level ANTHROPIC_BASE_URL / ANTHROPIC_AUTH_TOKEN can't redirect the calls.
export const anthropic = (apiKey: string) =>
  new Anthropic({ apiKey, baseURL: "https://api.anthropic.com", authToken: null });

/** One JSON log line per call: the caller's fields, then stop reason, usage and cost. */
export function logUsage(event: string, model: keyof typeof PRICE, res: Anthropic.Message, extra: object) {
  const u = res.usage;
  const [input, output] = PRICE[model];
  const cost =
    ((u.input_tokens + (u.cache_creation_input_tokens ?? 0) * 1.25 + (u.cache_read_input_tokens ?? 0) * 0.1) * input +
      u.output_tokens * output) /
    1e6;
  console.log(
    JSON.stringify({ event, ...extra, stop_reason: res.stop_reason, usage: u, cost_usd: Number(cost.toFixed(6)) }),
  );
}
