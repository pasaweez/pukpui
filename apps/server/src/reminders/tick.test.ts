import { afterAll, beforeEach, expect, test } from "bun:test";
import type { messagingApi } from "@line/bot-sdk";
import type { LineClient } from "../app";
import { copy } from "../copy";
import { span } from "../dates";
import { createDb } from "../db";
import { remindTick } from "./tick";

// Never read DATABASE_URL here: the root .env (dev DB) may be loaded into the test process.
const db = createDb("postgres://pukpui:pukpui@localhost:5432/pukpui_test");

beforeEach(async () => void (await db.$executeRawUnsafe(`TRUNCATE "user", "verification" CASCADE`)));
afterAll(() => db.$disconnect());

type Push = Parameters<LineClient["pushMessage"]>[0];

/** Runs one tick at `iso` (UTC) against a fake LINE client; returns what was pushed. */
async function tick(iso: string) {
  const pushes: Push[] = [];
  const line = {
    pushMessage: async (req: Push) => {
      pushes.push(req);
      return { sentMessages: [{ id: `msg-${pushes.length}`, quoteToken: "q" }] };
    },
  } as unknown as LineClient;
  await remindTick({ db, line, now: () => new Date(iso), publicUrl: "https://pukpui.test", photoSecret: "s" });
  return pushes;
}

const d = (iso: string) => new Date(`${iso}T00:00:00Z`);

/** A LINE-linked User with a profile and Items (status active unless given). */
async function user(
  lineId: string,
  profile: { remindAt?: string; advanceDays?: number; blockedAt?: Date } = {},
  items: { name: string; reminderDate?: string; snoozeUntil?: string; status?: string }[] = [],
) {
  const u = await db.user.create({
    data: {
      id: lineId,
      name: "",
      email: `${lineId}@line.invalid`,
      accounts: { create: { id: `acc-${lineId}`, providerId: "line", accountId: lineId } },
      profile: { create: profile },
      photoBatches: { create: { id: `b-${lineId}`, photoKeys: [], photoHashes: [] } },
    },
  });
  for (const it of items) {
    await db.item.create({
      data: {
        userId: u.id,
        batchId: `b-${lineId}`,
        name: it.name,
        reminderDate: it.reminderDate ? d(it.reminderDate) : null,
        snoozeUntil: it.snoozeUntil ? d(it.snoozeUntil) : null,
        reminderSource: "exp",
        status: it.status ?? "active",
        rawText: "",
        confidence: "high",
        flags: [],
        notes: [],
      },
    });
  }
  return u;
}

/** Item names in a push, in carousel order. */
const names = (p: Push) =>
  p.messages.flatMap((m) =>
    ((m as messagingApi.FlexMessage).contents as messagingApi.FlexCarousel).contents.map(
      (b) => ((b.body as messagingApi.FlexBox).contents[0] as messagingApi.FlexText).text,
    ),
  );

// 2026-11-01 08:00 Bangkok = 2026-11-01T01:00Z.
const AT_8 = "2026-11-01T01:00:00Z";

test("at the reminder time, one push lists the due Items nearest first; the row stores the items and LINE message id", async () => {
  const u = await user("U1", {}, [
    { name: "ชีส", reminderDate: "2026-11-04" }, // 3 days ahead: in the default window
    { name: "นมสด", reminderDate: "2026-11-02" },
    { name: "เนย", reminderDate: "2026-11-05" }, // 4 days: outside
    { name: "ไข่", reminderDate: "2026-10-30" }, // already past: still listed
    { name: "ขนมปัง", reminderDate: "2026-11-02", status: "consumed" },
    { name: "แยม", reminderDate: "2026-11-02", status: "draft" },
  ]);
  const pushes = await tick(AT_8);
  expect(pushes).toHaveLength(1);
  expect(pushes[0]!.to).toBe("U1");
  expect(names(pushes[0]!)).toEqual(["ไข่", "นมสด", "ชีส"]);

  const bubble = ((pushes[0]!.messages[0] as messagingApi.FlexMessage).contents as messagingApi.FlexCarousel)
    .contents[0]!;
  const actions = (bubble.footer!.contents as messagingApi.FlexButton[]).map((b) => b.action);
  const egg = await db.item.findFirstOrThrow({ where: { name: "ไข่" } });
  expect(actions).toEqual([
    { type: "postback", label: "หมดแล้ว", data: `a=used&i=${egg.id}`, displayText: "ไข่ หมดแล้ว" },
    { type: "postback", label: "เตือนพรุ่งนี้", data: `a=snooze&i=${egg.id}`, displayText: "เตือน ไข่ พรุ่งนี้" },
  ]);

  const rows = await db.reminder.findMany();
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ userId: u.id, date: d("2026-11-01"), lineMessageId: "msg-1" });
  expect(rows[0]!.itemIds).toHaveLength(3);
});

