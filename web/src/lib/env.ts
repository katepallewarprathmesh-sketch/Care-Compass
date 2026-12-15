// Server-only environment access. Never import this module from a client component.

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var: ${name}`);
  return v;
}

export const serverEnv = {
  supabaseUrl: () => required("NEXT_PUBLIC_SUPABASE_URL"),
  serviceRoleKey: () => required("SUPABASE_SERVICE_ROLE_KEY"),
  appBaseUrl: () => process.env.APP_BASE_URL ?? "http://localhost:3000",
  helplineNumber: () => process.env.HELPLINE_NUMBER ?? "+918000000000",
  handoffSecret: () => process.env.HANDOFF_ENC_SECRET ?? "dev-only-insecure-secret-change-me",
  opsPin: () => process.env.OPS_DEMO_PIN ?? "SET-BEFORE-PILOT",
};
