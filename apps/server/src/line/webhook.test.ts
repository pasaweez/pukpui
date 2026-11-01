import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { createHmac } from "node:crypto";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { HTTPFetchError, type messagingApi } from "@line/bot-sdk";
import { createApp, type LineClient } from "../app";
import { createAuth } from "../auth";
import { copy } from "../copy";
import { createDb } from "../db";
import type { BarcodeHint } from "../label-reader/barcode";
import type { LabelReader, RawItem } from "../label-reader/read";
import type { Estimator } from "../label-reader/shelf-life";
import { remindTick } from "../reminders/tick";
import { exportReview } from "../../scripts/export-review";
import type { CommandParser, ParserItem } from "./commands";
import sharp from "sharp";
import { prepareZXingModule, writeBarcode } from "zxing-wasm/writer";

// Never read DATABASE_URL here: the root .env (dev DB) may be loaded into the test process.
const db = createDb("postgres://pukpui:pukpui@localhost:5432/pukpui_test");
const auth = createAuth(db, { secret: "test-secret-test-secret-test-secret", baseURL: "http://localhost:3000" });
const secret = "test-channel-secret";
const now = new Date("2026-10-31T01:00:00Z");
const photoDeps = { publicUrl: "https://pukpui.test", photoSecret: "test-secret-test-secret-test-secret" };

/** Three tiny, distinct JPEGs standing in for LINE photo content. */
const jpegs = await Promise.all(
  ["#f00", "#0f0", "#00f"].map(
    async (background) =>
      new Uint8Array(
        await sharp({ create: { width: 8, height: 8, channels: 3, background } })
          .jpeg()
          .toBuffer(),
      ),
  ),
);

beforeEach(async () => {
  await db.$executeRawUnsafe(`TRUNCATE "user", "verification" CASCADE`);
  await db.shelfLife.deleteMany({ where: { source: "haiku" } }); // keep the seeded table
});
afterAll(() => db.$disconnect());

type Reply = Parameters<LineClient["replyMessage"]>[0];
type Push = Parameters<LineClient["pushMessage"]>[0];

/** Fakes for every dependency except Postgres. `photos` maps LINE message ids to their bytes. */
function setup(
  o: {
    reader?: LabelReader;
    replyError?: Error;
    photos?: Record<string, Uint8Array>;
    estimator?: Estimator;
    parser?: CommandParser;
    now?: () => Date;
  } = {},
) {
  const replies: Reply[] = [];
  const pushes: Push[] = [];
  const loading: string[] = [];
  const stored = new Map<string, unknown>();
  const deleted: string[] = [];
  const read: Uint8Array[][] = [];
  const hints: BarcodeHint[][] = [];
  const estimated: string[] = [];
  const parsed: { text: string; items: ParserItem[]; today: string }[] = [];
  const timers: { fn: () => Promise<void>; ms: number; cancelled: boolean }[] = [];
  const line: LineClient = {
    replyMessage: async (req) => {
      if (o.replyError) throw o.replyError;
      replies.push(req);
      return { sentMessages: [] };
    },
    pushMessage: async (req) => {
      pushes.push(req);
      return { sentMessages: [] };
    },
    showLoadingAnimation: async (req) => {
      loading.push(req.chatId);
      return {};
    },
    getMessageContent: async (id) => Readable.from([Buffer.from(o.photos?.[id] ?? jpegs[0]!)]),
  };
  const app = createApp({
    channelSecret: secret,
    line,
    now: o.now ?? (() => now),
    schedule: (fn, ms) => {
      const t = { fn, ms, cancelled: false };
      timers.push(t);
      return () => void (t.cancelled = true);
    },
    db,
    auth,
    ...photoDeps,
    storage: {
      write: async (key, data) => {
        stored.set(key, data);
        return 0;
      },
      file: (key) =>
        ({
          arrayBuffer: async () => {
            if (!stored.has(key)) throw new Error("NoSuchKey");
            return stored.get(key);
          },
        }) as never,
      // ponytail: one page; the fake never truncates.
      list: async (input) => ({
        contents: [...stored.keys()].filter((k) => k.startsWith(input?.prefix ?? "")).map((key) => ({ key })),
      }),
      delete: async (key) => {
        deleted.push(key);
        stored.delete(key);
      },
    },
    labelReader: async (photos, h) => {
      read.push(photos);
      hints.push(h);
      return (o.reader ?? (async () => ({ items: [] })))(photos, h);
    },
    estimator: async (name) => {
      estimated.push(name);
      return (o.estimator ?? (async () => null))(name);
    },
    commandParser: async (text, items, today) => {
      parsed.push({ text, items, today });
      return (o.parser ?? (async () => ({ tool: "ask_clarify" as const, question: "ถามอะไรน้า?" })))(text, items, today);
    },
  });
  /** Fires every pending (not cancelled) timer, as if time passed. */
  const elapse = async () => {
    for (const t of timers.splice(0)) if (!t.cancelled) await t.fn();
  };
  return { app, replies, pushes, loading, stored, deleted, read, hints, estimated, parsed, timers, elapse };
}

const followEvent = (type: "follow" | "unfollow", n: number) => ({
  type,
  mode: "active",
  timestamp: 0,
  webhookEventId: `e${n}`,
  deliveryContext: { isRedelivery: false },
  source: { type: "user", userId: "U1234abcd" },
  ...(type === "follow" ? { replyToken: `reply-${n}`, follow: { isUnblocked: false } } : {}),
});

const sign = (body: string) => createHmac("sha256", secret).update(body).digest("base64");

const post = (app: ReturnType<typeof createApp>, body: string, signature?: string) =>
  app.request("/webhook/line", {
    method: "POST",
    headers: signature ? { "x-line-signature": signature } : {},
    body,
  });

const send = (app: ReturnType<typeof createApp>, ...events: object[]) => {
  const body = JSON.stringify({ destination: "U0", events });
  return post(app, body, sign(body));
};

const textEvent = {
  destination: "U0",
  events: [
    {
      type: "message",
      mode: "active",
      timestamp: 0,
      webhookEventId: "e1",
      deliveryContext: { isRedelivery: false },
      source: { type: "user", userId: "U1" },
      replyToken: "reply-1",
      message: { id: "m1", type: "text", text: "สวัสดี", quoteToken: "q" },
    },
  ],
};

const lineUsers = () =>
  db.user.findMany({
    include: { accounts: true, profile: true },
    where: { accounts: { some: { providerId: "line" } } },
  });

test("GET /health answers ok (Compose health check)", async () => {
  const res = await setup().app.request("/health");
  expect(res.status).toBe(200);
});

describe("follow / unfollow", () => {
  test("follow creates a User with a LINE account and a default profile, and greets", async () => {
    const { app, replies } = setup();
    expect((await send(app, followEvent("follow", 1))).status).toBe(200);

    const users = await lineUsers();
    expect(users).toHaveLength(1);
    expect(users[0]!.accounts.map((a) => [a.providerId, a.accountId])).toEqual([["line", "U1234abcd"]]);
    expect(users[0]!.profile).toMatchObject({ role: "user", advanceDays: 3, remindAt: "08:00", blockedAt: null });
    expect(replies).toEqual([{ replyToken: "reply-1", messages: [{ type: "text", text: copy.greeting }] }]);
  });

  test("repeated follow does not duplicate the User", async () => {
    const { app, replies } = setup();
    await send(app, followEvent("follow", 1));
    await send(app, followEvent("follow", 2));
    expect(await lineUsers()).toHaveLength(1);
    expect(replies).toHaveLength(2);
  });

  test("unfollow blocks the profile; follow again clears it", async () => {
    const { app } = setup();
    await send(app, followEvent("follow", 1));
    await send(app, followEvent("unfollow", 2));
    expect((await lineUsers())[0]!.profile!.blockedAt).toEqual(now);

    await send(app, followEvent("follow", 3));
    const users = await lineUsers();
    expect(users).toHaveLength(1);
    expect(users[0]!.profile!.blockedAt).toBeNull();
  });
});

describe("POST /webhook/line", () => {
  test("text message gets a reply via its reply token", async () => {
    const { app, replies } = setup();
    const body = JSON.stringify(textEvent);
    const res = await post(app, body, sign(body));
    expect(res.status).toBe(200);
    expect(replies).toEqual([{ replyToken: "reply-1", messages: [{ type: "text", text: "ถามอะไรน้า?" }] }]);
  });

  test("empty events (console verify) is acknowledged", async () => {
    const { app, replies } = setup();
    const body = JSON.stringify({ destination: "U0", events: [] });
    expect((await post(app, body, sign(body))).status).toBe(200);
    expect(replies).toEqual([]);
  });

  test("bad signature is rejected", async () => {
    const { app, replies } = setup();
    const body = JSON.stringify(textEvent);
    expect((await post(app, body, sign("tampered"))).status).toBe(401);
    expect(replies).toEqual([]);
  });

  test("missing signature is rejected", async () => {
    const { app, replies } = setup();
    expect((await post(app, JSON.stringify(textEvent))).status).toBe(401);
    expect(replies).toEqual([]);
  });
});

