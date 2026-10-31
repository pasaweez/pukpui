import type { Deps } from "../app";
import { byLineUser, lineEmail } from "../auth";

/** The User id linked to this LINE userId, created (user + LINE account; the auth hook adds the profile) if missing. */
export async function lineUser(deps: Deps, lineUserId: string): Promise<string> {
  const found = await deps.db.profile.findFirst({ where: byLineUser(lineUserId), select: { userId: true } });
  if (found) return found.userId;
  const { internalAdapter } = await deps.auth.$context;
  const { user } = await internalAdapter.createOAuthUser(
    { name: "", email: lineEmail(lineUserId), emailVerified: false },
    { providerId: "line", accountId: lineUserId },
  );
  return user.id;
}
