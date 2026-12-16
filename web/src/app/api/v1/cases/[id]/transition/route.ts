import { z } from "zod";
import { travelerTransition } from "@/lib/queries";
import { json, badRequest, notFound, isUuid, apiOverLimit, publicError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

const Body = z.object({ to: z.enum(["EN_ROUTE", "ARRIVED"]) });

/** POST /api/v1/cases/:id/transition — traveler marks "on my way" / "I've arrived". */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    if (!isUuid(id)) return notFound("Case not found");
    if (await apiOverLimit("case_transition", 30, 600)) {
      return json({ ok: false, error: "Too many requests — slow down." }, { status: 429 });
    }
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return badRequest("Check the request.");
    await travelerTransition(id, parsed.data.to);
    return json({ ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg === "Case not found") return notFound("Case not found");
    if (msg.startsWith("Cannot mark ")) return json({ ok: false, error: "That step isn't possible right now — refresh and try again." }, { status: 409 });
    return publicError("case-transition", e);
  }
}
