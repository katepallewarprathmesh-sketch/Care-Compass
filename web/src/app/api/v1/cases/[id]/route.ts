import { getCase } from "@/lib/queries";
import { json, notFound, isUuid, publicError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

/** GET /api/v1/cases/:id — case status + timeline (what the website's case page shows). */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    if (!isUuid(id)) return notFound("Case not found");
    const c = await getCase(id);
    if (!c) return notFound("Case not found");
    // Never return contact ciphertext to the client.
    const { contact_encrypted: _omit, ...safe } = c as typeof c & { contact_encrypted?: string | null };
    void _omit;
    return json({ ok: true, case: safe });
  } catch (e) {
    return publicError("get-case", e);
  }
}
