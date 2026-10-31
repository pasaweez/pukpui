# 2. Own accounts and sessions with Better Auth

Date: 2026-10-31. Status: accepted.

## Context

LIFF can hand the client a LINE ID token, and the server could verify it on every request. Cloudflare Access could guard the admin pages. Both tie identity to an outside provider: adding a login channel later (web, mobile, another chat app) or moving off LINE would mean migrating users.

## Decision

- Users, linked login methods and sessions live in our Postgres, managed by Better Auth through its Prisma adapter.
- LIFF signs in once by passing `liff.getIDToken()` to Better Auth's built-in LINE provider (ID-token sign-in, no redirect). After that, requests use our own session cookie.
- The webhook finds the User from the LINE userId stored in Better Auth's `account` table.
- Operators sign in through the same system. Access is checked against `profiles.role`. No Cloudflare Access.
- Domain fields live in a separate `profiles` table (`user_id` is both primary key and foreign key to `user.id`, on delete cascade), created in Better Auth's `user.create.after` hook. Better Auth's own tables stay untouched.

## Consequences

- A new login channel is a new linked account on the same User, with no data migration.
- The LINE Login channel (LIFF) and the Messaging API channel must sit under the same LINE provider, or their userIds will not match.
- We depend on Better Auth's correctness and upgrade path, instead of writing session, CSRF and OAuth code ourselves.
