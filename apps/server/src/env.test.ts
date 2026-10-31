import { expect, test } from "bun:test";
import { parseEnv } from "./env";

const full = {
  LINE_CHANNEL_SECRET: "s",
  LINE_CHANNEL_ACCESS_TOKEN: "t",
  DATABASE_URL: "postgres://x",
  BETTER_AUTH_SECRET: "b",
  BETTER_AUTH_URL: "http://localhost:3000",
};

test("names the missing variable", () => {
  expect(() => parseEnv({ ...full, LINE_CHANNEL_ACCESS_TOKEN: undefined })).toThrow("LINE_CHANNEL_ACCESS_TOKEN");
});

test("parses a complete env", () => {
  expect(parseEnv(full)).toEqual({ ...full, PORT: 3000 });
});
