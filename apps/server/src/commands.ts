import Anthropic from "@anthropic-ai/sdk";
import type { messagingApi } from "@line/bot-sdk";
import type { Deps } from "./app";
import { copy } from "./copy";
import { cardAction } from "./line/actions";
import { thaiDate } from "./line/card";
import { lineUser } from "./line/users";
import { bangkok } from "./reminders/tick";
import { HAIKU_PRICE } from "./shelf-life";

/** One active Item as the parser sees it; the parser answers with indexes into this list. */
export type ParserItem = { name: string; reminderDate: string | null };
export type Command =
  | { tool: "consume_item"; name: string; items: number[] }
  | { tool: "list_expiring" }
  | { tool: "ask_clarify"; question: string };
/** The User's text + their active Items → exactly one command. The webhook seam gets a fake. */
export type CommandParser = (text: string, items: ParserItem[]) => Promise<Command>;

const DAY = 86_400_000;
const LIST_DAYS = 7;
// ponytail: an "all of them" postback holds up to 7 UUIDs in LINE's 300-char data limit; more matches show the first 7.
const MAX_CHOICES = 7;
const MAX_LIST = 30;

/** Runs a typed message: parse it, execute the one command against the User's Items, reply from templates. */
export async function textCommand(
  deps: Deps,
  lineUserId: string,
  text: string,
): Promise<string | messagingApi.TextMessage> {
  const userId = await lineUser(deps, lineUserId);
  const active = await deps.db.item.findMany({
    where: { userId, status: "active" },
    orderBy: [{ reminderDate: { sort: "asc", nulls: "last" } }, { name: "asc" }],
    select: { id: true, name: true, reminderDate: true },
  });
  const iso = (d: Date | null) => d?.toISOString().slice(0, 10) ?? null;
  const cmd = await deps
    .commandParser(
      text,
      active.map((it) => ({ name: it.name, reminderDate: iso(it.reminderDate) })),
    )
    .catch((e) => {
      console.error("command parse failed", e);
      return null;
    });
  if (!cmd) return copy.notUnderstood;

  if (cmd.tool === "ask_clarify") return cmd.question || copy.notUnderstood;

  const { today } = bangkok(deps.now());
  if (cmd.tool === "list_expiring") {
    const until = today.getTime() + LIST_DAYS * DAY;
    const due = active.filter((it) => it.reminderDate && it.reminderDate.getTime() <= until).slice(0, MAX_LIST);
    if (!due.length) return copy.nothingExpiring;
    const lines = due.map((it) =>
      copy.expiringLine(
        it.name,
        thaiDate(iso(it.reminderDate)!),
        Math.round((it.reminderDate!.getTime() - today.getTime()) / DAY),
      ),
    );
    return copy.expiring(lines);
  }

  // consume_item: one match is consumed right away; several get a pick (each choice, or all) via the card's used postback.
  const matches = [...new Set(cmd.items)].flatMap((i) => active[i - 1] ?? []);
  if (!matches.length) return copy.noMatch(cmd.name);
  if (matches.length === 1) {
    return cardAction(deps, lineUserId, { data: `a=used&i=${matches[0]!.id}` });
  }
  const shown = matches.slice(0, MAX_CHOICES);
  return {
    type: "text",
    text: copy.whichOne(cmd.name),
    quickReply: {
      items: [
        ...shown.map((it) => {
          const d = it.reminderDate ? ` ${thaiDate(iso(it.reminderDate)!)}` : "";
          return {
            type: "action" as const,
            action: {
              type: "postback" as const,
              label: it.name.slice(0, 20 - d.length) + d,
              data: `a=used&i=${it.id}`,
            },
          };
        }),
        {
          type: "action" as const,
          action: {
            type: "postback" as const,
            label: copy.allOfThem,
            data: `a=used&i=${shown.map((it) => it.id).join(",")}`,
          },
        },
      ],
    },
  };
}

const MODEL = "claude-haiku-5-5";
const SYSTEM = `You are the command parser of Pukpui, a Thai LINE bot that remembers expiry dates of the user's kitchen items. The user writes in Thai. You get their message and their active items as a numbered list. Call exactly one tool.

- consume_item: the user says something is used up, finished, eaten or thrown away (e.g. "นมหมดแล้ว", "กินไข่ไปแล้ว"). List the number of every item that could be the one they mean (same or similar food, any brand or size); the server asks them to pick when there are several. Use an empty list when none fits.
- list_expiring: the user asks what is expiring soon or what they have (e.g. "มีอะไรใกล้หมดอายุบ้าง").
- ask_clarify: anything else, or when you can't tell which of the above they want. Write one short, friendly question in Thai as Pukpui (a cute helper who calls itself ปุกปุย and ends sentences with น้า or นะ), saying what Pukpui can do: tell it something is used up, or ask what is expiring soon.`;
const TOOLS: Anthropic.Tool[] = [
  {
    name: "consume_item",
    description: "Mark the user's item(s) as used up.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      required: ["name", "items"],
      properties: {
        name: { type: "string", description: "The item as the user called it, in Thai." },
        items: { type: "array", items: { type: "integer" }, description: "Numbers of every item that could match." },
      },
    },
  },
  {
    name: "list_expiring",
    description: "Show the user's items that are due within 7 days.",
    strict: true,
    input_schema: { type: "object", additionalProperties: false, properties: {} },
  },
  {
    name: "ask_clarify",
    description: "Ask the user one short question in Thai when the message is unclear or not a command.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      required: ["question"],
      properties: { question: { type: "string" } },
    },
  },
];

export function createCommandParser(apiKey: string): CommandParser {
  // Pinned so a shell-level ANTHROPIC_BASE_URL / ANTHROPIC_AUTH_TOKEN can't redirect the calls.
  const client = new Anthropic({ apiKey, baseURL: "https://api.anthropic.com", authToken: null });
  return async (text, items) => {
    const list = items
      .map((it, i) => `${i + 1}. ${it.name}${it.reminderDate ? ` (${it.reminderDate})` : ""}`)
      .join("\n");
    const res = await client.messages.create({
      model: MODEL,
      max_tokens: 1000,
      system: SYSTEM,
      tools: TOOLS,
      tool_choice: { type: "any", disable_parallel_tool_use: true },
      messages: [{ role: "user", content: `Items:\n${list || "(none)"}\n\nMessage: ${text}` }],
    });
    const u = res.usage;
    const call = res.content.find((b) => b.type === "tool_use");
    console.log(
      JSON.stringify({
        event: "command_parse",
        text,
        items: items.length,
        tool: call?.name,
        input: call?.input,
        stop_reason: res.stop_reason,
        usage: u,
        cost_usd: Number(((u.input_tokens * HAIKU_PRICE[0] + u.output_tokens * HAIKU_PRICE[1]) / 1e6).toFixed(6)),
      }),
    );
    if (!call) throw new Error(`command parser: stop_reason=${res.stop_reason}`);
    return { tool: call.name, ...(call.input as object) } as Command;
  };
}
