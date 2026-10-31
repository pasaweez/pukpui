import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { createHmac } from "node:crypto";
import { createApp, type LineClient } from "../app";
import { createAuth } from "../auth";
import { copy } from "../copy";
import { createDb } from "../db";

// Never read DATABASE_URL here: the root .env (dev DB) may be loaded into the test process.
const db = createDb("postgres://pukpui:pukpui@localhost:5432/pukpui_test");
const auth = createAuth(db, { secret: "test-secret-test-secret-test-secret", baseURL: "http://localhost:3000" });
const secret = "test-channel-secret";
const now = new Date("2026-10-31T01:00:00Z");

beforeEach(async () => {
  await db.$executeRawUnsafe(`TRUNCATE "user", "verification" CASCADE`);
});
afterAll(() => db.$disconnect());

function setup() {
  const replies: Parameters<LineClient["replyMessage"]>[0][] = [];
  const line: LineClient = {
    replyMessage: async (req) => {
      replies.push(req);
      return { sentMessages: [] };
    },
  };
  const app = createApp({ channelSecret: secret, line, now: () => now, db, auth });
  return { app, replies };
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
    expect(replies).toEqual([{ replyToken: "reply-1", messages: [{ type: "text", text: copy.placeholder }] }]);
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