const imageEvent = (n: number, imageSet?: { id: string; index: number; total: number }) => ({
  type: "message",
  mode: "active",
  timestamp: 0,
  webhookEventId: `img${n}`,
  deliveryContext: { isRedelivery: false },
  source: { type: "user", userId: "U1234abcd" },
  replyToken: `reply-${n}`,
  message: { id: `m${n}`, type: "image", contentProvider: { type: "line" }, quoteToken: "q", imageSet },
});

const raw = (o: Partial<RawItem>): RawItem => ({
  name: "x",
  images: [1],
  barcode: null,
  mfg: null,
  exp: null,
  bbf: null,
  shelf_life: null,
  unlabeled_dates: [],
  raw_text: "",
  confidence: "high",
  ...o,
});
const reading =
  (...items: Partial<RawItem>[]): LabelReader =>
  async () => ({ items: items.map(raw) });

type Carousel = {
  type: "flex";
  contents: {
    type: "carousel";
    contents: { body: { contents: { text: string }[] }; footer: { contents: { action: object }[] } }[];
  };
};
const texts = (b: Carousel["contents"]["contents"][number]) => b.body.contents.map((c) => c.text);
const photos = { m1: jpegs[0]!, m2: jpegs[1]!, m3: jpegs[2]! };

describe("Photo Batch", () => {
  test("photos with no image set close 3 s after the last one: one card via the last reply token", async () => {
    const t = setup({
      photos,
      reader: reading(
        { name: "นมสด", images: [1, 2], exp: "2026-11-05", raw_text: "EXP 05/11/26", confidence: "medium" },
        { name: "ชีส", images: [3], exp: "2027-01" },
      ),
    });
    await send(t.app, imageEvent(1));
    await send(t.app, imageEvent(2));
    await send(t.app, imageEvent(3));
    expect(t.replies).toEqual([]);
    expect(t.timers.map((x) => [x.ms, x.cancelled])).toEqual([
      [3000, true],
      [3000, true],
      [3000, false],
    ]);

    await t.elapse();
    expect(t.loading).toContain("U1234abcd"); // first photo, then again when the batch closes
    expect(t.read).toEqual([[jpegs[0], jpegs[1], jpegs[2]]]);
    expect(t.replies).toHaveLength(1);
    const [reply] = t.replies;
    expect(reply!.replyToken).toBe("reply-3");
    const card = reply!.messages[0] as unknown as Carousel;
    expect(reply!.messages).toHaveLength(1);
    expect(card.contents.contents.map(texts)).toEqual([
      [copy.cardSaved, copy.cardIndex(1, 2), "นมสด", "หมดอายุ 5 พ.ย. 69"],
      [copy.cardSaved, copy.cardIndex(2, 2), "ชีส", "หมดอายุ 31 ม.ค. 70", copy.note.month_end],
    ]);

    const [user] = await lineUsers();
    const batches = await db.photoBatch.findMany({ include: { items: { orderBy: { name: "desc" } } } });
    expect(batches).toHaveLength(1);
    const batch = batches[0]!;
    expect(batch.userId).toBe(user!.id);
    expect(batch.photoKeys).toEqual([1, 2, 3].map((i) => `originals/${user!.id}/${batch.id}/${i}.jpg`));
    expect([...t.stored.keys()].filter((k) => k.startsWith("originals/")).toSorted()).toEqual(batch.photoKeys);
    expect(batch.items[0]).toMatchObject({
      userId: user!.id,
      name: "นมสด",
      images: [1, 2],
      exp: "2026-11-05",
      mfg: null,
      reminderDate: new Date("2026-11-05T00:00:00Z"),
      reminderSource: "exp",
      rawText: "EXP 05/11/26",
      confidence: "medium",
      flags: [],
      notes: [],
      status: "active",
    });
    expect(batch.status).toBe("saved");
    expect(batch.items[1]).toMatchObject({
      exp: "2027-01",
      reminderDate: new Date("2027-01-31T00:00:00Z"),
      notes: ["month_end"],
      dateEdited: false,
    });

    // Per-Item actions carry the Item id; no Save all, just one line saying how many were remembered.
    const [milk, cheese] = batch.items;
    expect(card.contents.contents[0]!.footer.contents.map((b) => b.action)).toEqual([
      {
        type: "datetimepicker",
        label: copy.changeDate,
        data: `a=date&i=${milk!.id}`,
        mode: "date",
        initial: "2026-11-05",
      },
      { type: "postback", label: copy.remove, data: `a=remove&i=${milk!.id}`, displayText: copy.saidRemove("นมสด") },
    ]);
    expect(card.contents.contents[1]!.footer.contents[0]!.action).toMatchObject({ initial: "2027-01-31" });
    expect(card.contents.contents[1]!.footer.contents[1]!.action).toMatchObject({ data: `a=remove&i=${cheese!.id}` });
    expect(reply!.messages).toHaveLength(1);
  });

  test("an image set closes 3 s after its total arrives, in image-set order, across requests", async () => {
    const t = setup({ photos, reader: reading({ name: "a", exp: "2027-01-01" }) });
    const set = (index: number) => ({ id: "set1", index, total: 3 });
    await send(t.app, imageEvent(3, set(3)), imageEvent(1, set(1)));
    expect(t.timers.at(-1)!.ms).toBe(30_000); // incomplete set waits longer than 3 s
    await send(t.app, imageEvent(2, set(2)));
    expect(t.timers.at(-1)!.ms).toBe(3000);

    await t.elapse();
    expect(t.read).toEqual([[jpegs[0], jpegs[1], jpegs[2]]]);
    expect(t.replies.map((r) => r.replyToken)).toEqual(["reply-2"]);
  });

  test("image sets sent back to back (the extension's ≤10 split) merge into one Photo Batch, set by set", async () => {
    const t = setup({ photos, reader: reading({ name: "a", exp: "2027-01-01" }) });
    await send(
      t.app,
      imageEvent(2, { id: "setA", index: 2, total: 2 }),
      imageEvent(1, { id: "setA", index: 1, total: 2 }),
    );
    expect(t.timers.at(-1)!.ms).toBe(3000);
    await send(t.app, imageEvent(3, { id: "setB", index: 1, total: 1 }));

    await t.elapse();
    expect(t.read).toEqual([[jpegs[0], jpegs[1], jpegs[2]]]);
    expect(t.replies.map((r) => r.replyToken)).toEqual(["reply-3"]);
    expect(await db.photoBatch.count()).toBe(1);
  });

  test("a batch larger than 12 Items is split into carousels of 12; unclear Items get a close-up request", async () => {
    const many: Partial<RawItem>[] = Array.from({ length: 13 }, (_, i) => ({ name: `ของ${i + 1}`, exp: "2027-01-01" }));
    many[4] = { name: "ซอส", confidence: "low", exp: "2027-01-01" };
    many[12] = { name: "ขวดโหล" };
    const t = setup({ reader: reading(...many) });
    await send(t.app, imageEvent(1));
    await t.elapse();

    const messages = t.replies[0]!.messages;
    expect(messages.map((m) => m.type)).toEqual(["flex", "flex", "text"]);
    expect((messages as unknown as Carousel[]).slice(0, 2).map((m) => m.contents.contents.length)).toEqual([12, 1]);
    expect(messages[2]).toEqual({ type: "text", text: copy.closeUp(["ซอส", "ขวดโหล"]) });
    expect(texts((messages[0] as unknown as Carousel).contents.contents[4]!)).toContain(copy.flag.low_confidence);
    expect(texts((messages[1] as unknown as Carousel).contents.contents[0]!)).toEqual([
      copy.cardSaved,
      copy.cardIndex(13, 13),
      "ขวดโหล",
      copy.noDate,
      copy.flag.no_reminder_date,
    ]);
    expect(await db.item.count({ where: { status: "active" } })).toBe(13);
  });

  test("range Flags show on the card", async () => {
    const t = setup({ reader: reading({ name: "เก่า", exp: "2024-01-01" }, { name: "ไกล", bbf: "2031-01-01" }) });
    await send(t.app, imageEvent(1));
    await t.elapse();
    const card = t.replies[0]!.messages[0] as unknown as Carousel;
    expect(card.contents.contents.map((b) => texts(b).at(-1))).toEqual([copy.flag.too_old, copy.flag.too_far]);
  });

  test("an expired reply token falls back to one push", async () => {
    const expired = new HTTPFetchError("400", {
      status: 400,
      statusText: "Bad Request",
      headers: new Headers(),
      body: '{"message":"Invalid reply token"}',
    });
    const t = setup({ replyError: expired, reader: reading({ name: "a", exp: "2027-01-01" }) });
    await send(t.app, imageEvent(1));
    await t.elapse();
    expect(t.pushes).toHaveLength(1);
    expect(t.pushes[0]!.to).toBe("U1234abcd");
    expect(t.pushes[0]!.messages[0]!.type).toBe("flex");
  });

  test("no Items found, or the reader failing, gets a gentle reply instead of silence", async () => {
    const empty = setup();
    await send(empty.app, imageEvent(1));
    await empty.elapse();
    expect(empty.replies[0]!.messages).toEqual([{ type: "text", text: copy.noItems }]);

    const failing = setup({
      now: () => new Date(now.getTime() + 5 * 60_000), // a new card, not a merge into the empty one
      reader: async () => {
        throw new Error("boom");
      },
    });
    await send(failing.app, imageEvent(2));
    await failing.elapse();
    expect(failing.replies[0]!.messages).toEqual([{ type: "text", text: copy.readFailed }]);
  });

  test("a sender with no User yet (followed before Pukpui tracked follows) gets one created", async () => {
    const t = setup({ reader: reading({ name: "a", exp: "2027-01-01" }) });
    await send(t.app, imageEvent(1));
    await t.elapse();
    const users = await lineUsers();
    expect(users).toHaveLength(1);
    expect(users[0]!.profile).not.toBeNull();
    expect(await db.item.count({ where: { userId: users[0]!.id } })).toBe(1);
  });
});

