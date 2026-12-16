import { z } from "zod";
import { getCase, submitBill } from "@/lib/queries";
import { json, badRequest, notFound, isUuid, apiOverLimit, publicError } from "@/lib/api-helpers";

export const dynamic = "force-dynamic";

const Body = z.object({
  totalPaise: z.number().int().min(100).max(1_000_000_000),
  patientType: z.enum(["all", "foreign", "domestic"]).default("all"),
  shareConsent: z.boolean().default(false),
  ratings: z.object({
    care: z.number().min(1).max(5).optional(),
    priceClarity: z.number().min(1).max(5).optional(),
    language: z.number().min(1).max(5).optional(),
  }).optional(),
  note: z.string().max(140).optional(),
  lineItems: z.array(z.object({ serviceCode: z.string().max(40), pricePaise: z.number().int().min(0).max(1_000_000_000) })).max(30).default([]),
});

/** POST /api/v1/cases/:id/bill — post-visit bill capture (same gate as website: arrived or closed). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    if (!isUuid(id)) return notFound("Case not found");
    if (await apiOverLimit("submit_bill", 10, 600)) {
      return json({ ok: false, error: "Too many requests — please wait a few minutes." }, { status: 429 });
    }
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return badRequest("Please check the bill details.");
    const d = parsed.data;
    const c = await getCase(id);
    if (!c) return notFound("Case not found");
    const arrived = c.events.some((e) => e.type === "ARRIVED");
    const closed = c.status === "CLOSED" || c.status === "ABANDONED";
    if (!arrived && !closed) return json({ ok: false, error: "You can add a bill once you've arrived at the clinic." }, { status: 409 });

    const res = await submitBill({
      caseId: id, totalPaise: d.totalPaise, patientType: d.patientType,
      lineItems: d.lineItems, ratings: d.ratings, shareConsent: d.shareConsent, note: d.note,
    });
    return json({ ok: true, observations: res.observations }, { status: 201 });
  } catch (e) {
    if (e instanceof Error && e.message === "NOT_ARRIVED") {
      return json({ ok: false, error: "You can add a bill once you've arrived at the clinic." }, { status: 409 });
    }
    return publicError("submit-bill", e);
  }
}
