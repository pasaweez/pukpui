import type { LineBotClient } from "@line/bot-sdk";
import { Hono } from "hono";
import type { Auth } from "./auth";
import type { Db } from "./db";
import { lineWebhook } from "./line/webhook";

export type LineClient = Pick<LineBotClient, "replyMessage">;

export type Deps = {
  channelSecret: string;
  line: LineClient;
  now: () => Date;
  db: Db;
  auth: Auth;
};

export const createApp = (deps: Deps) =>
  new Hono()
    .on(["GET", "POST"], "/api/auth/*", (c) => deps.auth.handler(c.req.raw))
    .route("/webhook/line", lineWebhook(deps));

export type AppType = ReturnType<typeof createApp>;
