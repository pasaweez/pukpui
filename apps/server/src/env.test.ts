import { expect, test } from "bun:test";
import { parseEnv } from "./env";

const full = {
  LINE_CHANNEL_SECRET: "s",
  LINE_CHANNEL_ACCESS_TOKEN: "t",
  DATABASE_URL: "postgres://x",
  BETTER_AUTH_SECRET: "b",
  BETTER_AUTH_URL: "http://localhost:3000",
  PUBLIC_URL: "https://pukpui.example",
  ANTHROPIC_API_KEY: "a",
  S3_ENDPOINT: "http://localhost:9000",
  S3_ACCESS_KEY_ID: "k",
  S3_SECRET_ACCESS_KEY: "s",
  S3_BUCKET: "photos",
};

test("names the missing variable", () => {
  expect(() => parseEnv({ ...full, LINE_CHANNEL_ACCESS_TOKEN: undefined })).toThrow("LINE_CHANNEL_ACCESS_TOKEN");
});

test("parses a complete env", () => {
  expect(parseEnv(full)).toEqual({ ...full, PORT: 3000 });
});
