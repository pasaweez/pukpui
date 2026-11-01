import type Anthropic from "@anthropic-ai/sdk";
import type { messagingApi } from "@line/bot-sdk";
import { z } from "zod";
import type { Deps } from "../app";
import { anthropic, HAIKU, logUsage } from "../claude";
import { copy } from "../copy";
import { addDays, bangkok, daysBetween, isoDay, thaiDate } from "../dates";
import { cardAction, postbackData, settingRows, settingsSchema } from "./actions";
import { photoUrl } from "../photos";
import { reminderBubble } from "../reminders/tick";
import { BUBBLES_PER_CAROUSEL, carousels } from "./card";
import { lineUser } from "./users";

/** One active Item as the parser sees it; the parser answers with indexes into this list. */
export type ParserItem = { name: string; reminderDate: string | null };
const pick = { name: z.string(), items: z.array(z.int()) };
/** What Haiku may answer, checked at the boundary (dates are YYYY-MM-DD; a Buddhist Era year is folded later). */
const commandSchema = z.discriminatedUnion("tool", [
  z.object({ tool: z.literal("consume_item"), ...pick }),
  z.object({ tool: z.literal("snooze_reminder"), ...pick, date: z.iso.date() }),
  z.object({ tool: z.literal("set_expiry"), ...pick, date: z.iso.date() }),
  z.object({
    tool: z.literal("update_settings"),
    advance_days: settingsSchema.shape.advanceDays.unwrap().nullable(),
    remind_at: settingsSchema.shape.remindAt.unwrap().nullable(),
  }),
  z.object({ tool: z.literal("list_expiring") }),
  z.object({ tool: z.literal("list_all") }),
  z.object({ tool: z.literal("delete_all_data") }),
  z.object({ tool: z.literal("ask_clarify"), question: z.string() }),
]);
export type Command = z.infer<typeof commandSchema>;
/** The User's text + their active Items + today's Bangkok date (YYYY-MM-DD) → exactly one command. The webhook seam gets a fake. */
export type CommandParser = (text: string, items: ParserItem[], today: string) => Promise<Command>;

const LIST_DAYS = 7;
// ponytail: an "all of them" postback holds up to 7 UUIDs (+ a date) in LINE's 300-char data limit; more matches show the first 7.
const MAX_CHOICES = 7;
const MAX_LIST = 30;
// One reply holds 5 messages: the count line, then carousels of 12; past that, 3 carousels and a "more" line.
const ALL_FITS = 4 * BUBBLES_PER_CAROUSEL;
const ALL_SHOWN = 3 * BUBBLES_PER_CAROUSEL;