const postbackEvent = (n: number, data: string, params?: Record<string, string>, userId = "U1234abcd") => ({
  type: "postback",
  mode: "active",
  timestamp: 0,
  webhookEventId: `pb${n}`,
  deliveryContext: { isRedelivery: false },
  source: { type: "user", userId },
  replyToken: `pb-reply-${n}`,
  postback: { data, ...(params ? { params } : {}) },
});

describe("Saved card actions", () => {
  /** A read batch with two saved Items (นมสด, ชีส), its card already sent. */
  async function readBatch() {
    const t = setup({ reader: reading({ name: "นมสด", exp: "2026-11-05" }, { name: "ชีส", exp: "2027-01-10" }) });
    await send(t.app, imageEvent(1));
    await t.elapse();
    const batch = (await db.photoBatch.findFirst({ include: { items: { orderBy: { name: "desc" } } } }))!;
    const [milk, cheese] = batch.items;
    t.replies.length = 0;
    let n = 0;
    /** Taps a card button and returns the reply text. */
    const tap = async (data: string, params?: Record<string, string>, userId?: string) => {
      await send(t.app, postbackEvent(++n, data, params, userId));
      const r = t.replies.at(-1)!;
      expect(r.replyToken).toBe(`pb-reply-${n}`);
      return (r.messages[0] as { text: string }).text;
    };
    const item = (id: string) => db.item.findUniqueOrThrow({ where: { id } });
    return { t, batch, milk: milk!, cheese: cheese!, tap, item };
  }

  test("the card's Items are already active with no tap; an old card's Save all tap is a harmless no-op", async () => {
    const { batch, tap } = await readBatch();
    expect(await db.item.findMany({ select: { status: true, dateEdited: true } })).toEqual([
      { status: "active", dateEdited: false },
      { status: "active", dateEdited: false },
    ]);
    expect(await tap(`a=save&b=${batch.id}`)).toBe(copy.noop);
    expect(await db.item.count({ where: { status: "active" } })).toBe(2);
  });

  test("Remove takes a saved Item off the list; Remove again is a no-op", async () => {
    const { milk, cheese, tap, item } = await readBatch();
    expect(await tap(`a=remove&i=${milk.id}`)).toBe(copy.removed("นมสด"));
    expect((await item(milk.id)).status).toBe("removed");
    expect(await tap(`a=remove&i=${milk.id}`)).toBe(copy.noop);
    expect((await item(cheese.id)).status).toBe("active");
  });

  test("the date picker sets a saved Item's Reminder Date as the typed command does; the same date again is a no-op", async () => {
    const { milk, cheese, tap, item } = await readBatch();
    await db.item.update({ where: { id: milk.id }, data: { snoozeUntil: new Date("2026-11-03T00:00:00Z") } });
    expect(await tap(`a=date&i=${milk.id}`, { date: "2026-11-20" })).toBe(copy.expirySet("นมสด", "20 พ.ย. 69"));
    expect(await item(milk.id)).toMatchObject({
      status: "active",
      reminderDate: new Date("2026-11-20T00:00:00Z"),
      reminderSource: "user",
      flags: [],
      exp: "2026-11-05",
      dateEdited: true,
      snoozeUntil: null,
    });
    expect(await item(cheese.id)).toMatchObject({ dateEdited: false });
    expect(await tap(`a=date&i=${milk.id}`, { date: "2026-11-20" })).toBe(copy.noop);
  });

  test("taps on a removed Item are harmless no-ops", async () => {
    const { milk, tap, item } = await readBatch();
    await tap(`a=remove&i=${milk.id}`);
    expect(await tap(`a=date&i=${milk.id}`, { date: "2026-12-01" })).toBe(copy.noop);
    expect(await item(milk.id)).toMatchObject({ status: "removed", dateEdited: false });
  });

  test("another LINE user cannot act on someone else's card", async () => {
    const { batch, milk, tap, item } = await readBatch();
    expect(await tap(`a=remove&i=${milk.id}`, undefined, "Uother")).toBe(copy.noop);
    expect(await tap(`a=date&i=${milk.id}`, { date: "2026-12-01" }, "Uother")).toBe(copy.noop);
    expect(await tap(`a=save&b=${batch.id}`, undefined, "Uother")).toBe(copy.noop);
    expect(await item(milk.id)).toMatchObject({ status: "active", dateEdited: false });
  });

  test("reminder หมดแล้ว marks the Item consumed with an undo; undo brings it back; repeats are no-ops", async () => {
    const { t, milk, tap, item } = await readBatch();

    expect(await tap(`a=used&i=${milk.id}`)).toBe(copy.consumed("นมสด"));
    expect(t.replies.at(-1)!.messages[0]!.quickReply).toEqual({
      items: [
        {
          type: "action",
          action: { type: "postback", label: copy.undo, data: `a=undo&i=${milk.id}`, displayText: copy.undo },
        },
      ],
    });
    expect((await item(milk.id)).status).toBe("consumed");
    expect(await tap(`a=used&i=${milk.id}`)).toBe(copy.noop);
    expect(await tap(`a=snooze&i=${milk.id}`)).toBe(copy.noop);

    expect(await tap(`a=undo&i=${milk.id}`)).toBe(copy.undone("นมสด"));
    expect((await item(milk.id)).status).toBe("active");
    expect(await tap(`a=undo&i=${milk.id}`)).toBe(copy.noop);
    expect(await tap(`a=used&i=${milk.id}`, undefined, "Uother")).toBe(copy.noop);
  });

  test("reminder เตือนพรุ่งนี้ snoozes to tomorrow (Bangkok); a second tap is a no-op", async () => {
    const { cheese, tap, item } = await readBatch();
    expect(await tap(`a=snooze&i=${cheese.id}`)).toBe(copy.snoozed("ชีส"));
    expect((await item(cheese.id)).snoozeUntil).toEqual(new Date("2026-11-01T00:00:00Z"));
    expect(await tap(`a=snooze&i=${cheese.id}`)).toBe(copy.noop);
  });
});

// Like barcode.ts: the bundled .wasm, not jsDelivr (the CDN fetch made these tests time out now and then).
prepareZXingModule({
  overrides: {
    wasmBinary: await Bun.file(Bun.resolveSync("zxing-wasm/writer/zxing_writer.wasm", import.meta.dir)).arrayBuffer(),
  },
});

/** A real EAN-13 photo (white padding so zxing sees a quiet zone); `scale` changes the bytes, not the code. */
const barcodePhoto = async (code: string, scale: number) =>
  new Uint8Array(
    await sharp(Buffer.from(await (await writeBarcode(code, { format: "EAN13", scale })).image!.arrayBuffer()))
      .extend({ top: 40, bottom: 40, left: 40, right: 40, background: "#fff" })
      .flatten({ background: "#fff" })
      .jpeg()
      .toBuffer(),
  );

describe("Duplicate photos", () => {
  test("exact duplicates in a Photo Batch are dropped before reading and storing", async () => {
    const t = setup({
      photos: { m1: jpegs[0]!, m2: jpegs[0]!, m3: jpegs[1]! },
      reader: reading({ name: "a", exp: "2026-11-05" }),
    });
    await send(t.app, imageEvent(1), imageEvent(2), imageEvent(3));
    await t.elapse();
    expect(t.read).toEqual([[jpegs[0], jpegs[1]]]);
    const batch = (await db.photoBatch.findFirst())!;
    expect(batch.photoKeys).toHaveLength(2);
    expect(t.stored.size).toBe(3); // 2 originals + 1 thumbnail
    expect(t.replies[0]!.replyToken).toBe("reply-3");
  });

  test("photos of Items still active are skipped; an all-active batch is not read again", async () => {
    let clock = now;
    const t = setup({ photos, now: () => clock, reader: reading({ name: "นมสด", images: [1, 2], exp: "2026-11-05" }) });
    const sendPhotos = async (...ns: number[]) => {
      for (const n of ns) await send(t.app, imageEvent(n));
      await t.elapse();
    };
    await sendPhotos(1, 2);
    await sendPhotos(2, 1); // within the merge window too: skipped, not merged and read again
    expect(t.read).toHaveLength(1);
    expect(t.replies.at(-1)!.messages).toEqual([{ type: "text", text: copy.alreadySaved }]);

    clock = new Date(now.getTime() + 5 * 60_000);
    await sendPhotos(1, 3);
    expect(t.read.at(-1)).toEqual([jpegs[2]]);
    expect(await db.photoBatch.count()).toBe(2);
  });

  test("photos of a removed or used-up Item can be sent again and are read again", async () => {
    const t = setup({ photos, reader: reading({ name: "ซอส", images: [1, 2], bbf: "2027-07-14" }) });
    await send(t.app, imageEvent(1), imageEvent(2));
    await t.elapse();
    await db.item.updateMany({ data: { status: "consumed" } });

    await send(t.app, imageEvent(1), imageEvent(2));
    await t.elapse();
    expect(t.read).toHaveLength(2);
    expect(t.read.at(-1)).toEqual([jpegs[0], jpegs[1]]);
  });
});

