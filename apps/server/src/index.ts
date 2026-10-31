import { LineBotClient } from "@line/bot-sdk";
import { createApp } from "./app";
import { createAuth } from "./auth";
import { createDb } from "./db";
import { parseEnv } from "./env";

let env: ReturnType<typeof parseEnv>;
try {
  env = parseEnv(process.env);
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}

const db = createDb(env.DATABASE_URL);
const app = createApp({
  channelSecret: env.LINE_CHANNEL_SECRET,
  line: LineBotClient.fromChannelAccessToken({ channelAccessToken: env.LINE_CHANNEL_ACCESS_TOKEN }),
  now: () => new Date(),
  db,
  auth: createAuth(db, { secret: env.BETTER_AUTH_SECRET, baseURL: env.BETTER_AUTH_URL }),
});

console.log(`pukpui server on :${env.PORT}`);
export default { port: env.PORT, fetch: app.fetch };
