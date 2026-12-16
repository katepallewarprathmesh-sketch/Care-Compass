// Shared helpers for the /api/v1 mobile API. Server-only.
import "server-only";
import { NextResponse } from "next/server";
import { db } from "./supabase-admin";
import { getReqIpHash } from "./req";

export function json(data: unknown, init?: { status?: number; cache?: string }) {
  return NextResponse.json(data, {
    status: init?.status ?? 200,
    headers: { "Cache-Control": init?.cache ?? "no-store" },
  });
}

export function badRequest(message: string) {
  return json({ ok: false, error: message }, { status: 400 });
}

export function notFound(message = "Not found") {
  return json({ ok: false, error: message }, { status: 404 });
}

/** Fixed-window limiter keyed by client IP + action. Fails closed for write endpoints. */
export async function apiOverLimit(action: string, limit: number, windowSeconds: number): Promise<boolean> {
  try {
    const ip = (await getReqIpHash()) ?? "noip";
    const { data, error } = await db().rpc("rate_limit_hit", {
      p_key: `api_${action}:${ip}`, p_limit: limit, p_window_seconds: windowSeconds,
    });
    if (error) return true; // fail closed on the API: a broken limiter must not open writes
    return data !== true;
  } catch {
    return true;
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v);
}

export function num(v: string | null, fallback: number): number {
  if (v == null || v.trim() === "") return fallback; // Number(null) === 0 — must not masquerade as a value
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

/** Safe client IP (x-forwarded-for first hop) for logs only; never echo it back. */
export function publicError(scope: string, e: unknown) {
  console.error(`api.v1.${scope}`, e);
  return json({ ok: false, error: "Something went wrong. Please try again." }, { status: 500 });
}
