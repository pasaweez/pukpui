import type { LineBotClient } from "@line/bot-sdk";
import { Hono } from "hono";
import { lineWebhook } from "./line/webhook";

export type LineClient = Pick<LineBotClient, "replyMessage">;

export type Deps = {
  channelSecret: string;
  line: LineClient;
  now: () => Date;
};

export const createApp = (deps: Deps) => new Hono().route("/webhook/line", lineWebhook(deps));

export type AppType = ReturnType<typeof createApp>;
