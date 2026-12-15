// Server-only Supabase client using the service role key.
// All reads/writes from the Next.js server go through here; the browser never
// receives this key. RLS stays enabled on every table as defence in depth.
import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { serverEnv } from "./env";

let cached: SupabaseClient | null = null;

export function db(): SupabaseClient {
  if (!cached) {
    cached = createClient(serverEnv.supabaseUrl(), serverEnv.serviceRoleKey(), {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { "x-application-name": "carecompass-web" } },
    });
  }
  return cached;
}
