import { LineBotClient } from "@line/bot-sdk";
import { createApp } from "./app";
import { parseEnv } from "./env";

let env: ReturnType<typeof parseEnv>;
try {
  env = parseEnv(process.env);
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}

const app = createApp({
  channelSecret: env.LINE_CHANNEL_SECRET,
  line: LineBotClient.fromChannelAccessToken({ channelAccessToken: env.LINE_CHANNEL_ACCESS_TOKEN }),
  now: () => new Date(),
});

console.log(`pukpui server on :${env.PORT}`);
export default { port: env.PORT, fetch: app.fetch };
