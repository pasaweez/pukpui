import type { messagingApi } from "@line/bot-sdk";
import { copy } from "../copy";
import type { Item } from "../label-reader/interpret";

// LINE limits (Messaging API reference, checked 2026-10-31): a carousel holds at most 12 bubbles (50 KB JSON).
export const BUBBLES_PER_CAROUSEL = 12;

const WARN = "#A14A06";
const MUTED = "#8A96A3";

export const thaiDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });

const small = (text: string, color: string): messagingApi.FlexText => ({
  type: "text",
  text,
  size: "xs",
  color,
  wrap: true,
});

type Draft = Item & { id: string };

function bubble(it: Draft, i: number, n: number): messagingApi.FlexBubble {
  const date =
    it.reminder_date && it.reminder_source
      ? `${copy.source[it.reminder_source]} ${thaiDate(it.reminder_date)}`
      : copy.noDate;
  return {
    type: "bubble",
    size: "kilo",
    body: {
      type: "box",
      layout: "vertical",
      spacing: "sm",
      contents: [
        small(copy.cardIndex(i + 1, n), MUTED),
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
            data: `a=date&i=${it.id}`,
            mode: "date",
            ...(it.reminder_date ? { initial: it.reminder_date } : {}),
          },
        },
        {
          type: "button",
          style: "secondary",
          height: "sm",
          action: { type: "postback", label: copy.remove, data: `a=remove&i=${it.id}` },
        },
      ],
    },
  };
}

/** The confirmation card for one Photo Batch: carousels of ≤12 bubbles, Save all, then a close-up request if needed. */
export function confirmationMessages(batchId: string, items: Draft[]): messagingApi.Message[] {
  if (!items.length) return [{ type: "text", text: copy.noItems }];
  const bubbles = items.map((it, i) => bubble(it, i, items.length));
  const messages: messagingApi.Message[] = [];
  for (let i = 0; i < bubbles.length; i += BUBBLES_PER_CAROUSEL) {
    messages.push({
      type: "flex",
      altText: copy.cardAlt(items.length),
      contents: { type: "carousel", contents: bubbles.slice(i, i + BUBBLES_PER_CAROUSEL) },
    });
  }
  messages.push({
    type: "flex",
    altText: copy.saveAll,
    contents: {
      type: "bubble",
      size: "kilo",
      body: {
        type: "box",
        layout: "vertical",
        contents: [
          {
            type: "button",
            style: "primary",
            action: { type: "postback", label: copy.saveAll, data: `a=save&b=${batchId}` },
          },
        ],
      },
    },
  });
  const unclear = items.filter((it) => it.flags.some((f) => f === "low_confidence" || f === "no_reminder_date"));
  if (unclear.length) messages.push({ type: "text", text: copy.closeUp(unclear.map((it) => it.name)) });
  return messages;
}
