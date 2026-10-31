import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import type { Db } from "./db";

// ponytail: no socialProviders.line yet; it needs the LINE Login channel id/secret, which arrive with the LIFF ticket.
// That ticket must map the missing email (scopes are openid+profile) to lineEmail(sub) via mapProfileToUser.
export const createAuth = (db: Db, opts: { secret: string; baseURL: string }) =>
  betterAuth({
    ...opts,
    database: prismaAdapter(db, { provider: "postgresql" }),
    databaseHooks: {
      user: { create: { after: async (user) => void (await db.profile.create({ data: { userId: user.id } })) } },
    },
  });

export type Auth = ReturnType<typeof createAuth>;

// Better Auth requires a unique email; LINE gives none, so derive a non-routable one from the LINE userId.
export const lineEmail = (lineUserId: string) => `${lineUserId.toLowerCase()}@line.invalid`;

// Profiles of the User linked to this LINE userId (Better Auth's account table).
export const byLineUser = (lineUserId: string) => ({
  user: { accounts: { some: { providerId: "line", accountId: lineUserId } } },
});
