import { expect, test } from "bun:test";
import { Glob } from "bun";

// Pukpui never uses emoji (README "น้ำเสียงปุกปุย"). Scanning the source covers copy.ts, button labels, altText and the
// Haiku prompts at once, without calling every copy function.
test("no emoji in any server source that builds User-facing text", async () => {
  const hits: string[] = [];
  for await (const path of new Glob("**/*.ts").scan(import.meta.dir)) {
    if (path.endsWith(".test.ts")) continue;
    const lines = (await Bun.file(`${import.meta.dir}/${path}`).text()).split("\n");
    lines.forEach(
      (line, i) => /\p{Extended_Pictographic}/u.test(line) && hits.push(`${path}:${i + 1}: ${line.trim()}`),
    );
  }
  expect(hits).toEqual([]);
});
