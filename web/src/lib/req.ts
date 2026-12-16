// Request helpers (non-action module — never expose via "use server").
import "server-only";
import { headers } from "next/headers";
import { createHmac } from "node:crypto";
import { serverEnv } from "./env";

/** Stable, keyed pseudonym for the caller's IP. Not reversible without the server secret. */
export async function getReqIpHash(): Promise<string | null> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? null;
  if (!ip) return null;
  return createHmac("sha256", serverEnv.handoffSecret()).update(ip).digest("hex").slice(0, 24);
}
