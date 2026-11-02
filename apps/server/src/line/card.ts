import type { messagingApi } from "@line/bot-sdk";
import { copy } from "../copy";
import { thaiDate } from "../dates";
import type { Item } from "../label-reader/interpret";
import { postbackData } from "./actions";

// LINE limits (Messaging API reference, checked 2026-10-31): a carousel holds at most 12 bubbles (50 KB JSON).
export const BUBBLES_PER_CAROUSEL = 12;

/** Bubbles split into carousels of ≤12, all with the same alt text. */
export const carousels = (altText: string, bubbles: messagingApi.FlexBubble[]): messagingApi.FlexMessage[] =>
  Array.from({ length: Math.ceil(bubbles.length / BUBBLES_PER_CAROUSEL) }, (_, i) => ({
    type: "flex",
    altText,
    contents: { type: "carousel", contents: bubbles.slice(i * BUBBLES_PER_CAROUSEL, (i + 1) * BUBBLES_PER_CAROUSEL) },
  }));

const WARN = "#A14A06";
const MUTED = "#8A96A3";
const OK = "#1E7B45"; // dark green, not LINE's #06C755: small text on white needs the contrast

const small = (text: string, color: string): messagingApi.FlexText => ({
  type: "text",
  text,
  size: "xs",
  color,
  wrap: true,
});

/** Flex hero for an Item's thumbnail URL (HTTPS, JPEG, ≤1024 px: LINE Flex image limits, checked 2026-10-31). */
export const hero = (url: string): messagingApi.FlexImage => ({
  type: "image",
  url,
  size: "full",
  aspectRatio: "4:3",
  aspectMode: "cover",
});

/** Hero with the front photo and, under it, a 3:1 strip of the printed date;
 * tapping the strip opens it (Flex box uri action: Messaging API reference, checked 2026-10-31). */
const dateHero = (front: string, date: string): messagingApi.FlexBox => ({
  type: "box",
  layout: "vertical",
  paddingAll: "0px",
  contents: [
    hero(front),
    {
      type: "box",
      layout: "vertical",
      action: { type: "uri", uri: date },
      contents: [{ ...hero(date), aspectRatio: "3:1" }],
    },
  ],
});

type CardItem = Item & { id: string; photo: string | null; datePhoto: string | null };

function bubble(it: CardItem, i: number, n: number): messagingApi.FlexBubble {
  const date =
    it.reminder_date && it.reminder_source
      ? `${copy.source[it.reminder_source]} ${thaiDate(it.reminder_date)}`
      : copy.noDate;
  return {
    type: "bubble",
    size: "kilo",
    ...(it.photo ? { hero: it.datePhoto ? dateHero(it.photo, it.datePhoto) : hero(it.photo) } : {}),
    body: {
      type: "box",
      layout: "vertical",
      spacing: "sm",
      contents: [
        { type: "text", text: copy.cardSaved, size: "xs", weight: "bold", color: OK },
        ...(n > 1 ? [small(copy.cardIndex(i + 1, n), MUTED)] : []),
        { type: "text", text: it.name || "?", weight: "bold", size: "md", wrap: true },
        { type: "text", text: date, size: "sm", wrap: true },
        ...it.notes.map((k) => small(copy.note[k], MUTED)),
        ...it.flags.map((k) => small(copy.flag[k], WARN)),
      ],
    },
    footer: {
      type: "box",
      layout: "horizontal",
      spacing: "sm",
      contents: [
        {
          type: "button",
          style: "secondary",
          height: "sm",
          action: {
            type: "datetimepicker",
            label: copy.changeDate,
            data: postbackData("date", { i: it.id }),
            mode: "date",
            ...(it.reminder_date ? { initial: it.reminder_date } : {}),
          },
        },
        {
          type: "button",
          style: "secondary",
          height: "sm",
          action: {
            type: "postback",
            label: copy.remove,
            data: postbackData("remove", { i: it.id }),
            displayText: copy.saidRemove(it.name || "?"),
          },
        },
      ],
    },
  };
}

/** The saved card for one Photo Batch: carousels of ≤12 bubbles, then a close-up request if needed. */
export function savedCard(items: CardItem[]): messagingApi.Message[] {
  if (!items.length) return [{ type: "text", text: copy.noItems }];
  const messages: messagingApi.Message[] = carousels(
    copy.cardAlt(items.length),
    items.map((it, i) => bubble(it, i, items.length)),
  );
  const unclear = items.filter((it) => it.flags.some((f) => f === "low_confidence" || f === "no_reminder_date"));
  if (unclear.length) messages.push({ type: "text", text: copy.closeUp(unclear.map((it) => it.name)) });
  return messages;
}