/** Runs a typed message: parse it, execute the one command against the User's Items, reply from templates. */
export async function textCommand(
  deps: Deps,
  lineUserId: string,
  text: string,
): Promise<string | messagingApi.Message | messagingApi.Message[]> {
  const userId = await lineUser(deps, lineUserId);
  const active = await deps.db.item.findMany({
    where: { userId, status: "active" },
    orderBy: [{ reminderDate: { sort: "asc", nulls: "last" } }, { name: "asc" }],
    select: { id: true, name: true, reminderDate: true, reminderSource: true, snoozeUntil: true, thumbKey: true },
  });
  const { today } = bangkok(deps.now());
  const cmd = await deps
    .commandParser(
      text,
      active.map((it) => ({ name: it.name, reminderDate: it.reminderDate && isoDay(it.reminderDate) })),
      isoDay(today),
    )
    .catch((e) => {
      console.error("command parse failed", e);
      return null;
    });
  if (!cmd) return copy.notUnderstood;

  // No emoji in Pukpui's voice, even if Haiku adds one (VS16 and ZWJ go too, or they'd dangle).
  if (cmd.tool === "ask_clarify")
    return cmd.question.replace(/\p{Extended_Pictographic}|[️‍]/gu, "").trim() || copy.notUnderstood;

  if (cmd.tool === "list_expiring") {
    const until = addDays(today, LIST_DAYS);
    const due = active
      .filter((it) => it.reminderDate && it.reminderDate.getTime() <= until.getTime())
      .slice(0, MAX_LIST);
    if (!due.length) return copy.nothingExpiring;
    const lines = due.map((it) =>
      copy.expiringLine(it.name, thaiDate(isoDay(it.reminderDate!)), daysBetween(today, it.reminderDate!)),
    );
    return copy.expiring(lines);
  }

  if (cmd.tool === "list_all") {
    if (!active.length) return copy.nothingYet;
    const shown = active.length > ALL_FITS ? active.slice(0, ALL_SHOWN) : active;
    return [
      { type: "text", text: copy.allCount(active.length) },
      ...carousels(
        copy.allCount(active.length),
        shown.map((it) => reminderBubble(it, today, it.thumbKey && photoUrl(deps, it.thumbKey))),
      ),
      ...(shown.length < active.length
        ? [{ type: "text" as const, text: copy.allMore(active.length - shown.length) }]
        : []),
    ];
  }

  if (cmd.tool === "delete_all_data") {
    // The card names this User, so after a delete the old card can't touch the fresh User a later message creates.
    return confirmCard(
      copy.deleteAsk,
      [copy.deleteWhat],
      copy.deleteConfirm,
      postbackData("delete_all", { u: userId }),
    );
  }

  if (cmd.tool === "update_settings") {
    // Old versus new with a confirm button (Flex, since quick replies don't show everywhere); saved only on the tap.
    const old = await deps.db.profile.findUniqueOrThrow({
      where: { userId },
      select: { advanceDays: true, remindAt: true },
    });
    const next = {
      ...(cmd.advance_days !== null && cmd.advance_days !== old.advanceDays && { advanceDays: cmd.advance_days }),
      ...(cmd.remind_at !== null && cmd.remind_at !== old.remindAt && { remindAt: cmd.remind_at }),
    };
    const rows = settingRows(next, old);
    if (!rows.length) return copy.settingsSame;
    const data = postbackData("settings", { n: next.advanceDays, t: next.remindAt });
    return confirmCard(copy.settingsAsk, rows, copy.confirm, data);
  }

  // Pick commands: one match is acted on right away; several get a pick (each choice, or all) via the card postbacks.
  const action = ({ consume_item: "used", snooze_reminder: "snooze", set_expiry: "expiry" } as const)[cmd.tool];
  const data = (ids: string) => postbackData(action, { i: ids, d: "date" in cmd ? cmd.date : undefined });
  const matches = [...new Set(cmd.items)].flatMap((i) => active[i - 1] ?? []);
  if (!matches.length) return copy.noMatch(cmd.name);
  if (matches.length === 1) return cardAction(deps, lineUserId, { data: data(matches[0]!.id) });
  const shown = matches.slice(0, MAX_CHOICES);
  return {
    type: "text",
    text: copy.whichOne[action](cmd.name),
    quickReply: {
      items: [
        ...shown.map((it) => {
          const d = it.reminderDate ? ` ${thaiDate(isoDay(it.reminderDate))}` : "";
          return {
            type: "action" as const,
            action: {
              type: "postback" as const,
              label: it.name.slice(0, 20 - d.length) + d,
              data: data(it.id),
              displayText: it.name + d,
            },
          };
        }),
        {
          type: "action" as const,
          action: {
            type: "postback" as const,
            label: copy.allOfThem[action],
            displayText: copy.allOfThem[action],
            data: data(shown.map((it) => it.id).join(",")),
          },
        },
      ],
    },
  };
}

/** A question, detail rows and one confirm button (Flex, since quick replies don't show everywhere). */
const confirmCard = (ask: string, rows: string[], label: string, data: string): messagingApi.FlexMessage => ({
  type: "flex",
  altText: `${ask} ${rows.join(" ")}`,
  contents: {
    type: "bubble",
    body: {
      type: "box",
      layout: "vertical",
      spacing: "sm",
      contents: [
        { type: "text", text: ask, weight: "bold", wrap: true },
        ...rows.map((text) => ({ type: "text" as const, text, size: "sm" as const, wrap: true })),
      ],
    },
    footer: {
      type: "box",
      layout: "vertical",
      contents: [{ type: "button", style: "primary", action: { type: "postback", label, data, displayText: label } }],
    },
  },
});

