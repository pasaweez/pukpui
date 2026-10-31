import { describe, expect, test } from "bun:test";
import { createHmac } from "node:crypto";
import { createApp, type LineClient } from "../app";
import { copy } from "../copy";

const secret = "test-channel-secret";

function setup() {
  const replies: Parameters<LineClient["replyMessage"]>[0][] = [];
  const line: LineClient = {
    replyMessage: async (req) => {
      replies.push(req);
      return { sentMessages: [] };
    },
  };
  const app = createApp({ channelSecret: secret, line, now: () => new Date("2026-10-31T01:00:00Z") });
  return { app, replies };
}

const sign = (body: string) => createHmac("sha256", secret).update(body).digest("base64");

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

const post = (app: ReturnType<typeof createApp>, body: string, signature?: string) =>
  app.request("/webhook/line", {
    method: "POST",
    headers: signature ? { "x-line-signature": signature } : {},
    body,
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
