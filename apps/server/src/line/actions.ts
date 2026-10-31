import type { messagingApi, webhook } from "@line/bot-sdk";
import type { Deps } from "../app";
import { byLineUser } from "../auth";
import { copy } from "../copy";
import { bangkok } from "../reminders/tick";
import { thaiDate } from "./card";

/**
 * Confirmation card postbacks. Each write is one conditional update on a draft (or an unsaved batch) owned by
 * this LINE user, so a repeated or stale tap matches nothing and gets the no-op reply. Reminder card actions (used,
 * undo, snooze) work the same way on active or consumed Items.
 */
export async function cardAction(
  deps: Deps,
  lineUserId: string,
  postback: webhook.PostbackContent,
): Promise<string | messagingApi.TextMessage> {
  console.log(JSON.stringify({ event: "postback", lineUserId, ...postback }));
  const p = new URLSearchParams(postback.data);
  const mine = byLineUser(lineUserId);
  const draft = { id: p.get("i") ?? "", status: "draft", ...mine };

  if (p.get("a") === "save") {
    const batchId = p.get("b") ?? "";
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

  const id = p.get("i") ?? "";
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
  if (p.get("a") === "used") {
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
        items: [{ type: "action", action: { type: "postback", label: copy.undo, data: `a=undo&i=${id}` } }],
      },
    };
  }
  if (p.get("a") === "undo") {
    const back = await names("consumed");
    const { count } = await deps.db.item.updateMany({
      where: { id: ids, status: "consumed", ...mine },
      data: { status: "active" },
    });
    return count && back.length ? copy.undone(back.join(", ")) : copy.noop;
  }
  if (p.get("a") === "snooze") {
    const it = await deps.db.item.findFirst({ where: { id, status: "active", ...mine }, select: { name: true } });
    const tomorrow = new Date(bangkok(deps.now()).today.getTime() + 86_400_000);
    const { count } = await deps.db.item.updateMany({
      where: { id, status: "active", ...mine, OR: [{ snoozeUntil: null }, { snoozeUntil: { not: tomorrow } }] },
      data: { snoozeUntil: tomorrow },
    });
    return count && it ? copy.snoozed(it.name) : copy.noop;
  }

  const item = await deps.db.item.findFirst({ where: draft, select: { name: true } });
  const date = postback.params?.date;
  if (p.get("a") === "remove") {
    const { count } = await deps.db.item.updateMany({ where: draft, data: { status: "removed" } });
    return count && item ? copy.removed(item.name) : copy.noop;
  }
  if (p.get("a") === "date" && date) {
    const { count } = await deps.db.item.updateMany({
      where: draft,
      data: { reminderDate: new Date(`${date}T00:00:00Z`), dateEdited: true },
    });
    return count && item ? copy.dateChanged(item.name, thaiDate(date)) : copy.noop;
  }
  return copy.noop;
}
