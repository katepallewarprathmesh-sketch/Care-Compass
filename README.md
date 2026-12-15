# CareCompass

Emergency-first care navigation for travellers in India — find verified providers, see honest price bands, and hand off to a human coordinator in one tap. Built from `carecompass-product-spec.md` v0.1.

> **If someone is in danger, call 112 now. Don't search first.**

## What's in the box

| Area | Where | What it is |
|---|---|---|
| Web app (Next.js 15, App Router, TypeScript) | `web/` | 3 surfaces: traveller web, ops console (`/ops`), partner view (`/partners/[slug]`) |
| Data layer | `web/src/lib/queries.ts` | All reads/writes + crypto + search ranking, one file, server-only |
| Server actions | `web/src/app/actions.ts` | Create case, staff transitions, handoff pack, bill capture, verification approvals |
| DB schema + seeds | `supabase/migrations/` | 5 forward-only SQL migrations (schema, views + `search_facilities`, catalogue seed, ops seed, RPC helpers) |
| Architect review | `docs/architect-review.md` | Spec review, deviations, acceptance status, next steps |
| Deployment notes | `docs/deployment.md` | How production was built, the env vars, the SSO switch, rollback |
| Deploy bootstrap | `deploy/` | `make_bundle.py`, `bootstrap/unpack.mjs` + `bootstrap/package.json` |

## Quick start (local)

```bash
cd web
cp .env.example .env.local   # or reuse the existing one; fill 7 vars
npm install
npm run dev                  # http://localhost:3000
npm run typecheck
npm run build && npm start
```

Required env vars (see `docs/deployment.md` for values): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_BASE_URL`, `HELPLINE_NUMBER`, `OPS_DEMO_PIN`, `HANDOFF_ENC_SECRET`.

Supabase migrations are already applied to project `guqgxiwuhojnoxzgstjt` (ap-south-1). To rebuild from scratch: run the five files in `supabase/migrations/` in order, then create the ad-hoc view `public_cities` (see `docs/deployment.md` — it should be folded into a migration).

## Screens

| Route | Purpose |
|---|---|
| `/` | Emergency-first triage: 10-item red-flag checklist → **any red flag → 112/108 full-screen** → else city / need / language / insurer → results |
| `/results` | Ranked providers (tier ↓, language-now ↓, travel time ↑), badges, price band preview |
| `/provider/[id]` | Evidence, 7×3 shift language grid, hours, services, insurers, band |
| `/provider/[id]/prices` | Full band view per service, foreign vs domestic, confidence, disclaimer |
| `/provider/[id]/report` | Post-visit bill capture (consent + outlier-checked) |
| `/connect` · `/case/[id]` | Helpline handoff: create case → timeline → staff actions → handoff pack → close with outcome |
| `/pack/[token]` | 24-hour encrypted handoff pack (viewable by the receiving clinician) |
| `/card` | Offline emergency card (SW-cached), city hospital numbers |
| `/partners/pilot-hotel-goa` | Partner deep link + QR landing (guest deep link `/?p=pilot-hotel-goa`) |
| `/ops` · `/ops/verification` · `/ops/flags` · `/ops/coverage` | Ops console behind the demo PIN: SLA queue, verification approvals, flags, coverage |
| `/privacy` | Data notice |

## The rules the product depends on (all enforced in code/DB)

- **No pay-for-rank.** There is no `sponsored` column; ranking is a pure function (tier → language-now → travel minutes).
- **Every price surface shows the disclaimer** (`Estimate, not a quote…`) and bands only appear with ≥5 observations; below that: `No price data yet. Ask a coordinator to request an estimate.`
- **Expired verification is excluded** from default results, and the profile shows `Verification expired on {date}. We're re-checking this place.`
- **Tiers & badges.** T1 `Registry-checked`, T2 `Site-verified`, T3 `Tourist-ready`; 180-day expiry → auto-downgrade; 2 serious flags → suspend; only verifier/admin can approve.
- **`case_events` and `audit_logs` are append-only** (trigger raises `P0001` on update/delete). State machine transitions validated; `outcome_code` required to close.
- **Foreign vs domestic price bands are separate**; foreign bills don't move the `all` band; >4× median outliers rejected.
- **Handoff packs**: AES-256-GCM, token = 32 random bytes base64url, only its SHA-256 stored, 24 h expiry.
- **Anon role** can read `public_*` views and call `search_facilities` — nothing else.

## Demo data (seeded)

3 cities (Goa, Jaipur, Delhi NCR) · 13 services · 12 insurers · 15 providers (~5/city) · 15 practitioners · 123 rate-card items · 201 price observations · 39 price bands · 95 evidence rows · 756 language slots · 60 insurer links · 3 partners · 4 staff users · 4 demo cases (gp/en/PROVIDER_CONFIRMED, er/ta/ARRIVED, pediatric/en/NEW, dental/ru/TRIAGED).

Ops console demo PIN: `SET-BEFORE-PILOT` (cookie `cc_ops`) — pre-production only.

## Known gaps / next steps

See `docs/architect-review.md` §4. Top of the list: the uploaded spec is **truncated at §8.5** (ask for §9+); replace the demo PIN with real auth; decide the 90-day purge policy vs append-only tables; rotate `HANDOFF_ENC_SECRET`; add Sentry; connect a Git repo to Vercel so the bootstrap is no longer needed.