describe("Photos sent one by one", () => {
  /** Photo 1 (date panel, red) then photo 2 (front, green) `gapMs` apart, each its own batch. */
  async function oneByOne(gapMs: number) {
    let clock = now;
    const t = setup({
      photos,
      now: () => clock,
      reader: async (p) => ({
        items: [
          raw(
            p.length === 1
              ? { name: "นม", exp: "2026-11-20" }
              : { name: "นมสด", images: [1, 2], front_image: 2, exp: "2026-11-20" },
          ),
        ],
      }),
    });
    await send(t.app, imageEvent(1));
    await t.elapse();
    clock = new Date(now.getTime() + gapMs);
    await send(t.app, imageEvent(2));
    await t.elapse();
    return t;
  }

  test("a photo 20 s after an untouched card joins it: one Item with the front as hero; old taps are no-ops", async () => {
    const t = await oneByOne(20_000);
    expect(t.read).toEqual([[jpegs[0]], [jpegs[0], jpegs[1]]]); // old photo first, read from storage
    const batches = await db.photoBatch.findMany({ include: { items: true } });
    expect(batches).toHaveLength(1);
    const [batch] = batches;
    expect(batch!.items.map((it) => [it.name, it.images, it.status])).toEqual([["นมสด", [1, 2], "active"]]);
    // Photos stored once: the merged batch points at the first photo's original.
    const originals = [...t.stored.keys()].filter((k) => k.startsWith("originals/"));
    expect(originals).toHaveLength(2);
    expect(batch!.photoKeys.toSorted()).toEqual(originals.toSorted());
    expect(batch!.photoKeys[0]).not.toContain(batch!.id);

    const [first, second] = t.replies;
    const oldItemId = (first!.messages[0] as unknown as Carousel).contents.contents[0]!.footer.contents[1]!.action as {
      data: string;
    };
    expect(second!.messages[0]).toEqual({ type: "text", text: copy.cardUpdated });
    expect(second!.messages).toHaveLength(2);
    const card = (second!.messages[1] as unknown as Carousel).contents.contents;
    expect(card.map(texts)).toEqual([[copy.cardSaved, copy.cardIndex(1, 1), "นมสด", "หมดอายุ 20 พ.ย. 69"]]);
    const res = await t.app.request(new URL((card[0] as unknown as { hero: { url: string } }).hero.url).pathname);
    const { dominant } = await sharp(Buffer.from(await res.arrayBuffer())).stats();
    expect(dominant.g).toBeGreaterThan(200); // the front (green), not the date photo
    // A new URL: LINE caches a hero by URL, so reusing the old card's would show the date photo again.
    const oldHero = (first!.messages[0] as unknown as Carousel).contents.contents[0] as unknown as {
      hero: { url: string };
    };
    expect((card[0] as unknown as { hero: { url: string } }).hero.url).not.toBe(oldHero.hero.url);

    const tap = async (n: number, data: string, params?: Record<string, string>) => {
      await send(t.app, postbackEvent(n, data, params));
      return (t.replies.at(-1)!.messages[0] as { text: string }).text;
    };
    expect(await tap(1, oldItemId.data)).toBe(copy.noop);
    expect(await tap(2, oldItemId.data.replace("remove", "date"), { date: "2026-12-01" })).toBe(copy.noop);
    expect(await tap(3, `a=save&b=${batch!.id}`)).toBe(copy.noop);
    expect(await db.item.count({ where: { status: "active" } })).toBe(1);
  });

  test("a gap of 5 minutes or more gives two cards", async () => {
    const t = await oneByOne(5 * 60_000);
    expect(t.read).toEqual([[jpegs[0]], [jpegs[1]]]);
    expect(await db.photoBatch.count()).toBe(2);
    expect(t.replies[1]!.messages[0]).not.toEqual({ type: "text", text: copy.cardUpdated });
  });

  test("a photo after an Item on the card was removed or its date changed starts a new card", async () => {
    for (const fix of [
      (id: string) => postbackEvent(1, `a=remove&i=${id}`),
      (id: string) => postbackEvent(2, `a=date&i=${id}`, { date: "2026-12-01" }),
    ]) {
      await db.user.deleteMany();
      let clock = now;
      const t = setup({ photos, now: () => clock, reader: reading({ name: "นม", exp: "2026-11-20" }) });
      await send(t.app, imageEvent(1));
      await t.elapse();
      await send(t.app, fix((await db.item.findFirstOrThrow()).id));
      clock = new Date(now.getTime() + 20_000);
      await send(t.app, imageEvent(2));
      await t.elapse();
      expect(t.read).toEqual([[jpegs[0]], [jpegs[1]]]);
      expect(await db.photoBatch.count()).toBe(2);
    }
  });
});

describe("Barcode memory", () => {
  const code = "8859542702970";

  test("a saved Item's barcode remembers its name and front thumbnail; a later back photo alone reuses them", async () => {
    const t = setup({
      photos: { m1: jpegs[0]!, m2: await barcodePhoto(code, 2) },
      reader: reading({ name: "น้ำมันปลา Dr.PONG", images: [1, 2], barcode: code, exp: "2027-11-01" }),
    });
    await send(t.app, imageEvent(1), imageEvent(2));
    await t.elapse();
    expect(t.hints).toEqual([[{ image: 2, value: code, format: "EAN13" }]]);

    const [user] = await lineUsers();
    const first = (await db.photoBatch.findFirst({ include: { items: true } }))!;
    const thumbKey = `thumbs/${user!.id}/${first.items[0]!.id}.jpg`;
    expect(first.items[0]).toMatchObject({ barcode: code, thumbKey });
    // The thumbnail is the front (the photo without the barcode), shrunk.
    const { dominant } = await sharp(t.stored.get(thumbKey) as Uint8Array).stats();
    expect(dominant.r).toBeGreaterThan(200); // jpegs[0] is red
    // Remembered at read time: the card is already saved.
    expect(await db.barcode.findMany()).toEqual([{ userId: user!.id, code, name: "น้ำมันปลา Dr.PONG", thumbKey }]);

    // Repeat purchase: only the back is photographed; the reader names it from the back label.
    const t2 = setup({
      photos: { m3: await barcodePhoto(code, 3) },
      reader: reading({ name: "Fish oil 1000 mg", images: [1], barcode: code, exp: "2028-01-15" }),
      now: () => new Date(now.getTime() + 5 * 60_000), // a new card, not a merge
    });
    await send(t2.app, imageEvent(3));
    await t2.elapse();
    const card = t2.replies[0]!.messages[0] as unknown as Carousel;
    expect(texts(card.contents.contents[0]!)).toEqual([
      copy.cardSaved,
      copy.cardIndex(1, 1),
      "น้ำมันปลา Dr.PONG",
      "หมดอายุ 15 ม.ค. 71",
      copy.note.remembered,
    ]);
    const repeat = await db.item.findFirstOrThrow({ where: { batchId: { not: first.id } } });
    expect(repeat).toMatchObject({ name: "น้ำมันปลา Dr.PONG", barcode: code, thumbKey, notes: ["remembered"] });
    expect(t2.stored.has(thumbKey)).toBe(false); // the remembered front is reused, not replaced by the back
  });

  test("a merge forgets the barcode the replaced card remembered: the merged Item is read fresh, not 'remembered'", async () => {
    let clock = now;
    const t = setup({
      photos: { m1: await barcodePhoto(code, 2), m2: jpegs[1]! },
      now: () => clock,
      reader: async (p) => ({
        items: [
          raw(
            p.length === 1
              ? { name: "Fish oil", images: [1], barcode: code, exp: "2027-11-01" }
              : { name: "น้ำมันปลา Dr.PONG", images: [1, 2], front_image: 2, barcode: code, exp: "2027-11-01" },
          ),
        ],
      }),
    });
    await send(t.app, imageEvent(1));
    await t.elapse();
    clock = new Date(now.getTime() + 20_000);
    await send(t.app, imageEvent(2));
    await t.elapse();
    const item = await db.item.findFirstOrThrow();
    expect(item).toMatchObject({ name: "น้ำมันปลา Dr.PONG", notes: [] });
    expect(await db.barcode.findMany()).toEqual([
      { userId: item.userId, code, name: "น้ำมันปลา Dr.PONG", thumbKey: item.thumbKey! },
    ]);
  });
});

