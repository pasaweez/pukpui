import { HTTPFetchError, type messagingApi, type webhook } from "@line/bot-sdk";
import sharp from "sharp";
import type { Deps } from "../app";
import { copy } from "../copy";
import { addDays, bangkok, isoDay } from "../dates";
import { readBarcodes } from "../label-reader/barcode";
import { interpret, REVIEW_FLAGS } from "../label-reader/interpret";
import { LONG_EDGE, PROMPT_VERSION } from "../label-reader/read";
import { fridgeDays } from "../label-reader/shelf-life";
import { photoUrl } from "../photos";
import { deletePrefix } from "../storage";
import { savedCard } from "./card";
import { lineUser } from "./users";

// The batch closes 3 s after the last photo, or after the last image set completes: the LINE extension
// sends a large upload as several image sets of ≤10, and they belong to one Photo Batch.
export const QUIET_MS = 3_000;
// ponytail: an image set that never completes (a photo failed to upload) still closes, just later.
export const INCOMPLETE_SET_MS = 30_000;
const MESSAGES_PER_REQUEST = 5; // LINE reply/push limit
// A photo sent within 5 min of the User's latest card joins that card's Photo Batch while no one has fixed an Item on it
// (in-app camera: one photo per send).
export const MERGE_MS = 5 * 60_000;

const STRIP = 3; // the card's date strip is 3:1

/** The date strip cut from the date photo around the reader's date_box (padded, grown to 3:1, kept inside the photo),
 * as JPEG ≤1024 px; null if there is no usable box. */
export async function dateStrip(photo: Uint8Array, box: number[] | null | undefined): Promise<Buffer | null> {
  if (box?.length !== 4) return null;
  const { data, info } = await sharp(photo).rotate().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const s = Math.max(W, H) / Math.min(LONG_EDGE, Math.max(W, H)); // the reader saw toJpeg's ≤1024 px copy
  const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max);
  const [x0, y0, x1, y1] = [clamp(box[0]! * s, W), clamp(box[1]! * s, H), clamp(box[2]! * s, W), clamp(box[3]! * s, H)];
  if (!(x1 > x0 && y1 > y0)) return null;
  const pad = 0.25 * Math.max(x1 - x0, y1 - y0);
  let w = x1 - x0 + 2 * pad;
  let h = y1 - y0 + 2 * pad;
  if (w / h > STRIP) h = w / STRIP;
  else w = h * STRIP;
  // ponytail: a date printed vertically makes a tall box, so the strip shrinks to the photo's width and shows it small.
  const fit = Math.min(1, W / w, H / h);
  w = Math.max(1, Math.round(w * fit));
  h = Math.max(1, Math.round(h * fit));
  const left = Math.round(clamp((x0 + x1) / 2 - w / 2, W - w));
  const top = Math.round(clamp((y0 + y1) / 2 - h / 2, H - h));
  return sharp(data, { raw: info })
    .extract({ left, top, width: w, height: h })
    .resize(LONG_EDGE, LONG_EDGE, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toBuffer();
}

type Photo = { messageId: string; replyToken: string; setId?: string; index?: number };