const SYSTEM = `You are the command parser of Pukpui, a Thai LINE bot that remembers expiry dates of the user's kitchen items and reminds them every day. The user writes in Thai. You get today's date in Thailand, their active items as a numbered list (with each item's current date), and their message. Call exactly one tool.

- consume_item: the user says something is used up, finished, eaten or thrown away (e.g. "นมหมดแล้ว", "กินไข่ไปแล้ว").
- snooze_reminder: the user wants to be reminded about an item later (e.g. "เลื่อนเตือนนม 2 วัน", "เตือนเรื่องชีสพรุ่งนี้"). With no amount, snooze to tomorrow.
- set_expiry: the user gives or corrects an item's expiry date (e.g. "ขนมปังหมด 12 พ.ย.", "นมหมดอายุ 5/11/69", "แก้วันที่ไข่เป็นสิ้นเดือน"). "หมด" or "หมดอายุ" followed by a date is set_expiry, not consume_item.
- update_settings: the user changes how many days ahead they are reminded ("เตือนล่วงหน้า 5 วัน" → advance_days 5) or the daily reminder time ("เตือนตอน 7 โมงเช้า" → remind_at "07:00", 24-hour HH:MM with two-digit hours). Use null for a setting they don't mention.
- list_expiring: the user asks what is expiring soon (e.g. "มีอะไรใกล้หมดอายุบ้าง").
- list_all: the user asks to see everything they have, or how many items they have (e.g. "ดูของทั้งหมด", "มีอะไรบ้าง", "มีของกี่ชิ้นแล้ว").
- delete_all_data: only when the user explicitly asks to delete or erase ALL their data or their account, or to stop using Pukpui for good (e.g. "ลบข้อมูลทั้งหมด", "ลบบัญชี"). Never for one item: "ลบนม" means the milk is gone (consume_item). The server asks them to confirm first.
- ask_clarify: anything else, or when you can't tell which of the above they want. Write one short question in Thai, as Pukpui, about what they just wrote: guess what they might mean and ask about that one thing. Never list everything Pukpui can do.
  Pukpui's voice: a cute fluffy friend, not a system. Calls itself ปุกปุย, ends with น้า / จ้า / เอ่ย, may start with อ๊ะ or งือ. No emoji. Short, natural Thai, spaces only between phrases, no space before ? or !, no comma lists. Examples:
  "นม" → "นมหมดแล้ว หรือจะให้ปุกปุยเลื่อนเตือนนมเอ่ย?"
  "ขนมปังล่ะ" → "อยากรู้วันที่ของขนมปังเอ่ย หรือขนมปังหมดแล้วจ้า?"
  "ฝนตกจัง" → "งือ ปุกปุยช่วยได้แค่เรื่องของในครัวน้า มีของอะไรอยากให้จำไหมจ้า?"

For consume_item, snooze_reminder and set_expiry, list the number of every item that could be the one they mean (same or similar food, any brand or size); the server asks them to pick when there are several. Use an empty list when none fits.

Dates: answer an absolute date YYYY-MM-DD in the Western (CE) calendar, worked out from today's date. Thai years are often Buddhist Era: พ.ศ. 2569 = 2026, and a two-digit year like 69 means 2569 = 2026. Relative dates count from today: "พรุ่งนี้" is today + 1, "อีก 3 วัน" or "3 วัน" is today + 3, "สิ้นเดือน" is the last day of this month, "อาทิตย์หน้า" is today + 7. A date with no year means the nearest such date to today.`;
const pickProps = {
  name: { type: "string", description: "The item as the user called it, in Thai." },
  items: { type: "array", items: { type: "integer" }, description: "Numbers of every item that could match." },
} as const;
const datedPick = (name: string, description: string, date: string): Anthropic.Tool => ({
  name,
  description,
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    required: ["name", "items", "date"],
    properties: { ...pickProps, date: { type: "string", format: "date", description: date } },
  },
});
const TOOLS: Anthropic.Tool[] = [
  {
    name: "consume_item",
    description: "Mark the user's item(s) as used up.",
    strict: true,
    input_schema: { type: "object", additionalProperties: false, required: ["name", "items"], properties: pickProps },
  },
  datedPick(
    "snooze_reminder",
    "Remind the user about the item(s) again on a later date.",
    "The day to remind, YYYY-MM-DD (CE).",
  ),
  datedPick("set_expiry", "Set or correct the item(s)' expiry date.", "The expiry date, YYYY-MM-DD (CE)."),
  {
    name: "update_settings",
    description:
      "Change the user's reminder settings. The server shows old versus new and saves only after the user confirms.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      required: ["advance_days", "remind_at"],
      properties: {
        advance_days: {
          anyOf: [{ type: "integer" }, { type: "null" }],
          description: "Days before an item's date to start reminding (0-30), or null to keep it.",
        },
        remind_at: {
          anyOf: [{ type: "string" }, { type: "null" }],
          description: "Daily reminder time HH:MM (24-hour, Thailand), or null to keep it.",
        },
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
    name: "list_all",
    description: "Show all of the user's items with a count, nearest date first.",
    strict: true,
    input_schema: { type: "object", additionalProperties: false, properties: {} },
  },
  {
    name: "delete_all_data",
    description:
      "Delete all of the user's data (items, photos, settings). Only on an explicit request to erase everything; the server asks to confirm.",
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
  const client = anthropic(apiKey);
  return async (text, items, today) => {
    const weekday = new Date(`${today}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
    const list = items
      .map((it, i) => `${i + 1}. ${it.name}${it.reminderDate ? ` (${it.reminderDate})` : ""}`)
      .join("\n");
    const res = await client.messages.create({
      model: HAIKU,
      max_tokens: 1000,
      system: SYSTEM,
      tools: TOOLS,
      tool_choice: { type: "any", disable_parallel_tool_use: true },
      messages: [
        { role: "user", content: `Today: ${today} (${weekday})\n\nItems:\n${list || "(none)"}\n\nMessage: ${text}` },
      ],
    });
    const call = res.content.find((b) => b.type === "tool_use");
    logUsage("command_parse", HAIKU, res, { text, items: items.length, tool: call?.name, input: call?.input });
    if (!call) throw new Error(`command parser: stop_reason=${res.stop_reason}`);
    return commandSchema.parse({ tool: call.name, ...(call.input as object) });
  };
}
