import { z } from "zod";
import { createHandoffPack, getCase } from "@/lib/queries";
import { json, badRequest, notFound, isUuid, apiOverLimit, publicError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

const Handoff = z.object({
  name: z.string().max(80).optional(),
  age_band: z.string().max(20).optional(),
  symptoms: z.string().max(280).optional(),
  duration: z.string().max(60).optional(),
  allergies: z.string().max(200).optional(),
  medications: z.string().max(200).optional(),
  pregnant: z.string().max(20).optional(),
  insurer: z.string().max(80).optional(),
  policy_no: z.string().max(60).optional(),
  preferred_language: z.string().max(2).default("en"),
});

/** POST /api/v1/cases/:id/handoff — create the encrypted 24h handoff pack; returns the share link. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    if (!isUuid(id)) return notFound("Case not found");
    if (await apiOverLimit("create_handoff", 10, 600)) {
      return json({ ok: false, error: "Too many requests — please wait a few minutes." }, { status: 429 });
    }
    const parsed = Handoff.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return badRequest("Some fields are too long. Shorten and try again.");
    if (!(await getCase(id))) return notFound("Case not found");
    const { token, expiresAt } = await createHandoffPack(id, parsed.data);
    const base = process.env.APP_BASE_URL ?? "";
    return json({ ok: true, token, expiresAt, url: `${base}/pack/${token}` }, { status: 201 });
  } catch (e) {
    return publicError("create-handoff", e);
  }
}
