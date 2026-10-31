import type { LineBotClient } from "@line/bot-sdk";
import { Hono } from "hono";
import type { Auth } from "./auth";
import type { Db } from "./db";
import type { LabelReader } from "./label-reader/read";
import type { Estimator } from "./label-reader/shelf-life";
import type { CommandParser } from "./line/commands";
import { lineWebhook } from "./line/webhook";
import { photoRoute } from "./photos";
import type { Storage } from "./storage";

export type LineClient = Pick<
  LineBotClient,
  "replyMessage" | "pushMessage" | "showLoadingAnimation" | "getMessageContent"
>;

/** Runs `fn` after `ms`; returns a cancel function. Tests pass a fake that runs on demand. */
export type Schedule = (fn: () => Promise<void>, ms: number) => () => void;

export type Deps = {
  channelSecret: string;
  line: LineClient;
  now: () => Date;
  schedule: Schedule;
  db: Db;
  auth: Auth;
  storage: Storage;
  /** HTTPS origin LINE fetches card photos from (dev: Funnel, prod: tunnel), no trailing slash. */
  publicUrl: string;
  photoSecret: string;
  labelReader: LabelReader;
  estimator: Estimator;
  commandParser: CommandParser;
};

export const createApp = (deps: Deps) =>
  new Hono()
    // Compose health check (not routed through the tunnel).
    .get("/health", (c) => c.text("ok"))
    .on(["GET", "POST"], "/api/auth/*", (c) => deps.auth.handler(c.req.raw))
    .route("/api/photos", photoRoute(deps))
    .route("/webhook/line", lineWebhook(deps));

export type AppType = ReturnType<typeof createApp>;