/** Collects image events per LINE user into Photo Batches. In-process: one server instance. */
export function photoIntake(deps: Deps) {
  const pending = new Map<string, { photos: Photo[]; cancel: () => void }>();

  return (lineUserId: string, replyToken: string, message: webhook.ImageMessageContent) => {
    const open = pending.get(lineUserId);
    // Show the loading animation on the first photo, not only once the batch closes 3–30 s later.
    if (!open) deps.line.showLoadingAnimation({ chatId: lineUserId, loadingSeconds: 60 }).catch(() => {});
    const batch = open ?? { photos: [], cancel: () => {} };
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
    const all = await Promise.all(
      photos.map(
        async (p) => new Uint8Array(Buffer.concat(await (await deps.line.getMessageContent(p.messageId)).toArray())),
      ),
    );
    // Exact duplicates (same SHA-256) are dropped before anything is stored or read: repeats within this batch
    // (merged photos included), and photos of an Item still on the User's list (active). Photos of an Item that was
    // removed or used up may be sent again.
    const allHashes = all.map((b) => new Bun.CryptoHasher("sha256").update(b).digest("hex"));
    const saved = await deps.db.photoBatch.findMany({
      where: { userId, status: "saved", photoHashes: { hasSome: allHashes } },
      select: { photoHashes: true, items: { where: { status: "active" }, select: { images: true } } },
    });
    const active = new Set(saved.flatMap((b) => b.items.flatMap((it) => it.images.map((n) => b.photoHashes[n - 1]!))));
    if (allHashes.every((h) => active.has(h)))
      return await send(deps, lineUserId, replyToken, [{ type: "text", text: copy.alreadySaved }]);
    // The latest card, recent and untouched (no Item removed, used up or re-dated): claim its batch (the delete cascades
    // to its Items, so the old card's taps match nothing and get the no-op reply), then read its stored originals again
    // with the new photos. A fix tapped in between wins: the claim deletes nothing and this becomes a new batch.
    // ponytail: a photo landing while the previous batch is still being read takes that batch over; the earlier read
    // then fails its insert and says sorry, and the new card carries both.
    const latest = await deps.db.photoBatch.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: { items: { select: { id: true } } },
    });
    const touched = { OR: [{ status: { not: "active" } }, { dateEdited: true }] };
    const merged =
      latest?.status === "saved" &&
      deps.now().getTime() - latest.createdAt.getTime() < MERGE_MS &&
      (await deps.db.photoBatch.deleteMany({ where: { id: latest.id, items: { none: touched } } })).count
        ? latest
        : null;
    // The replaced Items' barcode memory goes with them, or the merged Item would come back "remembered" from itself.
    // Its review photos go too: the new batch reads every photo again and copies its own.
    if (merged) {
      await deps.db.barcode.deleteMany({
        where: { userId, thumbKey: { in: merged.items.map((it) => `thumbs/${userId}/${it.id}.jpg`) } },
      });
      await deletePrefix(deps.storage, `review/${userId}/${merged.id}/`);
    }
    const old = merged
      ? await Promise.all(merged.photoKeys.map(async (k) => new Uint8Array(await deps.storage.file(k).arrayBuffer())))
      : [];
    const seen = new Set([...(merged?.photoHashes ?? []), ...active]);
    const keep = allHashes.map((h) => !seen.has(h) && !!seen.add(h));
    const bytes = all.filter((_, i) => keep[i]);
    const hashes = allHashes.filter((_, i) => keep[i]);
    console.log(
      JSON.stringify({
        event: "photo_batch_dedup",
        lineUserId,
        dropped: allHashes.filter((_, i) => !keep[i]).map((h) => h.slice(0, 12)),
        kept: hashes.map((h) => h.slice(0, 12)),
      }),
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
    console.log(JSON.stringify({ event: "photo_batch", lineUserId, photos: bytes.length, formats }));

    const batchId = crypto.randomUUID();
    const newKeys = formats.map(
      (f, i) => `originals/${userId}/${batchId}/${old.length + i + 1}.${f === "jpeg" ? "jpg" : f}`,
    );
    await Promise.all(newKeys.map((key, i) => deps.storage.write(key, bytes[i]!, { type: `image/${formats[i]}` })));
    // Merged: the old photos first (image ids 1…n keep pointing at them), stored once under the old batch's keys.
    await deps.db.photoBatch.create({
      data: {
        id: batchId,
        userId,
        status: "saved",
        photoKeys: [...(merged?.photoKeys ?? []), ...newKeys],
        photoHashes: [...(merged?.photoHashes ?? []), ...hashes],
        createdAt: deps.now(),
      },
    });
    bytes.unshift(...old);

    const hints = (await Promise.all(bytes.map((b, i) => readBarcodes(i + 1, b)))).flat();
    const { today } = bangkok(deps.now());
    const read = await Promise.all(
      interpret(
        await deps.labelReader(bytes, hints),
        isoDay(today),
        hints.map((h) => h.value),
      ).map(async (it) => {
        if (it.reminder_date) return it;
        // No printed date: estimate from the fresh-food keeping time, counted from today; always Flagged.
        const days = await fridgeDays(deps.db, deps.estimator, it.name);
        if (days === null) return it;
        const flags = [...it.flags.filter((f) => f !== "no_reminder_date"), "estimated" as const];
        return { ...it, reminder_date: isoDay(addDays(today, days)), reminder_source: "estimate" as const, flags };
      }),
    );
    const known = await deps.db.barcode.findMany({
      where: { userId, code: { in: read.flatMap((it) => it.barcode ?? []) } },
    });
    const thumb = async (key: string, photo: Uint8Array) => {
      const jpeg = await sharp(photo)
        .rotate()
        .resize(1024, 1024, { fit: "inside", withoutEnlargement: true }) // LINE Flex image max; 400 px looked blurry full-width
        .jpeg({ quality: 85 })
        .toBuffer();
      await deps.storage.write(key, jpeg, { type: "image/jpeg" });
      return key;
    };
    const items = await Promise.all(
      read.map(async (it) => {
        const id = crypto.randomUUID();
        // The reader picks the front photo; fallback: the first photo without a barcode.
        const frontId =
          it.front_image != null && it.images.includes(it.front_image)
            ? it.front_image
            : (it.images.find((n) => !hints.some((h) => h.image === n)) ?? it.images[0] ?? 0);
        // The printed date, cut from the date photo, becomes a strip under the card's hero (also for a remembered barcode: its date is new).
        const dateId = it.date_image != null && it.images.includes(it.date_image) ? it.date_image : 0;
        const datePhoto = bytes[dateId - 1];
        const strip = datePhoto ? await dateStrip(datePhoto, it.date_box) : null;
        const dateThumbKey = strip ? `thumbs/${userId}/${id}-date.jpg` : null;
        if (strip) await deps.storage.write(dateThumbKey!, strip, { type: "image/jpeg" });
        const memory = it.barcode && known.find((k) => k.code === it.barcode);
        if (memory)
          return {
            ...it,
            id,
            name: memory.name,
            thumbKey: memory.thumbKey,
            dateThumbKey,
            notes: [...it.notes, "remembered" as const],
          };
        // Keyed per Item, never overwritten: LINE caches a hero by URL, so a merged card reusing an earlier card's key
        // would show the earlier photo. Barcode memory keeps the first key.
        // ponytail: a merged-away Item's thumbnail stays in thumbs/ until delete-all (not under the 30-day rule).
        const front = bytes[frontId - 1];
        return { ...it, id, dateThumbKey, thumbKey: front ? await thumb(`thumbs/${userId}/${id}.jpg`, front) : null };
      }),
    );
    await deps.db.item.createMany({
      data: items.map((it) => ({
        id: it.id,
        userId,
        batchId,
        status: "active",
        name: it.name,
        barcode: it.barcode,
        thumbKey: it.thumbKey,
        dateThumbKey: it.dateThumbKey,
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
        readFlags: it.flags,
        promptVersion: PROMPT_VERSION,
        notes: it.notes,
      })),
    });
    // Review log: photos where the date was missed outlive the 30-day originals/ rule (scripts/export-review.ts).
    // Operator tooling: a failed write must not cost the card.
    const missed = new Set(items.flatMap((it) => (it.flags.some((f) => REVIEW_FLAGS.includes(f)) ? it.images : [])));
    await Promise.all(
      [...missed].flatMap((n) =>
        bytes[n - 1] ? [deps.storage.write(`review/${userId}/${batchId}/${n}.jpg`, bytes[n - 1]!)] : [],
      ),
    ).catch((e) => console.warn("review photos failed", e));
    // Barcode memory: the first saved name and front thumbnail win; a repeat purchase already used them.
    await deps.db.barcode.createMany({
      data: items.flatMap((it) =>
        it.barcode && it.thumbKey ? [{ userId, code: it.barcode, name: it.name, thumbKey: it.thumbKey }] : [],
      ),
      skipDuplicates: true,
    });
    const card = savedCard(
      items.map((it) => ({
        ...it,
        photo: it.thumbKey && photoUrl(deps, it.thumbKey),
        datePhoto: it.dateThumbKey && photoUrl(deps, it.dateThumbKey),
      })),
    );
    await send(deps, lineUserId, replyToken, merged ? [{ type: "text", text: copy.cardUpdated }, ...card] : card);
  } catch (e) {
    console.error("photo batch failed", e);
    await send(deps, lineUserId, replyToken, [{ type: "text", text: copy.readFailed }]).catch((e2) =>
      console.error("photo batch: sorry reply failed", e2),
    );
  }
}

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
