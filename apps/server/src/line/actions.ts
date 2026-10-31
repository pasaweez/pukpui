import type { messagingApi, webhook } from "@line/bot-sdk";
import { z } from "zod";
import type { Deps } from "../app";
import { byLineUser } from "../auth";
import { copy } from "../copy";
import { addDays, bangkok, isoDay, thaiDate } from "../dates";
import { deletePrefix } from "../storage";

type Action = "save" | "delete_all" | "used" | "undo" | "snooze" | "expiry" | "settings" | "remove" | "date";

/** Postback data as `cardAction` parses it: `a=<action>&k=v…`, undefined params left out. Old cards in chats still send this exact form. */
export const postbackData = (action: Action, params: Record<string, string | number | undefined>) =>
  [`a=${action}`, ...Object.entries(params).flatMap(([k, v]) => (v === undefined ? [] : [`${k}=${v}`]))].join("&");

/** Profile settings a typed command may change; the same check guards the confirm postback's params. */
export const settingsSchema = z.object({
  advanceDays: z.int().min(0).max(30).optional(),
  remindAt: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .optional(),
});
export type Settings = z.infer<typeof settingsSchema>;

/** "เตือนล่วงหน้า: 3 วัน → 5 วัน" per changed setting (just the new value without `old`). */
export const settingRows = (next: Settings, old?: Required<Settings>) =>
  (["advanceDays", "remindAt"] as const).flatMap((k) => {
    const v = next[k];
    if (v === undefined) return [];
    const fmt = (x: number | string) => (copy.settingValue[k] as (x: number | string) => string)(x);
    return [`${copy.setting[k]}: ${old ? `${fmt(old[k])} → ` : ""}${fmt(v)}`];
  });

/** A YYYY-MM-DD postback date (Buddhist Era years folded to CE) as a UTC-midnight Date, or null. */
const dateParam = (d: string | null) => {
  if (!d || !z.iso.date().safeParse(d).success) return null;
  const y = Number(d.slice(0, 4));
  return new Date(`${y >= 2400 ? y - 543 : y}${d.slice(4)}T00:00:00Z`);
};

/**
 * Confirmation card postbacks. Each write is one conditional update on a draft (or an unsaved batch) owned by
 * this LINE user, so a repeated or stale tap matches nothing and gets the no-op reply. Reminder card actions (used,
 * undo, snooze) and typed-command picks (snooze or set a date with `d`, settings confirm) work the same way.
 */
// A date the User set replaces the read one: no source label (not "printed" or "estimated") and no reading Flags.
const userDate = { reminderSource: "user", flags: [], dateEdited: true };

