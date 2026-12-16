// Ops console session helpers. Kept OUT of the "use server" actions module so
// these functions are not exposed as callable server-action endpoints.
import "server-only";
import { cookies } from "next/headers";
import { createHmac } from "node:crypto";
import { serverEnv } from "./env";

const COOKIE = "cc_ops";

/** Unforgeable session token: HMAC-SHA256 over the configured PIN, keyed with a server secret. */
function opsToken(): string {
  return createHmac("sha256", serverEnv.handoffSecret()).update(`cc-ops|${serverEnv.opsPin()}`).digest("hex");
}

export async function isOpsAuthed(): Promise<boolean> {
  const c = await cookies();
  const got = c.get(COOKIE)?.value ?? "";
  const want = opsToken();
  if (got.length !== want.length) return false;
  const { timingSafeEqual } = await import("node:crypto");
  return timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

export async function setOpsCookie(): Promise<void> {
  const c = await cookies();
  c.set(COOKIE, opsToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 8 * 3600,
  });
}

export async function clearOpsCookie(): Promise<void> {
  const c = await cookies();
  c.delete(COOKIE);
}
