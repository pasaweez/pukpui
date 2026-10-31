import { expect, test } from "bun:test";
import { parseEnv } from "./env";

test("names the missing variable", () => {
  expect(() => parseEnv({ LINE_CHANNEL_SECRET: "s" })).toThrow("LINE_CHANNEL_ACCESS_TOKEN");
});

test("parses a complete env", () => {
  expect(parseEnv({ LINE_CHANNEL_SECRET: "s", LINE_CHANNEL_ACCESS_TOKEN: "t" })).toEqual({
    LINE_CHANNEL_SECRET: "s",
    LINE_CHANNEL_ACCESS_TOKEN: "t",
    PORT: 3000,
  });
});
