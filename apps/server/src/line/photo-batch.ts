import { HTTPFetchError, type messagingApi, type webhook } from "@line/bot-sdk";
import sharp from "sharp";
import type { Deps } from "../app";
import { copy } from "../copy";
import { interpret } from "../label-reader/interpret";
import { confirmationMessages } from "./card";
import { lineUser } from "./users";

// The batch closes 3 s after the last photo, or after the last image set completes: the LINE extension
// sends a large upload as several image sets of ≤10, and they belong to one Photo Batch.
export const QUIET_MS = 3_000;
// ponytail: an image set that never completes (a photo failed to upload) still closes, just later.
export const INCOMPLETE_SET_MS = 30_000;
const MESSAGES_PER_REQUEST = 5; // LINE reply/push limit

type Photo = { messageId: string; replyToken: string; setId?: string; index?: number };

/** Collects image events per LINE user into Photo Batches. In-process: one server instance. */
export function photoIntake(deps: Deps) {
  const pending = new Map<string, { photos: Photo[]; cancel: () => void }>();

  return (lineUserId: string, replyToken: string, message: webhook.ImageMessageContent) => {
    const batch = pending.get(lineUserId) ?? { photos: [], cancel: () => {} };
    batch.cancel();
    const set = message.imageSet;
    batch.photos.push({ messageId: message.id, replyToken, setId: set?.id, index: set?.index });
    const complete = set?.total && batch.photos.filter((p) => p.setId === set.id).length >= set.total;
    const ms = set && !complete ? INCOMPLETE_SET_MS : QUIET_MS;
    batch.cancel = deps.schedule(async () => {
      pending.delete(lineUserId);
      await readBatch(deps, lineUserId, batch.photos);
    }, ms);
    pending.set(lineUserId, batch);
  };
}

async function readBatch(deps: Deps, lineUserId: string, arrived: Photo[]) {
  // Webhook events can arrive out of order; the image-set index is the order the User picked within a set.
  // ponytail: sets are kept in the order their first photo arrived (no set-to-set order is given).
  const sets = [...new Set(arrived.map((p) => p.setId))];
  const photos = arrived.toSorted(
    (a, b) => sets.indexOf(a.setId) - sets.indexOf(b.setId) || (a.index ?? 0) - (b.index ?? 0),
  );
  const replyToken = arrived.at(-1)!.replyToken;
  try {
    // Cosmetic: a failed loading animation must not cost the card.
    await deps.line
      .showLoadingAnimation({ chatId: lineUserId, loadingSeconds: 60 })
      .catch((e) => console.warn("loading animation failed", e));
    const userId = await lineUser(deps, lineUserId);
    const bytes = await Promise.all(
      photos.map(
        async (p) => new Uint8Array(Buffer.concat(await (await deps.line.getMessageContent(p.messageId)).toArray())),
      ),
    );
    // Spec check "does LINE always deliver JPEG?": log what actually arrives.
    const formats = await Promise.all(
      bytes.map((b) =>
        sharp(b)
          .metadata()
          .then(
            (m) => m.format,
            () => "unknown",
          ),
      ),
    );
    console.log(JSON.stringify({ event: "photo_batch", lineUserId, photos: photos.length, formats }));

    const batchId = crypto.randomUUID();
    const photoKeys = formats.map((f, i) => `originals/${userId}/${batchId}/${i + 1}.${f === "jpeg" ? "jpg" : f}`);
    await Promise.all(photoKeys.map((key, i) => deps.storage.write(key, bytes[i]!, { type: `image/${formats[i]}` })));
    await deps.db.photoBatch.create({ data: { id: batchId, userId, photoKeys } });

    const items = interpret(await deps.labelReader(bytes), bangkokDate(deps.now())).map((it) => ({
      ...it,
      id: crypto.randomUUID(),
    }));
    await deps.db.item.createMany({
      data: items.map((it) => ({
        id: it.id,
        userId,
        batchId,
        name: it.name,
        barcode: it.barcode,
        images: it.images,
        mfg: it.mfg,
        exp: it.exp,
        bbf: it.bbf,
        shelfLife: it.shelf_life ?? undefined,
        unlabeledDates: it.unlabeled_dates,
        reminderDate: it.reminder_date ? new Date(`${it.reminder_date}T00:00:00Z`) : null,
        reminderSource: it.reminder_source,
        rawText: it.raw_text,
        confidence: it.confidence,
        flags: it.flags,
        notes: it.notes,
      })),
    });
    await send(deps, lineUserId, replyToken, confirmationMessages(batchId, items));
  } catch (e) {
    console.error("photo batch failed", e);
    await send(deps, lineUserId, replyToken, [{ type: "text", text: copy.readFailed }]).catch((e2) =>
      console.error("photo batch: sorry reply failed", e2),
    );
  }
}

export const bangkokDate = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Asia/Bangkok" });

/** Reply with the first 5 messages; push the rest. An expired reply token falls back to push (logged). */
async function send(deps: Deps, lineUserId: string, replyToken: string, messages: messagingApi.Message[]) {
  const chunks: messagingApi.Message[][] = [];
  for (let i = 0; i < messages.length; i += MESSAGES_PER_REQUEST)
    chunks.push(messages.slice(i, i + MESSAGES_PER_REQUEST));
  const [first, ...rest] = chunks;
  try {
    await deps.line.replyMessage({ replyToken, messages: first! });
  } catch (e) {
    if (!(e instanceof HTTPFetchError && e.status === 400 && e.body.includes("reply token"))) throw e;
    console.warn(JSON.stringify({ event: "reply_token_expired", lineUserId, fallback: "push" }));
    rest.unshift(first!);
  }
  for (const m of rest) await deps.line.pushMessage({ to: lineUserId, messages: m });
}
