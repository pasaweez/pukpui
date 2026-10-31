import { validateSignature, type webhook } from "@line/bot-sdk";
import { Hono } from "hono";
import type { Deps } from "../app";
import { copy } from "../copy";

export const lineWebhook = (deps: Deps) =>
  new Hono().post("/", async (c) => {
    const body = await c.req.text();
    const signature = c.req.header("x-line-signature");
    if (!signature || !validateSignature(body, deps.channelSecret, signature)) {
      return c.text("bad signature", 401);
    }
    const { events } = JSON.parse(body) as webhook.CallbackRequest;
    for (const event of events) {
      if (event.type === "message" && event.message.type === "text" && event.replyToken) {
        await deps.line.replyMessage({
          replyToken: event.replyToken,
          messages: [{ type: "text", text: copy.placeholder }],
        });
      }
    }
    return c.text("ok");
  });
