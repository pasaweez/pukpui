import { validateSignature, type webhook } from "@line/bot-sdk";
import { Hono } from "hono";
import type { Deps } from "../app";
import { byLineUser } from "../auth";
import { textCommand } from "../commands";
import { copy } from "../copy";
import { cardAction } from "./actions";
import { photoIntake } from "./photo-batch";
import { lineUser } from "./users";

export const lineWebhook = (deps: Deps) => {
  const addPhoto = photoIntake(deps);
  return new Hono().post("/", async (c) => {
    const body = await c.req.text();
    const signature = c.req.header("x-line-signature");
    if (!signature || !validateSignature(body, deps.channelSecret, signature)) {
      return c.text("bad signature", 401);
    }
    const { events } = JSON.parse(body) as webhook.CallbackRequest;
    for (const event of events) {
      const lineUserId = event.source?.type === "user" ? event.source.userId : undefined;
      if (event.type === "follow" && lineUserId) {
        // Reactivate the User linked to this LINE userId, or create it.
        await lineUser(deps, lineUserId);
        await deps.db.profile.updateMany({ where: byLineUser(lineUserId), data: { blockedAt: null } });
        await deps.line.replyMessage({
          replyToken: event.replyToken,
          messages: [{ type: "text", text: copy.greeting }],
        });
      } else if (event.type === "unfollow" && lineUserId) {
        await deps.db.profile.updateMany({ where: byLineUser(lineUserId), data: { blockedAt: deps.now() } });
      } else if (event.type === "message" && event.message.type === "image" && event.replyToken && lineUserId) {
        addPhoto(lineUserId, event.replyToken, event.message);
      } else if (event.type === "postback" && event.replyToken && lineUserId) {
        const reply = await cardAction(deps, lineUserId, event.postback);
        await deps.line.replyMessage({
          replyToken: event.replyToken,
          messages: [typeof reply === "string" ? { type: "text", text: reply } : reply],
        });
      } else if (event.type === "message" && event.message.type === "text" && event.replyToken && lineUserId) {
        const reply = await textCommand(deps, lineUserId, event.message.text);
        await deps.line.replyMessage({
          replyToken: event.replyToken,
          messages: [typeof reply === "string" ? { type: "text", text: reply } : reply],
        });
      }
    }
    return c.text("ok");
  });
};