describe("Item photos", () => {
  type Hero = { hero?: { type: string; url: string; size: string; aspectRatio: string; aspectMode: string } };
  const heroPath = (b: object) => new URL((b as Hero).hero!.url).pathname;

  test("the reader's front_image is the thumbnail even when the date photo was sent first", async () => {
    const t = setup({ photos, reader: reading({ name: "ซอส", images: [2, 3], front_image: 3, bbf: "2027-07-14" }) });
    await send(t.app, imageEvent(1), imageEvent(2), imageEvent(3));
    await t.elapse();
    const [sauce] = (t.replies[0]!.messages[0] as unknown as Carousel).contents.contents;
    const res = await t.app.request(heroPath(sauce!));
    const { dominant } = await sharp(Buffer.from(await res.arrayBuffer())).stats();
    expect(dominant.b).toBeGreaterThan(200); // image 3 (blue), not image 2
  });

  test("the hero is the front photo over a 3:1 strip cut around the date_box; tapping the strip opens it", async () => {
    // 40x40 red photo with a black band (the printed date) at y 30-34.
    const band = new Uint8Array(
      await sharp({ create: { width: 40, height: 40, channels: 3, background: "#f00" } })
        .composite([{ input: { create: { width: 40, height: 4, channels: 3, background: "#000" } }, top: 30, left: 0 }])
        .jpeg()
        .toBuffer(),
    );
    const t = setup({
      photos: { ...photos, m1: band },
      reader: reading({ name: "ซอส", images: [1, 2], front_image: 2, date_image: 1, date_box: [10, 30, 30, 34] }),
    });
    await send(t.app, imageEvent(1), imageEvent(2));
    await t.elapse();
    const [sauce] = (t.replies[0]!.messages[0] as unknown as Carousel).contents.contents;
    type Box = { type: string; contents: (Box & { url?: string })[]; action?: { type: string; uri: string } };
    const box = (sauce as unknown as { hero: Box }).hero;
    const image = { type: "image", size: "full", aspectMode: "cover" };
    expect(box).toMatchObject({
      type: "box",
      layout: "vertical",
      contents: [
        { ...image, aspectRatio: "4:3" },
        { type: "box", contents: [{ ...image, aspectRatio: "3:1" }] },
      ],
    });
    const [front, strip] = [box.contents[0]!, box.contents[1]!];
    const fetch = async (url: string) => {
      const res = await t.app.request(new URL(url).pathname);
      expect(res.status).toBe(200);
      return sharp(Buffer.from(await res.arrayBuffer()));
    };
    expect((await (await fetch(front.url!)).stats()).dominant.g).toBeGreaterThan(200); // image 2 (green) is the front
    expect(strip.action!.type).toBe("uri");
    expect(strip.contents[0]!.url).toBe(strip.action!.uri);
    const cut = await fetch(strip.action!.uri);
    const { width, height } = await cut.metadata();
    expect(width / height).toBeCloseTo(3, 0); // 20x4 box, padded by 5, grown to 30x10
    expect((await cut.stats()).channels[0]!.mean).toBeLessThan(200); // the black band is in it, not just red
    const item = await db.item.findFirstOrThrow();
    expect(item.dateThumbKey).toBe(`thumbs/${item.userId}/${item.id}-date.jpg`);
  });

  test("the date strip also comes from the front photo; no strip without a usable date_box", async () => {
    const t = setup({
      photos,
      reader: reading(
        { name: "นม", images: [1], front_image: 1, date_image: 1, date_box: [0, 0, 8, 2] },
        { name: "ชีส", images: [2], front_image: 2, date_image: null, date_box: null },
        { name: "ไข่", images: [3], date_image: 3 }, // no date_box (an older reader output)
        { name: "เนย", images: [3], date_image: 3, date_box: [5, 5, 5, 9] }, // empty box
      ),
    });
    await send(t.app, imageEvent(1), imageEvent(2), imageEvent(3));
    await t.elapse();
    const bubbles = (t.replies[0]!.messages[0] as unknown as Carousel).contents.contents;
    expect(bubbles.map((b) => (b as Hero).hero!.type)).toEqual(["box", "image", "image", "image"]);
    const keys = (await db.item.findMany({ orderBy: { name: "asc" } })).map((it) => [
      it.name,
      it.dateThumbKey !== null,
    ]);
    expect(Object.fromEntries(keys)).toEqual({ นม: true, ชีส: false, ไข่: false, เนย: false });
  });

  test("each bubble shows its Item's front photo, served by the server; a tampered or unknown token gets 404", async () => {
    const t = setup({
      photos,
      reader: reading(
        { name: "นมสด", images: [2, 3], exp: "2026-11-02" },
        { name: "ชีส", images: [], exp: "2026-11-03" },
      ),
    });
    await send(t.app, imageEvent(1), imageEvent(2), imageEvent(3));
    await t.elapse();
    const [milk, cheese] = (t.replies[0]!.messages[0] as unknown as Carousel).contents.contents;
    expect((milk as Hero).hero).toMatchObject({ type: "image", size: "full", aspectRatio: "4:3", aspectMode: "cover" });
    expect((milk as Hero).hero!.url).toStartWith("https://pukpui.test/api/photos/");
    expect((cheese as Hero).hero).toBeUndefined(); // no photo: today's layout

    const res = await t.app.request(heroPath(milk!));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/jpeg");
    const { dominant } = await sharp(Buffer.from(await res.arrayBuffer())).stats();
    expect(dominant.g).toBeGreaterThan(200); // the first photo of the Item: jpegs[1] is green
    const item = await db.item.findFirstOrThrow({ where: { name: "นมสด" } });
    expect(item.thumbKey).toBe(`thumbs/${item.userId}/${item.id}.jpg`);

    const path = heroPath(milk!);
    const tampered = path.slice(0, -1) + (path.endsWith("A") ? "B" : "A");
    expect((await t.app.request(tampered)).status).toBe(404);
    expect((await t.app.request("/api/photos/nonsense")).status).toBe(404);
    t.stored.delete(item.thumbKey!);
    expect((await t.app.request(path)).status).toBe(404); // valid token, object gone

    // The reminder card shows the same photo.
    t.stored.set(item.thumbKey!, jpegs[1]);
    const pushes: Parameters<LineClient["pushMessage"]>[0][] = [];
    await remindTick({
      db,
      ...photoDeps,
      line: {
        pushMessage: async (req: Parameters<LineClient["pushMessage"]>[0]) => (pushes.push(req), { sentMessages: [] }),
      } as never,
      now: () => now,
    });
    const reminder = (pushes[0]!.messages[0] as unknown as Carousel).contents.contents;
    expect(reminder.map((b) => (b as Hero).hero && heroPath(b))).toEqual([path, undefined]);
  });
});

