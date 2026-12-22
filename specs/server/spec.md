# LINE bot server (MVP chat loop)

Status: ready-for-agent

Conventions, layout and tooling decisions: `conventions.md` (same folder). ADRs: `docs/adr/0001`, `docs/adr/0002`. Glossary: `CONTEXT.md`. Product source: `docs/prd.pdf`, `README.md`, `docs/line-oa-mockup.html`.

## Problem Statement

A User forgets when each kitchen Item expires and finds it again only after it has gone bad. Expiry apps fail because they make the User type every Item in by hand. The label reader (spike) shows Pukpui can read Reminder Dates from photos, but there is no running service that a User can actually send photos to and get reminded by.

## Solution

A server behind the Pukpui LINE OA that runs the whole save-and-remind loop inside the chat:

- The User sends label photos with no command first.
- Pukpui groups and reads them, remembers every Item right away, and answers with one saved card that Flags anything it is unsure of.
- The User fixes a date or removes an Item from the card afterwards if needed (ticket 17: no Save all step).
- Every day at the User's chosen time, Pukpui sends one message listing the Items whose Reminder Date is close, with buttons to mark them used up or to snooze.
- The User can also just type: "ขนมปังกินหมดแล้ว", "มีอะไรใกล้หมดบ้าง", "เตือนล่วงหน้า 5 วัน".

Every reply uses a reply token; push is used only for the one daily reminder per User.

## User Stories

### Saving Items from photos

1. As a User, I want to send label photos without typing anything first, so that saving takes as little effort as possible.
2. As a User, I want to send front and back photos of several Items in one go, in any order, so that I can photograph my shopping straight out of the bag.
3. As a User, I want Pukpui to know when I've finished sending a Photo Batch, so that it answers once instead of once per photo.
4. As a User, I want Pukpui to show that it is working while it reads, so that I don't think my photos were lost.
5. As a User, I want duplicate photos ignored, so that one Item isn't saved twice.
6. As a User, I want one saved card per Photo Batch listing every Item with its name and Reminder Date, so that I can check everything at a glance.
7. As a User, I want an Item Flagged when Pukpui is unsure (low confidence, date more than one year in the past or more than three years ahead, date guessed from an unmarked date), so that I check exactly the Items that need it.
8. As a User, I want month-and-year-only labels set to the last day of that month with a note saying so, so that I know the date was filled in.
9. As a User, I want Buddhist Era years read correctly, so that Thai labels work.
10. As a User, I want the Items remembered as soon as Pukpui reads them, so that the usual case takes no action at all (ticket 17; was "save the whole card with one tap").
11. As a User, I want to change one Item's date from the card using a date picker, so that I can fix a misread without leaving the chat.
12. As a User, I want to remove an Item from the card, so that wrong or unwanted Items don't stay on my list.
13. As a User, I want tapping a button on an old card to do nothing harmful, so that I can't save or delete twice by accident.
14. As a User, I want Pukpui to ask me for a close-up when it couldn't read a date, so that I can retry with a better photo.

### Items with no printed date

15. As a User, I want to pick a date from a calendar when the label has no date, so that I can still track the Item.
16. As a User, I want to type a date in the chat ("หมด 12 พ.ย."), so that I don't have to use the picker.
17. As a User, I want Pukpui to suggest how long fresh food keeps (e.g. raw chicken in the fridge), so that I get a reminder even for unlabelled food.
18. As a User, I want an estimated Reminder Date always marked as an estimate, so that I know Pukpui guessed it.

### Repeat purchases

19. As a User, I want Pukpui to remember a product by its barcode, so that next time I only need to photograph the back.
20. As a User, I want the remembered product name and front thumbnail reused, so that repeat Items look the same in my list.

### Daily reminder

21. As a User, I want one reminder message per day, at the time I chose, so that I'm not spammed.
22. As a User, I want it to list every Item whose Reminder Date falls within my advance-notice window (default 3 days), so that I can plan around them.
23. As a User, I want each Item in the reminder as a card in a horizontal carousel with "หมดแล้ว" and "เตือนพรุ่งนี้" buttons, so that I can act on it with one tap.
24. As a User, I want no message on days when nothing is close to its Reminder Date, so that every reminder means something.
25. As a User, I want reminder wording never to say an Item past its date is still safe, so that Pukpui doesn't make food-safety calls for me.
26. As a User, I want an undo after marking an Item used up, so that a mis-tap is easy to fix.
27. As a User, I want a snoozed Item to come back on the day I snoozed it to, so that I'm reminded again.

