import type { messagingApi } from "@line/bot-sdk";
import type { Deps } from "../app";
import { copy } from "../copy";
import { BUBBLES_PER_CAROUSEL, thaiDate } from "../line/card";

const DAY = 86_400_000;

/** Asia/Bangkok (UTC+7, no DST): today's date as a UTC-midnight Date, plus HH:MM. */
export const bangkok = (now: Date) => {
  const iso = new Date(now.getTime() + 7 * 3_600_000).toISOString();
  return { today: new Date(`${iso.slice(0, 10)}T00:00:00Z`), hhmm: iso.slice(11, 16) };
};

type Due = { id: string; name: string; reminderDate: Date | null; reminderSource: string | null };

function bubble(it: Due, today: Date): messagingApi.FlexBubble {
  const iso = it.reminderDate?.toISOString().slice(0, 10);
  const source = copy.source[it.reminderSource as keyof typeof copy.source];
  return {
    type: "bubble",
    size: "kilo",
    body: {
      type: "box",
      layout: "vertical",
      spacing: "sm",
      contents: [
        { type: "text", text: it.name || "?", weight: "bold", size: "md", wrap: true },
        { type: "text", text: iso ? `${source ?? ""} ${thaiDate(iso)}`.trim() : copy.noDate, size: "sm", wrap: true },
        ...(it.reminderDate
          ? [
              {
                type: "text" as const,
                text: copy.daysLeft(Math.round((it.reminderDate.getTime() - today.getTime()) / DAY)),
                size: "xs" as const,
                color: "#A14A06",
                wrap: true,
              },
            ]
          : []),
      ],
    },
    footer: {
      type: "box",
      layout: "horizontal",
      spacing: "sm",
      contents: [
        {
          type: "button",
          style: "primary",
          height: "sm",
          action: { type: "postback", label: copy.usedUp, data: `a=used&i=${it.id}` },
        },
        {
          type: "button",
          style: "secondary",
          height: "sm",
          action: { type: "postback", label: copy.snoozeTomorrow, data: `a=snooze&i=${it.id}` },
        },
      ],
    },
  };
}

/**
 * One reminder tick (every minute, in process). Users whose reminder time has passed today (Bangkok), not blocked,
 * with no reminder row today get one decision: the row is written first (unique per User per date, so a second tick
 * or a restart can never push again), then one push if anything is due. A day with nothing due still gets a row
 * (empty item_ids, no push), so an Item saved later that day waits for tomorrow instead of a mid-day push.
 */
export async function remindTick(deps: Pick<Deps, "db" | "line" | "now">) {
  const { today, hhmm } = bangkok(deps.now());
  const profiles = await deps.db.profile.findMany({
    where: { blockedAt: null, remindAt: { lte: hhmm }, user: { reminders: { none: { date: today } } } },
    select: { userId: true, advanceDays: true, user: { select: { accounts: { where: { providerId: "line" } } } } },
  });
  for (const p of profiles) {
    try {
      const to = p.user.accounts[0]?.accountId;
      if (!to) continue;
      // Snoozed Items wait for their snooze date (then stay due); others are due within the advance window, or past it.
      const due = await deps.db.item.findMany({
        where: {
          userId: p.userId,
          status: "active",
          OR: [
            { snoozeUntil: null, reminderDate: { lte: new Date(today.getTime() + p.advanceDays * DAY) } },
            { snoozeUntil: { lte: today } },
          ],
        },
        orderBy: [{ reminderDate: { sort: "asc", nulls: "last" } }, { name: "asc" }],
        // ponytail: one push holds 5 messages, so at most 5 carousels of 12; the rest come tomorrow.
        take: 5 * BUBBLES_PER_CAROUSEL,
        select: { id: true, name: true, reminderDate: true, reminderSource: true },
      });
      const row = await deps.db.reminder
        .create({ data: { userId: p.userId, date: today, itemIds: due.map((it) => it.id) } })
        .catch((e: { code?: string }) => {
          if (e.code === "P2002") return null; // already decided today (another tick won the race)
          throw e;
        });
      if (!row || !due.length) continue;
      const messages: messagingApi.Message[] = [];
      for (let i = 0; i < due.length; i += BUBBLES_PER_CAROUSEL) {
        messages.push({
          type: "flex",
          altText: copy.reminderAlt(due.length),
          contents: {
            type: "carousel",
            contents: due.slice(i, i + BUBBLES_PER_CAROUSEL).map((it) => bubble(it, today)),
          },
        });
      }
      // A failed push is not retried: the row already exists, and a double push is worse than a missed one.
      const sent = await deps.line.pushMessage({ to, messages });
      await deps.db.reminder.update({ where: { id: row.id }, data: { lineMessageId: sent.sentMessages[0]?.id } });
    } catch (e) {
      console.error(JSON.stringify({ event: "reminder_failed", userId: p.userId, error: String(e) }));
    }
  }
}