describe("Items with no printed date", () => {
  /** Sends one photo read as `items` and returns the first bubble's texts, its date picker, and the drafts. */
  async function noDateCard(t: ReturnType<typeof setup>) {
    await send(t.app, imageEvent(1));
    await t.elapse();
    const messages = t.replies.at(-1)!.messages;
    const card = messages[0] as unknown as Carousel;
    return { messages, bubbles: card.contents.contents, items: await db.item.findMany({ orderBy: { name: "asc" } }) };
  }

  test("table hit: a seeded fresh food gets an estimated, Flagged Reminder Date without asking the estimator", async () => {
    const t = setup({ reader: reading({ name: "อกไก่ ตลาด" }, { name: "ไข่ไก่ เบอร์ 2" }) });
    const { messages, bubbles, items } = await noDateCard(t);
    expect(t.estimated).toEqual([]);
    // Today is 2026-10-31 (Bangkok); chicken keeps 1 day, eggs 21 (the longest matching table name wins over "ไก่").
    expect(bubbles.map(texts)).toEqual([
      [copy.cardSaved, copy.cardIndex(1, 2), "อกไก่ ตลาด", "ปุกปุยกะว่าควรกินก่อน 1 พ.ย. 69", copy.flag.estimated],
      [copy.cardSaved, copy.cardIndex(2, 2), "ไข่ไก่ เบอร์ 2", "ปุกปุยกะว่าควรกินก่อน 21 พ.ย. 69", copy.flag.estimated],
    ]);
    expect(bubbles[0]!.footer.contents[0]!.action).toMatchObject({ type: "datetimepicker", initial: "2026-11-01" });
    expect(messages.map((m) => m.type)).toEqual(["flex"]); // no close-up request for fresh food
    expect(items.find((i) => i.name === "อกไก่ ตลาด")).toMatchObject({
      reminderDate: new Date("2026-11-01T00:00:00Z"),
      reminderSource: "estimate",
      flags: ["estimated"],
      exp: null,
    });
  });

  test("table miss: the estimator's answer is used, Flagged, and saved so the next time is a table hit", async () => {
    const t2 = setup({
      reader: reading({ name: "น้ำบูดู" }),
      estimator: async () => ({ fridge_days: 5, confidence: "low" }),
    });
    const { bubbles, items } = await noDateCard(t2);
    expect(t2.estimated).toEqual(["น้ำบูดู"]);
    expect(texts(bubbles[0]!)).toEqual([
      copy.cardSaved,
      copy.cardIndex(1, 1),
      "น้ำบูดู",
      "ปุกปุยกะว่าควรกินก่อน 5 พ.ย. 69",
      copy.flag.estimated,
    ]);
    expect(items[0]).toMatchObject({ reminderDate: new Date("2026-11-05T00:00:00Z"), flags: ["estimated"] });
    expect(await db.shelfLife.findUnique({ where: { name: "น้ำบูดู" } })).toMatchObject({
      fridgeDays: 5,
      source: "haiku",
      confidence: "low",
    });

    // A later card (past the 5-minute merge window; another photo, since the first one's Item is active).
    const t3 = setup({
      photos: { m1: jpegs[1]! },
      reader: reading({ name: "น้ำบูดู" }),
      now: () => new Date(now.getTime() + 5 * 60_000),
    });
    await noDateCard(t3);
    expect(t3.estimated).toEqual([]);
    expect(await db.item.count({ where: { reminderDate: new Date("2026-11-05T00:00:00Z") } })).toBe(2);
  });

  test("picker path: nothing knows the food, so the card offers only the picker; the picked date is saved", async () => {
    const t = setup({ reader: reading({ name: "ขวดโหล" }) });
    const { messages, bubbles, items } = await noDateCard(t);
    expect(t.estimated).toEqual(["ขวดโหล"]);
    expect(await db.shelfLife.count({ where: { source: "haiku" } })).toBe(0); // "don't know" is not stored
    expect(texts(bubbles[0]!)).toEqual([
      copy.cardSaved,
      copy.cardIndex(1, 1),
      "ขวดโหล",
      copy.noDate,
      copy.flag.no_reminder_date,
    ]);
    expect(bubbles[0]!.footer.contents[0]!.action).not.toHaveProperty("initial");
    expect(messages.at(-1)).toEqual({ type: "text", text: copy.closeUp(["ขวดโหล"]) });

    const [item] = items;
    expect(item).toMatchObject({ status: "active", reminderDate: null, flags: ["no_reminder_date"] });
    await send(t.app, postbackEvent(1, `a=date&i=${item!.id}`, { date: "2026-11-15" }));
    expect(await db.item.findUniqueOrThrow({ where: { id: item!.id } })).toMatchObject({
      status: "active",
      reminderDate: new Date("2026-11-15T00:00:00Z"),
      dateEdited: true,
    });
  });

  test("an Item with no Reminder Date is saved without one: no reminder, and the list says it has no date yet", async () => {
    const t = setup({ reader: reading({ name: "ขวดโหล" }), parser: async () => ({ tool: "list_all" }) });
    await noDateCard(t);
    const pushes: unknown[] = [];
    await remindTick({
      db,
      ...photoDeps,
      line: { pushMessage: async (req: unknown) => (pushes.push(req), { sentMessages: [] }) } as never,
      now: () => now,
    });
    expect(pushes).toEqual([]);
    await send(t.app, { ...textEvent.events[0], source: { type: "user", userId: "U1234abcd" }, replyToken: "all" });
    const list = t.replies.at(-1)!.messages;
    expect(list[0]).toEqual({ type: "text", text: copy.allCount(1) });
    expect(texts((list[1] as unknown as Carousel).contents.contents[0]!)).toEqual(["ขวดโหล", copy.noDateYet]);
  });

  test("an estimator failure leaves the Item on the picker instead of failing the card", async () => {
    const t = setup({
      reader: reading({ name: "ขวดโหล" }),
      estimator: async () => {
        throw new Error("haiku down");
      },
    });
    const { bubbles } = await noDateCard(t);
    expect(texts(bubbles[0]!)).toEqual([
      copy.cardSaved,
      copy.cardIndex(1, 1),
      "ขวดโหล",
      copy.noDate,
      copy.flag.no_reminder_date,
    ]);
  });
});