### Talking to Pukpui

28. As a User, I want to type that I used something up ("นมหมดแล้ว"), so that Pukpui removes it without me finding the card.
29. As a User, I want Pukpui to ask me which one when several Items match, with quick-reply buttons and an "all of them" option, so that the right Items are removed.
30. As a User, I want Pukpui to tell me when no Item matches what I typed, so that I know nothing changed.
31. As a User, I want to ask what's expiring soon ("มีอะไรใกล้หมดบ้าง"), so that I can plan meals; answered as the Items due within 7 days, nearest first.
32. As a User, I want to snooze an Item by typing ("เลื่อนเตือนนม 2 วัน"), so that I don't need the card.
33. As a User, I want to set or fix an Item's date by typing, so that I can correct mistakes in plain language.
34. As a User, I want to change my advance-notice days and reminder time by typing, shown as old value versus new value before it saves, so that I don't change settings by accident.
35. As a User, I want all replies in Pukpui's voice (cute, friendly, at most one emoji), so that the bot feels like a friend.

### Account and data

36. As a User, I want to start using Pukpui just by adding the OA as a friend, so that there is no sign-up step.
37. As a User, I want a greeting that tells me to just send photos, so that I know how to start.
38. As a User, I want to delete all my data, so that I can leave cleanly.
39. As a User, I want the original label photos deleted after 30 days, so that my photos aren't kept forever.
40. As a User, I want blocking the OA to stop reminders, so that I don't use up push quota while gone.

### Operator

41. As an Operator, I want the server to refuse to start when a config value is missing and say which one, so that misconfiguration is obvious.
42. As an Operator, I want webhook requests with a bad signature rejected, so that only LINE can drive the bot.
43. As an Operator, I want the whole stack (server, Postgres, MinIO, tunnel) started by one Compose command, so that deploying on the home machine is simple.
44. As an Operator, I want database migrations applied automatically when the server starts, so that a deploy can't run against an old schema.
45. As an Operator, I want the raw label text and confidence stored with each Item, so that I can investigate misreads and build future test sets.
46. As an Operator, I want each label-reading call's token usage logged, so that I can see real cost per User.
47. As an Operator, I want a restart never to cause a second reminder push on the same day, so that quota and Users are respected.

## Implementation Decisions

**Modules** (feature folders inside the server app; see `conventions.md`):

- **App factory.**
  - Builds the Hono app from its dependencies: LINE client, label reader, command parser, clock, DB and storage.
  - Production wires the real ones; tests pass fakes.
  - This is the only seam the tests rely on.
- **LINE module.**
  - Verifies the webhook signature with the channel secret.
  - Dispatches follow, unfollow, image, text and postback events.
  - Sends replies (reply token first, push only from the reminder tick) and shows the loading animation while a Photo Batch is being read.
- **Photo Batch intake.**
  - Collects image events per User.
  - Closes the batch 3 seconds after the last photo, or 3 seconds after an image set's total is reached (so back-to-back image sets merge into one batch).
  - Stores originals in MinIO and drops exact duplicates by content hash.
  - Reads barcodes with a library (zxing-wasm, as in the spike), then calls the label reader once per batch.
  - Uses the reply token of the last event in the batch.
- **Label reader.**
  - Copied from the spike: Sonnet 5.5, effort low, 1024 px long edge, JPEG q85, prompt v4.
  - Image resizing moves to `sharp`.
  - Input is the batch's photos plus barcodes. Output is Items with photo ids, name, barcode, MFG/EXP/BBF/Shelf Life, raw text, confidence, Reminder Date and Flags.
  - New range-check Flags from the PRD: date more than 1 year past or more than 3 years ahead.
  - Month-year-only dates resolve to the last day of the month and carry a note.