export async function cardAction(
  deps: Deps,
  lineUserId: string,
  postback: webhook.PostbackContent,
): Promise<string | messagingApi.TextMessage> {
  console.log(JSON.stringify({ event: "postback", lineUserId, ...postback }));
  const params = new URLSearchParams(postback.data);
  const mine = byLineUser(lineUserId);
  const draftWhere = { id: params.get("i") ?? "", status: "draft", ...mine };

  if (params.get("a") === "save") {
    const batchId = params.get("b") ?? "";
    const batch = await deps.db.photoBatch.updateMany({
      where: { id: batchId, status: "read", ...mine },
      data: { status: "saved" },
    });
    if (!batch.count) return copy.noop;
    const { count } = await deps.db.item.updateMany({
      where: { batchId, status: "draft" },
      data: { status: "active" },
    });
    // Barcode memory: the first saved name and front thumbnail win; a repeat purchase already used them.
    const remember = await deps.db.item.findMany({
      where: { batchId, status: "active", barcode: { not: null }, thumbKey: { not: null } },
      select: { userId: true, barcode: true, name: true, thumbKey: true },
    });
    await deps.db.barcode.createMany({
      data: remember.map((it) => ({ userId: it.userId, code: it.barcode!, name: it.name, thumbKey: it.thumbKey! })),
      skipDuplicates: true,
    });
    return count ? copy.saved(count) : copy.nothingToSave;
  }

  if (params.get("a") === "delete_all") {
    // Only the User the card was made for, still linked to this LINE user; a stale or foreign tap finds nobody.
    const user = await deps.db.user.findFirst({
      where: { id: params.get("u") ?? "", ...byLineUser(lineUserId).user },
      select: { id: true },
    });
    if (!user) return copy.noop;
    // Photos first: if storage fails the rows remain and the tap can be retried. The FK cascades from `user` take every row.
    // ponytail: a Photo Batch mid-read when this lands fails its insert (FK); originals it already wrote wait for the 30-day rule.
    await deletePrefix(deps.storage, `originals/${user.id}/`);
    await deletePrefix(deps.storage, `thumbs/${user.id}/`);
    await deps.db.user.delete({ where: { id: user.id } });
    return copy.deletedAll;
  }

  const id = params.get("i") ?? "";
  // used / undo take one id or several (comma-separated: a typed command's "all of them" choice).
  const ids = { in: id.split(",") };
  const names = async (status: string) =>
    (
      await deps.db.item.findMany({
        where: { id: ids, status, ...mine },
        orderBy: { reminderDate: "asc" },
        select: { name: true },
      })
    ).map((it) => it.name);
  if (params.get("a") === "used") {
    const used = await names("active");
    const { count } = await deps.db.item.updateMany({
      where: { id: ids, status: "active", ...mine },
      data: { status: "consumed" },
    });
    if (!count || !used.length) return copy.noop;
    return {
      type: "text",
      text: copy.consumed(used.join(", ")),
      quickReply: {
        items: [
          { type: "action", action: { type: "postback", label: copy.undo, data: postbackData("undo", { i: id }) } },
        ],
      },
    };
  }
  if (params.get("a") === "undo") {
    const back = await names("consumed");
    const { count } = await deps.db.item.updateMany({
      where: { id: ids, status: "consumed", ...mine },
      data: { status: "active" },
    });
    return count && back.length ? copy.undone(back.join(", ")) : copy.noop;
  }
  if (params.get("a") === "snooze" || params.get("a") === "expiry") {
    // Card tap: snooze to tomorrow. Typed command: the given date (snooze, or a new Reminder Date that ends a snooze).
    const date = params.has("d")
      ? dateParam(params.get("d"))
      : params.get("a") === "snooze"
        ? addDays(bangkok(deps.now()).today, 1)
        : null;
    if (!date) return copy.noop;
    const field = params.get("a") === "snooze" ? "snoozeUntil" : "reminderDate";
    const where = {
      id: ids,
      status: "active",
      ...mine,
      OR: [{ [field]: null }, { [field]: { not: date } }],
    };
    const changed = (
      await deps.db.item.findMany({ where, orderBy: { reminderDate: "asc" }, select: { name: true } })
    ).map((it) => it.name);
    const { count } = await deps.db.item.updateMany({
      where,
      data: field === "snoozeUntil" ? { snoozeUntil: date } : { reminderDate: date, snoozeUntil: null, ...userDate },
    });
    if (!count || !changed.length) return copy.noop;
    const day = thaiDate(isoDay(date));
    if (field === "reminderDate") return copy.expirySet(changed.join(", "), day);
    return params.has("d") ? copy.snoozedUntil(changed.join(", "), day) : copy.snoozed(changed.join(", "));
  }
  if (params.get("a") === "settings") {
    const parsed = settingsSchema.safeParse({
      advanceDays: params.has("n") ? Number(params.get("n")) : undefined,
      remindAt: params.get("t") ?? undefined,
    });
    if (!parsed.success || !settingRows(parsed.data).length) return copy.noop;
    const { count } = await deps.db.profile.updateMany({ where: { ...mine, NOT: parsed.data }, data: parsed.data });
    return count ? copy.settingsSaved(settingRows(parsed.data)) : copy.noop;
  }

  const item = await deps.db.item.findFirst({ where: draftWhere, select: { name: true } });
  const date = postback.params?.date;
  if (params.get("a") === "remove") {
    const { count } = await deps.db.item.updateMany({ where: draftWhere, data: { status: "removed" } });
    return count && item ? copy.removed(item.name) : copy.noop;
  }
  if (params.get("a") === "date" && date) {
    const { count } = await deps.db.item.updateMany({
      where: draftWhere,
      data: { reminderDate: new Date(`${date}T00:00:00Z`), ...userDate },
    });
    return count && item ? copy.dateChanged(item.name, thaiDate(date)) : copy.noop;
  }
  return copy.noop;
}