test("a second tick, or a restart, the same day pushes nothing", async () => {
  await user("U1", {}, [{ name: "นมสด", reminderDate: "2026-11-02" }]);
  expect(await tick(AT_8)).toHaveLength(1);
  expect(await tick("2026-11-01T01:01:00Z")).toHaveLength(0);
  expect(await tick("2026-11-01T16:59:00Z")).toHaveLength(0); // 23:59 Bangkok, same day
  expect(await db.reminder.count()).toBe(1);
  // Next Bangkok day (00:00 = 17:00Z) is before 08:00; at 08:00 the Item comes again.
  expect(await tick("2026-11-01T17:00:00Z")).toHaveLength(0);
  expect(await tick("2026-11-02T01:00:00Z")).toHaveLength(1);
});

test("only Users whose own reminder time has passed, and who are not blocked, are pushed", async () => {
  const due = [{ name: "นมสด", reminderDate: "2026-11-02" }];
  await user("Uearly", { remindAt: "07:30" }, due);
  await user("Ulate", { remindAt: "20:00" }, due);
  await user("Ublocked", { blockedAt: new Date("2026-10-20T00:00:00Z") }, due);
  expect((await tick(AT_8)).map((p) => p.to)).toEqual(["Uearly"]);
  expect((await tick("2026-11-01T13:00:00Z")).map((p) => p.to)).toEqual(["Ulate"]);
});

test("nothing due means no push that day, even if an Item becomes due later", async () => {
  await user("U1", { advanceDays: 1 }, [{ name: "นมสด", reminderDate: "2026-11-03" }]);
  expect(await tick(AT_8)).toHaveLength(0);
  await db.item.updateMany({ data: { reminderDate: d("2026-11-01") } });
  expect(await tick("2026-11-01T02:00:00Z")).toHaveLength(0);
  expect(await tick("2026-11-02T01:00:00Z")).toHaveLength(1);
});

test("a snoozed Item is hidden until its snooze date, then comes back", async () => {
  await user("U1", {}, [
    { name: "นมสด", reminderDate: "2026-11-01", snoozeUntil: "2026-11-02" },
    { name: "ชีส", reminderDate: "2026-12-30", snoozeUntil: "2026-11-02" },
  ]);
  expect(await tick(AT_8)).toHaveLength(0);
  const [next] = await tick("2026-11-02T01:00:00Z");
  expect(names(next!)).toEqual(["นมสด", "ชีส"]);
});

test("copy for a past date never calls it safe", async () => {
  await user("U1", {}, [
    { name: "ไข่", reminderDate: "2026-10-30" },
    { name: "นมสด", reminderDate: "2026-11-01" },
    { name: "ชีส", reminderDate: "2026-11-03" },
  ]);
  const [p] = await tick(AT_8);
  const texts = JSON.stringify(p!.messages);
  expect(texts).toContain(copy.daysLeft(span(new Date("2026-11-01"), new Date("2026-10-30"))));
  expect(texts).toContain(copy.daysLeft(span(new Date("2026-11-01"), new Date("2026-11-01"))));
  expect(texts).toContain(copy.daysLeft(span(new Date("2026-11-01"), new Date("2026-11-03"))));
  expect(copy.daysLeft(span(new Date("2026-11-01"), new Date("2026-10-30")))).not.toMatch(/ยังกินได้|ปลอดภัย/);
});
