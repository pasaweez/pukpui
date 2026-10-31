import { createHmac, timingSafeEqual } from "node:crypto";
import { Hono } from "hono";
import type { Deps } from "./app";

type PhotoDeps = Pick<Deps, "publicUrl" | "photoSecret">;

// The token is <base64url object key>.<HMAC-SHA256 of it>, so a guessed or edited URL serves nothing.
const sign = (secret: string, key: string) => createHmac("sha256", secret).update(`photo:${key}`).digest("base64url");

/** Public HTTPS URL of a thumbnail, for a Flex hero image (LINE fetches it; JPEG, ≤1024 px). */
export const photoUrl = (deps: PhotoDeps, key: string) =>
  `${deps.publicUrl}/api/photos/${Buffer.from(key).toString("base64url")}.${sign(deps.photoSecret, key)}`;

export const photoRoute = (deps: Pick<Deps, "photoSecret" | "storage">) =>
  new Hono().get("/:token", async (c) => {
    const [encoded = "", sig = ""] = c.req.param("token").split(".");
    const key = Buffer.from(encoded, "base64url").toString();
    const expected = Buffer.from(sign(deps.photoSecret, key));
    const given = Buffer.from(sig);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return c.notFound();
    const bytes = await deps.storage
      .file(key)
      .arrayBuffer()
      .catch(() => null); // missing (or deleted) object
    if (!bytes) return c.notFound();
    return c.body(bytes, 200, { "content-type": "image/jpeg", "cache-control": "public, max-age=86400" });
  });
