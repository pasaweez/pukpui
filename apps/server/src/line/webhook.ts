import { validateSignature, type webhook } from "@line/bot-sdk";
import { Hono } from "hono";
import type { Deps } from "../app";
import { byLineUser, lineEmail } from "../auth";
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
      const lineUserId = event.source?.type === "user" ? event.source.userId : undefined;
      if (event.type === "follow" && lineUserId) {
        await follow(deps, lineUserId);
        await deps.line.replyMessage({
          replyToken: event.replyToken,
          messages: [{ type: "text", text: copy.greeting }],
        });
      } else if (event.type === "unfollow" && lineUserId) {
        await deps.db.profile.updateMany({ where: byLineUser(lineUserId), data: { blockedAt: deps.now() } });
      } else if (event.type === "message" && event.message.type === "text" && event.replyToken) {
        await deps.line.replyMessage({
          replyToken: event.replyToken,
          messages: [{ type: "text", text: copy.placeholder }],
        });
      }
    }
    return c.text("ok");
  });

// Reactivate the User linked to this LINE userId, or create it (user + LINE account; the auth hook adds the profile).
async function follow(deps: Deps, lineUserId: string) {
  const { count } = await deps.db.profile.updateMany({ where: byLineUser(lineUserId), data: { blockedAt: null } });
  if (count) return;
  const { internalAdapter } = await deps.auth.$context;
  await internalAdapter.createOAuthUser(
    { name: "", email: lineEmail(lineUserId), emailVerified: false },
    { providerId: "line", accountId: lineUserId },
  );
}
