# 02 — Adding the OA as a friend creates a User

**What to build:** When someone adds the OA as a friend they become a User with no sign-up step and get a greeting telling them to just send photos. Blocking the OA marks them blocked; re-adding reactivates them. Brings in Postgres (Compose), Prisma, Better Auth with the LINE-linked account, and the `profiles` table (ADR 0002).

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] `docker compose up postgres` gives a dev database; migrations apply with Prisma
- [ ] Follow event creates a Better Auth user + LINE-linked account (LINE userId) + profile (role `user`, advance days 3, reminder time 08:00) in one go; repeated follow does not duplicate
- [ ] Greeting reply uses the template copy
- [ ] Unfollow sets the profile blocked; follow again clears it
- [ ] Webhook-seam tests against a real test database cover follow, re-follow and unfollow
- [ ] Live chat check (agent-run, per `conventions.md`): after the agent's first message, the User, its LINE account link and its profile exist in Postgres; if the extension can block and unblock the OA, do so and check `blocked_at` is set and cleared
