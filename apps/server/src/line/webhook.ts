import { type messagingApi, validateSignature, type webhook } from "@line/bot-sdk";
import { Hono } from "hono";
import type { Deps } from "../app";
import { byLineUser } from "../auth";
import { copy } from "../copy";
import { cardAction } from "./actions";
import { textCommand } from "./commands";
import { photoIntake } from "./photo-batch";
import { lineUser } from "./users";

export const lineWebhook = (deps: Deps) => {
  const addPhoto = photoIntake(deps);
  const reply = (replyToken: string, r: string | messagingApi.Message | messagingApi.Message[]) =>
    deps.line.replyMessage({ replyToken, messages: typeof r === "string" ? [{ type: "text", text: r }] : [r].flat() });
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
        await reply(event.replyToken, copy.greeting);
      } else if (event.type === "unfollow" && lineUserId) {
        await deps.db.profile.updateMany({ where: byLineUser(lineUserId), data: { blockedAt: deps.now() } });
      } else if (event.type === "message" && event.message.type === "image" && event.replyToken && lineUserId) {
        addPhoto(lineUserId, event.replyToken, event.message);
      } else if (event.type === "postback" && event.replyToken && lineUserId) {
        await reply(event.replyToken, await cardAction(deps, lineUserId, event.postback));
      } else if (event.type === "message" && event.message.type === "text" && event.replyToken && lineUserId) {
        await reply(event.replyToken, await textCommand(deps, lineUserId, event.message.text));
      }
    }
    return c.text("ok");
  });
};