describe("Typed commands", () => {
  /** A fake parser that consumes every Item whose name contains `word`, the way Haiku would list them. */
  const consuming =
    (word: string): CommandParser =>
    async (_, items) => ({
      tool: "consume_item",
      name: word,
      items: items.flatMap((it, i) => (it.name.includes(word) ? [i + 1] : [])),
    });

  /** Saved active Items (today is 2026-10-31 in Bangkok), then a typed message; returns the reply message. */
  async function typed(parser: CommandParser, text = "นมหมดแล้ว") {
    const t = setup({
      parser,
      reader: reading(
        { name: "ไข่ไก่", exp: "2026-11-08" }, // 8 days out: not in the 7-day list
        { name: "นมสด", exp: "2026-11-05" },
        { name: "ชีส", exp: "2027-01-10" },
        { name: "นมเปรี้ยว", exp: "2026-10-30" }, // past its date: listed first
      ),
    });
    await send(t.app, imageEvent(1));
    await t.elapse();
    await send(t.app, {
      ...textEvent.events[0],
      source: { type: "user", userId: "U1234abcd" },
      replyToken: "text-reply",
      message: { id: "t1", type: "text", text, quoteToken: "q" },
    });
    const r = t.replies.at(-1)!;
    expect(r.replyToken).toBe("text-reply");
    const items = await db.item.findMany({ orderBy: { name: "asc" } });
    const byName = (name: string) => items.find((it) => it.name === name)!;
    return {
      t,
      messages: r.messages,
      message: r.messages[0] as unknown,
      text: (r.messages[0] as { text: string }).text,
      byName,
    };
  }

  test("the parser gets the text and the active Items, nearest date first", async () => {
    const { t } = await typed(consuming("ชีส"), "ชีสหมดแล้ว");
    expect(t.parsed).toEqual([
      {
        text: "ชีสหมดแล้ว",
        items: [
          { name: "นมเปรี้ยว", reminderDate: "2026-10-30" },
          { name: "นมสด", reminderDate: "2026-11-05" },
          { name: "ไข่ไก่", reminderDate: "2026-11-08" },
          { name: "ชีส", reminderDate: "2027-01-10" },
        ],
        today: "2026-10-31",
      },
    ]);
  });

  test("one match is consumed right away, with an undo", async () => {
    const { message, byName } = await typed(consuming("ชีส"), "ชีสหมดแล้ว");
    const cheese = byName("ชีส");
    expect(message).toEqual({
      type: "text",
      text: copy.consumed("ชีส"),
      quickReply: {
        items: [
          {
            type: "action",
            action: { type: "postback", label: copy.undo, data: `a=undo&i=${cheese.id}`, displayText: copy.undo },
          },
        ],
      },
    });
    expect(cheese.status).toBe("consumed");
    expect(byName("นมสด").status).toBe("active");
  });

  test("several matches ask which one, with each Item and all of them as idempotent postbacks", async () => {
    const { t, message, byName } = await typed(consuming("นม"));
    const [sour, fresh] = [byName("นมเปรี้ยว"), byName("นมสด")];
    expect(message).toEqual({
      type: "text",
      text: copy.whichOne.used("นม"),
      quickReply: {
        items: [
          {
            type: "action",
            action: {
              type: "postback",
              label: "นมเปรี้ยว 30 ต.ค. 69",
              data: `a=used&i=${sour.id}`,
              displayText: "นมเปรี้ยว 30 ต.ค. 69",
            },
          },
          {
            type: "action",
            action: {
              type: "postback",
              label: "นมสด 5 พ.ย. 69",
              data: `a=used&i=${fresh.id}`,
              displayText: "นมสด 5 พ.ย. 69",
            },
          },
          {
            type: "action",
            action: {
              type: "postback",
              label: copy.allOfThem.used,
              data: `a=used&i=${sour.id},${fresh.id}`,
              displayText: copy.allOfThem.used,
            },
          },
        ],
      },
    });
    expect(sour.status).toBe("active"); // nothing consumed until a choice is tapped

    await send(t.app, postbackEvent(2, `a=used&i=${sour.id},${fresh.id}`));
    expect((t.replies.at(-1)!.messages[0] as { text: string }).text).toBe(copy.consumed("นมเปรี้ยว และ นมสด"));
    expect(await db.item.count({ where: { status: "consumed" } })).toBe(2);
    await send(t.app, postbackEvent(3, `a=used&i=${sour.id}`));
    expect((t.replies.at(-1)!.messages[0] as { text: string }).text).toBe(copy.noop);

    await send(t.app, postbackEvent(4, `a=undo&i=${sour.id},${fresh.id}`));
    expect((t.replies.at(-1)!.messages[0] as { text: string }).text).toBe(copy.undone("นมเปรี้ยว และ นมสด"));
    expect(await db.item.count({ where: { status: "consumed" } })).toBe(0);
  });

  test("no match says so and changes nothing; out-of-range indexes are ignored", async () => {
    const { message } = await typed(async () => ({ tool: "consume_item", name: "เนย", items: [0, 9] }), "เนยหมด");
    expect(message).toEqual({ type: "text", text: copy.noMatch("เนย") });
    expect(await db.item.count({ where: { status: "active" } })).toBe(4);
  });

  test("listing shows Items due within 7 days (or past), nearest first", async () => {
    const { text } = await typed(async () => ({ tool: "list_expiring" }), "มีอะไรใกล้หมดอายุบ้าง");
    expect(text).toBe(
      copy.expiring([copy.expiringLine("นมเปรี้ยว", "30 ต.ค. 69", -1), copy.expiringLine("นมสด", "5 พ.ย. 69", 5)]),
    );
  });

  describe("list all", () => {
    const listAll: CommandParser = async () => ({ tool: "list_all" });

    test("a count line, then every active Item as reminder bubbles, nearest date first; snoozed ones marked", async () => {
      const { t, messages, byName } = await typed(listAll, "มีของกี่ชิ้นแล้ว");
      await db.item.update({
        where: { id: byName("ชีส").id },
        data: { snoozeUntil: new Date("2026-11-03T00:00:00Z") },
      });
      await send(t.app, { ...textEvent.events[0], source: { type: "user", userId: "U1234abcd" }, replyToken: "all" });
      expect(messages).toHaveLength(2); // before the snooze: same count and order
      const r = t.replies.at(-1)!;
      expect(r.replyToken).toBe("all");
      expect(r.messages[0]).toEqual({ type: "text", text: copy.allCount(4) });
      expect(r.messages).toHaveLength(2);
      const bubbles = (r.messages[1] as unknown as Carousel).contents.contents;
      expect(bubbles.map((b) => texts(b)[0])).toEqual(["นมเปรี้ยว", "นมสด", "ไข่ไก่", "ชีส"]);
      expect(texts(bubbles[3]!)).toContain(copy.snoozedTill("3 พ.ย. 69"));
      expect(texts(bubbles[1]!)).not.toContain(copy.snoozedTill("3 พ.ย. 69"));
      expect(bubbles[0]!.footer.contents.map((b) => (b.action as { data: string }).data)).toEqual([
        `a=used&i=${byName("นมเปรี้ยว").id}`,
        `a=snooze&i=${byName("นมเปรี้ยว").id}`,
      ]);
      expect((bubbles[0] as unknown as { hero: { url: string } }).hero.url).toStartWith(
        "https://pukpui.test/api/photos/",
      );
    });

    test("more Items than one reply holds end with how many more", async () => {
      const t = setup({ parser: listAll });
      await send(t.app, followEvent("follow", 1));
      const [user] = await lineUsers();
      const batch = await db.photoBatch.create({ data: { userId: user!.id, status: "saved" } });
      await db.item.createMany({
        data: Array.from({ length: 50 }, (_, i) => ({
          userId: user!.id,
          batchId: batch.id,
          name: `ของ ${String(i).padStart(2, "0")}`,
          reminderDate: new Date(Date.UTC(2026, 11, 1 + i)),
          rawText: "",
          confidence: "high",
          status: "active",
        })),
      });
      await send(t.app, { ...textEvent.events[0], source: { type: "user", userId: "U1234abcd" }, replyToken: "all" });
      const r = t.replies.at(-1)!;
      expect(r.messages).toHaveLength(5);
      expect(r.messages[0]).toEqual({ type: "text", text: copy.allCount(50) });
      const carousels = r.messages.slice(1, 4) as unknown as Carousel[];
      expect(carousels.map((c) => c.contents.contents.length)).toEqual([12, 12, 12]);
      expect(texts(carousels[0]!.contents.contents[0]!)[0]).toBe("ของ 00");
      expect(r.messages[4]).toEqual({ type: "text", text: copy.allMore(14) });
    });

    test("an empty list points to sending photos", async () => {
      const t = setup({ parser: listAll });
      await send(t.app, { ...textEvent.events[0], source: { type: "user", userId: "U1234abcd" }, replyToken: "all" });
      expect(t.replies.at(-1)!.messages).toEqual([{ type: "text", text: copy.nothingYet }]);
    });
  });

  test("an unclear message gets the parser's question (emoji stripped); a parser failure gets a gentle reply", async () => {
    const question = "หมายถึงอะไรน้า? \u{1F97A}\u{2728}\u{FE0F}";
    expect((await typed(async () => ({ tool: "ask_clarify", question }), "อืม")).text).toBe("หมายถึงอะไรน้า?");
    await db.$executeRawUnsafe(`TRUNCATE "user", "verification" CASCADE`);
    const failing = await typed(async () => {
      throw new Error("haiku down");
    }, "อืม");
    expect(failing.text).toBe(copy.notUnderstood);
  });

  /** Fake parser for a pick command (snooze / set date) on every Item whose name contains `word`. */
  const picking =
    (tool: "snooze_reminder" | "set_expiry", word: string, date: string): CommandParser =>
    async (_, items) => ({
      tool,
      name: word,
      items: items.flatMap((it, i) => (it.name.includes(word) ? [i + 1] : [])),
      date,
    });
  const tap = async (t: ReturnType<typeof setup>, n: number, data: string) => {
    await send(t.app, postbackEvent(n, data));
    return t.replies.at(-1)!.messages[0] as { text: string };
  };
  /** One reminder tick at 08:00 Bangkok on `day`; returns the Item ids it decided on. */
  const remindOn = async (t: ReturnType<typeof setup>, day: string) => {
    const tickNow = new Date(`${day}T01:00:00Z`);
    await remindTick({
      db,
      ...photoDeps,
      line: { pushMessage: async () => ({ sentMessages: [] }) } as never,
      now: () => tickNow,
    });
    return (await db.reminder.findFirstOrThrow({ where: { date: new Date(`${day}T00:00:00Z`) } })).itemIds;
  };

  test("snooze sets the snooze date; the Item stays out of reminders until that day, then comes back", async () => {
    const { t, text, byName } = await typed(picking("snooze_reminder", "ชีส", "2026-11-02"), "เลื่อนเตือนชีส 2 วัน");
    const cheese = byName("ชีส");
    expect(text).toBe(copy.snoozedUntil("ชีส", "2 พ.ย. 69"));
    expect(cheese.snoozeUntil).toEqual(new Date("2026-11-02T00:00:00Z"));
    expect(await remindOn(t, "2026-11-01")).not.toContain(cheese.id);
    expect(await remindOn(t, "2026-11-02")).toContain(cheese.id);
  });

  test("snooze with several matches asks which one; the picks carry the date; repeats are no-ops", async () => {
    const { t, message, byName } = await typed(picking("snooze_reminder", "นม", "2026-11-03"), "เลื่อนเตือนนม 3 วัน");
    const [sour, fresh] = [byName("นมเปรี้ยว"), byName("นมสด")];
    const q = message as { text: string; quickReply: { items: { action: { label: string; data: string } }[] } };
    expect(q.text).toBe(copy.whichOne.snooze("นม"));
    expect(q.quickReply.items.map((it) => it.action)).toEqual([
      {
        type: "postback",
        label: "นมเปรี้ยว 30 ต.ค. 69",
        data: `a=snooze&i=${sour.id}&d=2026-11-03`,
        displayText: "นมเปรี้ยว 30 ต.ค. 69",
      },
      {
        type: "postback",
        label: "นมสด 5 พ.ย. 69",
        data: `a=snooze&i=${fresh.id}&d=2026-11-03`,
        displayText: "นมสด 5 พ.ย. 69",
      },
      {
        type: "postback",
        label: copy.allOfThem.snooze,
        data: `a=snooze&i=${sour.id},${fresh.id}&d=2026-11-03`,
        displayText: copy.allOfThem.snooze,
      },
    ] as never);
    expect(sour.snoozeUntil).toBeNull();
    expect((await tap(t, 2, `a=snooze&i=${sour.id},${fresh.id}&d=2026-11-03`)).text).toBe(
      copy.snoozedUntil("นมเปรี้ยว และ นมสด", "3 พ.ย. 69"),
    );
    expect(await db.item.count({ where: { snoozeUntil: new Date("2026-11-03T00:00:00Z") } })).toBe(2);
    expect((await tap(t, 3, `a=snooze&i=${sour.id}&d=2026-11-03`)).text).toBe(copy.noop);
  });

  test("set date takes a Buddhist Era year, sets the Reminder Date and clears a snooze; a repeat is a no-op", async () => {
    const { t, byName } = await typed(picking("snooze_reminder", "ชีส", "2026-11-02"), "เลื่อนเตือนชีส 2 วัน");
    const cheese = byName("ชีส");
    expect((await tap(t, 2, `a=expiry&i=${cheese.id}&d=2569-11-12`)).text).toBe(copy.expirySet("ชีส", "12 พ.ย. 69"));
    expect(await db.item.findUniqueOrThrow({ where: { id: cheese.id } })).toMatchObject({
      reminderDate: new Date("2026-11-12T00:00:00Z"),
      snoozeUntil: null,
      reminderSource: "user",
      dateEdited: true,
    });
    expect((await tap(t, 3, `a=expiry&i=${cheese.id}&d=2026-11-12`)).text).toBe(copy.noop);
    expect((await tap(t, 4, `a=expiry&i=${cheese.id}&d=2026-13-40`)).text).toBe(copy.noop);
  });

  test("a typed date on one match is set right away", async () => {
    const { text, byName } = await typed(picking("set_expiry", "ไข่", "2570-01-05"), "ไข่หมดอายุ 5 ม.ค. 70");
    expect(text).toBe(copy.expirySet("ไข่ไก่", "5 ม.ค. 70"));
    expect(byName("ไข่ไก่").reminderDate).toEqual(new Date("2027-01-05T00:00:00Z"));
  });

  test("settings reply old versus new with a confirm button; nothing changes until it is tapped", async () => {
    const settings =
      (advance_days: number | null, remind_at: string | null): CommandParser =>
      async () => ({ tool: "update_settings", advance_days, remind_at });
    const profile = () => db.profile.findFirstOrThrow({ select: { advanceDays: true, remindAt: true } });
    const { t, message } = await typed(settings(5, "07:00"), "เตือนล่วงหน้า 5 วัน ตอน 7 โมงเช้า");
    const flex = message as messagingApi.FlexMessage;
    const bubble = flex.contents as messagingApi.FlexBubble;
    const body = bubble.body!.contents.map((c) => (c as { text: string }).text);
    expect(body).toEqual([copy.settingsAsk, "เตือนล่วงหน้า: 3 วัน → 5 วัน", "เวลาเตือน: 08:00 น. → 07:00 น."]);
    expect((bubble.footer!.contents[0] as messagingApi.FlexButton).action).toEqual({
      type: "postback",
      label: copy.confirm,
      data: "a=settings&n=5&t=07:00",
      displayText: copy.confirm,
    });
    expect(await profile()).toEqual({ advanceDays: 3, remindAt: "08:00" });

    expect((await tap(t, 2, "a=settings&n=5&t=07:00")).text).toBe(
      copy.settingsSaved(["เตือนล่วงหน้า: 5 วัน", "เวลาเตือน: 07:00 น."]),
    );
    expect(await profile()).toEqual({ advanceDays: 5, remindAt: "07:00" });
    expect((await tap(t, 3, "a=settings&n=5&t=07:00")).text).toBe(copy.noop);
    expect((await tap(t, 4, "a=settings&t=25:00")).text).toBe(copy.noop);
  });

  test("a settings change to the values already set says so, with no button", async () => {
    const { text } = await typed(
      async () => ({ tool: "update_settings", advance_days: 3, remind_at: null }),
      "เตือน 3 วัน",
    );
    expect(text).toBe(copy.settingsSame);
  });
});