- **Saved card** (was the confirmation card; ticket 17).
  - A Flex carousel with one bubble per Item, then one line saying how many were remembered and that any bubble can be fixed.
  - Items are saved (active, batch "saved") at read time; there is no Save all. Old cards' Save all taps get the no-op reply.
  - Per-Item fix actions: datetime picker (sets the Reminder Date like the typed set-date command: source "user", Flags cleared, dateEdited) and remove.
  - Postbacks carry the Item id and are idempotent (acting on a removed Item, or setting the same date again, is a no-op reply).
  - Photos sent one by one: a batch joins the User's latest batch read < 5 minutes ago while none of its Items was removed, used up or re-dated; merging replaces those Items. Otherwise it is a new batch.
  - A batch whose photos all belong to active Items is not read again.
- **Fresh-food estimate.**
  - Looks the product up in the researched table (`docs/research/fresh-food-shelf-life.md`, loaded as seed data) first.
  - If it isn't there, asks Haiku 5.5 for days-in-fridge plus a confidence, and saves the answer into the table.
  - Estimated dates are always Flagged.
- **Barcode memory.**
  - Saves barcode → product name + front thumbnail when the batch is read (a merge drops the replaced Items' entries).
  - A later batch whose barcode is known skips needing a front photo.
- **Command parser.**
  - Haiku 5.5 with tool use: `consume_item`, `snooze_reminder`, `set_expiry`, `update_settings`, `list_expiring`, `ask_clarify`.
  - Input is the User's text plus a compact list of their active Items.
  - Exactly one tool call comes back. The server executes it deterministically and replies from templates.
  - The only model-written wording is `ask_clarify`'s question.
- **Reminders.**
  - A tick every minute, in process.
  - Selects Users whose reminder time (Asia/Bangkok) has passed today, who are not blocked, and who have no reminder row for today.
  - Collects their active Items with Reminder Date (or snooze date) within the advance window, and pushes one carousel.
  - Records a reminder row with a unique (User, date) constraint, written before the push so a crash can't double-send.
  - Stores the LINE message id for future quote replies.
- **Copy.** All User-facing Thai text lives in one module of message templates following the README voice rules.
- **Auth/profile.**
  - Per ADR 0002.
  - A follow event creates (or reactivates) the User through Better Auth's internal API, with a LINE-linked account and a profile row (role `user`, advance days 3, reminder time default 08:00).
  - Unfollow marks the profile blocked.
- **Data deletion.**
  - Deleting the User cascades all rows.
  - MinIO objects under the User's prefix are deleted explicitly.
  - Originals also expire through a 30-day bucket lifecycle rule.
- **Review log (ticket 18).**
  - Privacy: photos of Items whose date Pukpui could not find or label (Flag `no_reminder_date` or `unlabeled_date`) are kept for tuning the label-reader prompt until the User deletes their data. Only the Operator can reach them (MinIO credentials); nothing is public.
  - The case lives in Postgres: `items.read_flags` (Flags at read time; a date fix clears `flags`, not this), `prompt_version`, `raw_text`, date fields, `images`; the User's fix is `reminder_date` with `reminder_source = "user"`.
  - MinIO `review/<userId>/<batchId>/<imageId>.jpg`: those Items' photos only, because `originals/` expires after 30 days. A merged batch deletes the old batch's review photos (the re-read copies its own). Delete-all removes `review/<userId>/`.
  - Estimated Items (fresh food, no printed date) lose `no_reminder_date`, so they are not logged.

**Schema** (Prisma; Better Auth tables untouched):

- profiles(user_id PK/FK, role, advance_days, remind_at, blocked_at)
- photo_batches(id, user_id, status, photo keys, created_at)
- items:
  - Columns: id, user_id, batch_id, name, barcode, date fields (mfg, exp, bbf, shelf life), reminder_date, reminder_source, raw_text, confidence, flags, read_flags (Flags at read time, never changed; ticket 18), prompt_version, status (draft / active / consumed / removed), snooze_until, created_at.
  - Keep each label date field separate as read, so a corrected Reminder Date can be traced.
- barcodes(code PK, name, thumb_key)
- reminders(id, user_id, date, item_ids, line_message_id; unique(user_id, date))
- shelf_life(name, category, fridge_days, source)

**Routes:**

- `/webhook/line`
- `/api/auth/*`, mounted now so LIFF can use it later
- A health check for Compose

**Dev environment:**

- The Pukpui [dev] OA (`@147mgygl`).
- The webhook reaches the dev machine through a Tailscale Funnel public URL.
- Secrets live in a root `.env`, never committed. `.env.example` is committed.

## Testing Decisions

**What a good test is:**

- Drive the app the way LINE does: a signed webhook POST through Hono's `app.request()`.
- Assert only what is observable from outside:
  - what the fake LINE client was asked to send (reply or push, and the message content and actions)
  - what is in the database afterwards
- Never assert on internal function calls or private module shapes.

**Seams:**

1. **Webhook seam (primary).**
   - The app factory gets fake LINE client, fake label reader, fake command parser and a fixed clock.
   - Postgres is real: a test database from the Compose Postgres, reset between tests.
   - This seam covers intake, cards, postbacks and idempotency, commands, follow and unfollow, and deletion.
2. **Reminder tick.**
   - Call the tick function with a chosen clock.
   - Assert who got pushed, what was in it, and that a second tick (or a "restart") on the same day pushes nothing.
3. **Interpret unit tests.**
   - Copied from the spike as prior art (`spikes/label-reader/src/interpret.test.ts`): pure date logic, including the new range-check and month-end rules.

**Not tested in CI:**

- The real Claude calls. Label-reading quality stays measured by the spike's harness and fixtures.
- The real LINE API. That is checked by hand on the Pukpui [dev] OA.

**Runner:** `bun test`.

## Out of Scope

- The LIFF app ("ครัวปุกปุย" list page) and `/api/liff/*`. A separate spec follows.
- The admin app and `/api/admin/*`.
- Quote-reply to reminders (`quotedMessageId` on Flex). It waits on the Flex-quote spike; the `line_message_id` is stored now so it can be added later.
- Rich menu artwork. A plain rich menu can be set by hand in the OA manager.
- Receipt reading, household sharing and menu suggestions (PRD: later versions).
- Production deployment on the home machine beyond a working Compose file.

## Further Notes

**Reply-token timing.** Reading a 25-photo batch takes seconds to tens of seconds.

- Show the loading animation right away.
- Reply with the reply token as soon as the read finishes.
- If the reply token has expired, fall back to a single push, counted against quota, and log it so frequency can be measured.

**Label-reader accuracy.** The label reader measured 90.7% on the test split, with zero Silent Errors, which is below the PRD's 95% target; the developer accepted this. The production check of that 95% target is "Items confirmed without editing the date", so the server should record whether each Item's date was edited before saving. Since ticket 17, `dateEdited` marks any date the User set (card picker or typed command) after the Item was saved.

**Facts to verify during the build** (results from ticket 03, 2026-10-31):

- LINE delivers images as JPEG.
  - Result: 35 of 35 photos sent through the LINE Chrome extension arrived as JPEG (sharp sniffs and logs `photo_batch.formats`). LINE re-encodes them: a 1600 px upload of about 280 KB was stored as about 293 KB.
  - Only JPEG went in, so this does not prove that LINE converts iPhone HEIC. The developer's phone sign-off is the real test.
  - If a non-JPEG ever arrives, the log shows `formats: ["unknown"]`, sharp fails, and the User gets the "read failed" reply. It is never read silently wrong.
- How the image set behaves for large batches.
  - Result: the extension splits a 25-photo send into image sets of 10, 10 and 5, each with its own id and `total`. Under the "close when the set total arrives" rule, that send became 3 Photo Batches and 3 cards.
  - Two Items whose photos straddled a set boundary were read twice, once in each batch: one as a correct duplicate, the other with both halves Flagged.
  - Decided (ticket 04 prefactor): when an image set completes, the batch waits the same 3 s quiet window for a following photo or set from that User, and they merge into one Photo Batch. Photos keep their order within a set; sets keep the order their first photo arrived.
  - Still unverified: whether the phone app splits large sends the same way; the rule covers it either way.
- The maximum number of bubbles in a Flex carousel. Split the card into several carousels if a batch exceeds it.
  - Result: per the Messaging API reference, a carousel holds at most 12 bubbles (50 KB of JSON), and a reply or push holds at most 5 messages. A reply token must be used within about 1 minute. `loadingSeconds` is 5 to 60 in steps of 5.

**Development OA.** The LINE Login channel used later by LIFF must be created under the same LINE provider as the Pukpui [dev] Messaging API channel.
