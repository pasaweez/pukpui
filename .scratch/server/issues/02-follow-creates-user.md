# 02 — Adding the OA as a friend creates a User

**What to build:** When someone adds the OA as a friend they become a User with no sign-up step and get a greeting telling them to just send photos. Blocking the OA marks them blocked; re-adding reactivates them. Brings in Postgres (Compose), Prisma, Better Auth with the LINE-linked account, and the `profiles` table (ADR 0002).

**Blocked by:** 01

**Status:** ready-for-agent

- [x] `docker compose up postgres` gives a dev database; migrations apply with Prisma — root `compose.yaml` (postgres:17, volume `pgdata`, `infra/postgres-init.sql` creates `pukpui_test` on first start); `bun run --cwd apps/server db:migrate`. MinIO left for ticket 03 (`S3_SECRET_ACCESS_KEY` not set yet).
- [x] Follow event creates a Better Auth user + LINE-linked account (LINE userId) + profile (role `user`, advance days 3, reminder time 08:00) in one go; repeated follow does not duplicate — `internalAdapter.createOAuthUser` (providerId `line`, accountId = LINE userId, placeholder email `<userid>@line.invalid`); profile from `databaseHooks.user.create.after`; `@@unique([providerId, accountId])` on account. Sign-in later finds the owner by the same key (`findAccountOwnerByKey`).
- [x] Greeting reply uses the template copy — `copy.greeting` (mockup intro line).
- [x] Unfollow sets the profile blocked; follow again clears it
- [x] Webhook-seam tests against a real test database cover follow, re-follow and unfollow — `src/line/webhook.test.ts` on `pukpui_test` (migrate deploy in the test script, TRUNCATE per test).
- [x] Live chat check (agent-run, per `conventions.md`): after the agent's first message, the User, its LINE account link and its profile exist in Postgres; if the extension can block and unblock the OA, do so and check `blocked_at` is set and cleared — the account was already a friend, so no follow from a message; used the chat ⋮ menu → Block, then "Unblock" link under the input. Unblock → greeting "สวัสดีจ้า ปุกปุยเองน้า ⭐ …" came back; DB had 1 user, 1 `line` account, profile user/3/08:00/null. Block → `blocked_at` set; unblock → cleared, still 1 user/1 account. Note: OA Manager's own greeting and auto-response also fire (not touched here).