describe("Delete all my data", () => {
  const code = "8859542702970";
  const say = (t: ReturnType<typeof setup>, n: number, text: string, userId = "U1234abcd") =>
    send(t.app, {
      ...textEvent.events[0],
      source: { type: "user", userId },
      replyToken: `del-${n}`,
      message: { id: `del${n}`, type: "text", text, quoteToken: "q" },
    });
  const last = (t: ReturnType<typeof setup>) => t.replies.at(-1)!.messages[0] as messagingApi.Message;
  const rows = (userId: string) =>
    Promise.all([
      db.user.count({ where: { id: userId } }),
      db.account.count({ where: { userId } }),
      db.profile.count({ where: { userId } }),
      db.photoBatch.count({ where: { userId } }),
      db.item.count({ where: { userId } }),
      db.barcode.count({ where: { userId } }),
      db.reminder.count({ where: { userId } }),
    ]);

  test("a typed request asks first; confirming deletes every row and object of that User only; a later message starts fresh", async () => {
    const t = setup({
      photos: { m1: jpegs[0]!, m2: await barcodePhoto(code, 2) },
      reader: reading({ name: "น้ำมันปลา", images: [1, 2], barcode: code, exp: "2026-11-01" }),
      parser: async (text) => (text === "ลบข้อมูลทั้งหมด" ? { tool: "delete_all_data" } : { tool: "list_expiring" }),
    });
    await send(t.app, imageEvent(1), imageEvent(2));
    await t.elapse();
    const [user] = await lineUsers();
    const card = t.replies[0]!.messages[0] as unknown as { contents: { contents: { hero: { url: string } }[] } };
    const hero = new URL(card.contents.contents[0]!.hero.url).pathname;
    expect((await t.app.request(hero)).status).toBe(200);
    await remindTick({
      db,
      ...photoDeps,
      line: { pushMessage: async () => ({ sentMessages: [] }) } as never,
      now: () => now,
    });
    // Another User, whose rows and photos must survive.
    await say(t, 0, "สวัสดี", "U9999");
    const other = (await lineUsers()).find((u) => u.accounts[0]!.accountId === "U9999")!;
    t.stored.set(`originals/${other.id}/b/1.jpg`, jpegs[0]);
    const mine = [...t.stored.keys()].filter((k) => k.includes(user!.id));
    expect(mine).toHaveLength(3); // 2 originals + 1 thumbnail
    expect(await rows(user!.id)).toEqual([1, 1, 1, 1, 1, 1, 1]);

    await say(t, 1, "ลบข้อมูลทั้งหมด");
    const bubble = (last(t) as messagingApi.FlexMessage).contents as messagingApi.FlexBubble;
    expect(bubble.body!.contents.map((c) => (c as { text: string }).text)).toEqual([copy.deleteAsk, copy.deleteWhat]);
    expect((bubble.footer!.contents[0] as messagingApi.FlexButton).action).toEqual({
      type: "postback",
      label: copy.deleteConfirm,
      data: `a=delete_all&u=${user!.id}`,
      displayText: copy.deleteConfirm,
    });
    expect(t.deleted).toEqual([]); // nothing deleted before the tap
    expect(await rows(user!.id)).toEqual([1, 1, 1, 1, 1, 1, 1]);

    // Another LINE user can't use this card.
    await send(t.app, postbackEvent(2, `a=delete_all&u=${user!.id}`, undefined, "U9999"));
    expect((last(t) as { text: string }).text).toBe(copy.noop);
    expect(t.deleted).toEqual([]);

    await send(t.app, postbackEvent(3, `a=delete_all&u=${user!.id}`));
    expect((last(t) as { text: string }).text).toBe(copy.deletedAll);
    expect(t.deleted.toSorted()).toEqual(mine.toSorted());
    expect((await t.app.request(hero)).status).toBe(404); // the thumbnail went with the rest
    expect(await rows(user!.id)).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(await rows(other.id)).toEqual([1, 1, 1, 0, 0, 0, 0]);
    expect(t.stored.has(`originals/${other.id}/b/1.jpg`)).toBe(true);

    // A later message from the same LINE user gets a fresh User (as on follow); the old card stays harmless.
    await say(t, 4, "มีอะไรใกล้หมดอายุบ้าง");
    expect((last(t) as { text: string }).text).toBe(copy.nothingExpiring);
    const fresh = (await lineUsers()).find((u) => u.accounts[0]!.accountId === "U1234abcd")!;
    expect(fresh.id).not.toBe(user!.id);
    expect(fresh.profile).toMatchObject({ advanceDays: 3, remindAt: "08:00", blockedAt: null });
    await send(t.app, postbackEvent(5, `a=delete_all&u=${user!.id}`));
    expect((last(t) as { text: string }).text).toBe(copy.noop);
    expect(await db.user.count({ where: { id: fresh.id } })).toBe(1);
  });
});

describe("Review log (photos where the date was missed)", () => {
  test("a no-date or unlabeled-date Item keeps read_flags and its photos; a date fix leaves read_flags; export fills the User's date once; delete-all removes the photos", async () => {
    const sauce = { name: "ซอส", images: [2], raw_text: "" };
    const tea = { name: "ชา", images: [3], unlabeled_dates: ["2027-01-06"], raw_text: "06.01.2027" };
    const t = setup({ photos, reader: reading({ name: "นมสด", images: [1], exp: "2026-11-05" }, sauce, tea) });
    await send(t.app, imageEvent(1), imageEvent(2), imageEvent(3));
    await t.elapse();
    const [user] = await lineUsers();
    const batch = (await db.photoBatch.findFirst({ include: { items: true } }))!;
    const item = (name: string) => batch.items.find((it) => it.name === name)!;
    const prefix = `review/${user!.id}/${batch.id}/`;

    expect([item("นมสด"), item("ซอส"), item("ชา")].map((it) => [it.readFlags, it.promptVersion])).toEqual([
      [[], "v8"],
      [["no_reminder_date"], "v8"],
      [["unlabeled_date"], "v8"],
    ]);
    expect([...t.stored.keys()].filter((k) => k.startsWith("review/")).toSorted()).toEqual([
      `${prefix}2.jpg`,
      `${prefix}3.jpg`,
    ]);
    expect(t.stored.get(`${prefix}2.jpg`)).toEqual(jpegs[1]);

    await send(t.app, postbackEvent(1, `a=date&i=${item("ซอส").id}`, { date: "2026-11-20" }));
    const fixed = (await db.item.findUnique({ where: { id: item("ซอส").id } }))!;
    expect([fixed.flags, fixed.readFlags]).toEqual([[], ["no_reminder_date"]]);

    const fixtures = await mkdtemp(join(tmpdir(), "review-"));
    const storage = { file: (k: string) => ({ arrayBuffer: async () => t.stored.get(k) }) } as never;
    expect(await exportReview(db, storage, fixtures)).toEqual(["review-2026-10-31-1"]);
    const dir = join(fixtures, "review-2026-10-31-1");
    expect((await readdir(dir)).toSorted()).toEqual(["01.jpg", "02.jpg", "expected.draft.json", "items.json"]);
    expect(await Bun.file(join(dir, "expected.draft.json")).json()).toMatchObject({
      items: [
        { name: "ซอส", images: [1], reminder_date: "2026-11-20" },
        { name: "ชา", images: [2], reminder_date: null },
      ],
    });
    expect(await exportReview(db, storage, fixtures)).toEqual([]);
    await rm(fixtures, { recursive: true });

    await send(t.app, postbackEvent(2, `a=delete_all&u=${user!.id}`));
    expect([...t.stored.keys()].filter((k) => k.startsWith("review/"))).toEqual([]);
  });
});
