import { LineBotClient } from "@line/bot-sdk";
import { createApp } from "./app";
import { createAuth } from "./auth";
import { createDb } from "./db";
import { parseEnv } from "./env";
import { createLabelReader } from "./label-reader/read";
import { remindTick } from "./reminders/tick";
import { createEstimator } from "./label-reader/shelf-life";
import { createCommandParser } from "./line/commands";
import { createStorage } from "./storage";

let env: ReturnType<typeof parseEnv>;
try {
  env = parseEnv(process.env);
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}

const db = createDb(env.DATABASE_URL);
const line = LineBotClient.fromChannelAccessToken({ channelAccessToken: env.LINE_CHANNEL_ACCESS_TOKEN });
const now = () => new Date();
const app = createApp({
  channelSecret: env.LINE_CHANNEL_SECRET,
  line,
  now,
  schedule: (fn, ms) => {
    const t = setTimeout(fn, ms);
    return () => clearTimeout(t);
  },
  db,
  auth: createAuth(db, { secret: env.BETTER_AUTH_SECRET, baseURL: env.BETTER_AUTH_URL }),
  publicUrl: env.PUBLIC_URL,
  // Photo URL tokens reuse the auth secret (HMAC domain-separated in photos.ts).
  photoSecret: env.BETTER_AUTH_SECRET,
  storage: createStorage({
    endpoint: env.S3_ENDPOINT,
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    bucket: env.S3_BUCKET,
  }),
  labelReader: createLabelReader(env.ANTHROPIC_API_KEY),
  estimator: createEstimator(env.ANTHROPIC_API_KEY),
  commandParser: createCommandParser(env.ANTHROPIC_API_KEY),
});

// Daily reminders: single instance assumed (conventions.md); the reminders unique key guards restarts.
setInterval(
  () =>
    void remindTick({ db, line, now, publicUrl: env.PUBLIC_URL, photoSecret: env.BETTER_AUTH_SECRET }).catch(
      console.error,
    ),
  60_000,
);

console.log(`pukpui server on :${env.PORT}`);
export default { port: env.PORT, fetch: app.fetch };
