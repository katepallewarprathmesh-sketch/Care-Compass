# CareCompass — mobile app & Maharashtra-first rollout plan

*Status: implemented (this round). Written 2026-12-16.*

## 1. The question: can Swift run on Android?

**No.** Swift is Apple's language for iOS, macOS, watchOS, tvOS and visionOS. It
compiles to native ARM binaries against Apple's SDKs. There is no supported way to
build a Swift/SwiftUI app for Android: Swift-on-Android experiments (Swift
toolchains for Android) compile the language but there is no UIKit/SwiftUI, and no
store-ready path. So "Swift with good UI" would mean an **iOS-only app** — which
for this problem (travellers arriving in India, where Android is ~95% of phones)
would exclude almost every user.

**Chosen instead: React Native via Expo (TypeScript).**

| Option | Verdict |
|---|---|
| Swift / SwiftUI | iOS-only. Rejected. |
| **React Native + Expo** | **Chosen.** One TypeScript codebase → Android + iOS; reuses the web app's TS types and `/api/v1`; Expo Go for instant testing; EAS cloud builds with no Android SDK on the developer's machine; OTA updates for safety copy. |
| Flutter (Dart) | Viable, but a second language + toolchain for the team; no reuse from the Next.js codebase. |
| Kotlin Multiplatform | Android-first; iOS UI still needs SwiftUI work → two UI codebases. |

## 2. Architecture

```
┌──────────────┐   HTTPS /api/v1    ┌───────────────────────┐   service-role   ┌──────────┐
│ Expo app     │ ──────────────────▶ │ Next.js 15 on Vercel  │ ───────────────▶ │ Supabase │
│ (Android/iOS)│  JSON, CORS *      │ /api/v1 route handlers│   (server only)  │ Postgres │
└──────────────┘                     └───────────────────────┘                  └──────────┘
┌──────────────┐   same /api/v1      ▲
│ Web app (site)│ ──────────────────┘
└──────────────┘
```

- The **anon PostgREST surface stays locked down** (migration 000011). The device
  never holds a database key; every read/write goes through the Next.js server,
  which is the single place where validation, rate limits and PII stripping live.
- `/api/v1` endpoints (all JSON `{ ok, ... }`):

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/health` | liveness + DB check |
| GET | `/api/v1/cities` | active cities in rollout order (priority), with per-state emergency numbers |
| GET | `/api/v1/nearest-city?lat&lng` | nearest city + km + `covered` (75 km rule) |
| GET | `/api/v1/search?lat&lng&need&lang&open&min&city` | same ranking as the website — tier → language-now → travel time; never pay-to-rank |
| GET | `/api/v1/facilities/:id` | full profile: declared prices vs city bands, language shifts, evidence, practitioners, insurers |
| POST | `/api/v1/cases` | create a case (callback request) — rate-limited per IP |
| GET | `/api/v1/cases/:id` | case + timeline (strips `contact_encrypted`) |
| POST | `/api/v1/cases/:id/transition` | traveller marks `EN_ROUTE` / `ARRIVED` (state machine enforced) |
| POST | `/api/v1/cases/:id/handoff` | create the 24 h encrypted handoff pack |
| POST | `/api/v1/cases/:id/bill` | post-visit bill capture (only after ARRIVED/CLOSED) |
| POST | `/api/v1/reports` | report a wrong detail / overcharge → provider_flags |

- **CORS**: `web/src/middleware.ts` adds `Access-Control-Allow-Origin` (echoing the
  origin) + `OPTIONS` preflight for `/api/v1/*`. Native apps don't need it; it makes
  the Expo web preview possible. The API is stateless and cookie-free.
- **Mobile client**: `mobile/lib/api.ts` — one typed fetch wrapper with timeouts.
  Base URL: `EXPO_PUBLIC_API_URL` if set; web build → same-origin relative URL;
  native default → `https://carecompass-psk12.vercel.app`.
- **Screens** (`mobile/app/`, expo-router): `index` (3-step flow: home → red-flag
  safety check → confirm), `results`, `provider/[id]`, `connect`, `case/[id]`,
  `emergency`, `card` (offline via AsyncStorage).
- **Honesty rules carried over**: no silent city default; GPS outside 75 km →
  "You're N km from the nearest CareCompass city" with no fake-local results;
  emergency strip (112) always visible; red-flag list before any search; unverified
  places never shown; language-now and open-now are facts (shift tables), not claims.

## 3. Maharashtra-first rollout

### What shipped in migration `000012_maharashtra_first.sql`
- `cities.priority` column (+ index). Lower number = shown first.
- `public_cities` view now exposes `priority`.
- 6 Maharashtra cities published and activated:

| City | priority | live facilities |
|---|---|---|
| Pune | 10 | 5 (Deccan Multispeciality Hospital T3, Koregaon Park Care Clinic T2, Baner Family Clinic T2, Laxmi Road Dental Studio T2, Hadapsar ER Hospital T2) |
| Mumbai | 11 | 5 (Andheri Multispeciality Hospital T3, Bandra West Care Clinic, Colaba Family Clinic, Dadar Smile Dental, Powai ER Hospital) |
| Nagpur | 12 | 4 (Orange City Multispeciality Hospital T3, Dharampeth Care Clinic, Sitabuldi Family Clinic, Sadar Dental Studio) |
| Nashik | 13 | 2 (Gangapur Road Care Clinic, Panchavati Multispeciality Hospital) |
| Thane | 14 | 2 (Ghodbunder Care Clinic, Naupada Multispeciality Hospital) |
| Chhatrapati Sambhajinagar | 15 | 2 (Cidco Care Clinic, Station Road Multispeciality Hospital) |
| Goa / Jaipur / Delhi NCR | 200–220 | earlier pilots, kept live |

- 1 260 language slots (English + Marathi all shifts; Hindi on tier ≥ 2), 75 price
  bands, 169 live price points, 20 verifications with evidence, rate cards per city
  (city factor: Pune 1.00, Mumbai 1.25, Thane 1.15, Nagpur/Nashik/Sambhajinagar 0.85).
- **All 20 Maharashtra facilities are synthetic fixtures** (phones `+91 9000000401–452`),
  labelled as such in the data — they exist so search, prices, language and evidence
  paths can be exercised end-to-end before real verification.
- Maharashtra `emergency_numbers`: `{unified: 112, ambulance: 108, police: 112, women: 1091, medical_helpline: 104}`.

### Rollout order implied by `priority`
1. **Maharashtra** (10–15) — now.
2. Then other states one by one, with the same recipe (below); planned order:
   Goa (already pilot, 200) → Karnataka → Delhi NCR → Rajasthan → Tamil Nadu →
   Kerala → Gujarat → West Bengal — driven by traveller volume, not by guesswork;
   the order lives in `cities.priority`, so changing it is one SQL update, no deploy.

### Recipe: adding the next state (no code deploy)
1. SQL: `select publish_city('bengaluru', 'Bengaluru', 'Karnataka', 12.9716, 77.5946, '{"unified":"112",...}');`
2. Insert facilities (tier 0 initially), practitioners, verifications + evidence,
   `language_slots`, rate cards + items, price observations, insurer links.
3. `select activate_city('bengaluru');` once ≥ 3 tier-2+ verified facilities exist.
4. Update priorities (`update cities set priority = ...`), `public_cities` and
   search pick it up automatically; app + website read the same `/api/v1/cities`.

### Reality check (what "covered" means today)
- The 6 Maharashtra cities are **fixtures** — the workflow, ranking and app are
  real; the clinics are placeholders with obviously fake phone numbers.
- Turning a city into a genuinely covered one = field verification (site visit,
  licence, rate board, language shifts) via the ops console `/ops/verification`;
  the app shows "Tourist-ready" only after that evidence exists.
- Until then the honest surfaces stay honest: out-of-coverage state, evidence
  list, "expired verification" banners.

## 4. What was verified this round
- SQL: `search_facilities(18.5204, 73.8567, 'gp', 'mr', open, 20, now(), 20, false, pune)` → 5 rows (Deccan 1.0 km, Laxmi Road Dental 0.7 km, Koregaon Park 4.3 km, Hadapsar 7.4 km, Baner 8.5 km closed).
- API E2E (local): cities in priority order; nearest-city covered/not; search returns 5 for Pune; search honours `open=0`, `lang`, `min`; facility detail returns prices/evidence/slots; case create → PROVIDER_MATCHED → EN_ROUTE → ARRIVED → bill 201 (409 before arrival); handoff pack token; reports 201; bad UUID → 404.
- Web bug fixed: `num()` treated missing query params as `0` (`Number(null) === 0`) → `limit` became 1. Now returns the fallback.
- Mobile: `tsc --noEmit` clean; `expo export --platform android` bundles (1 156 modules, 2.6 MB Hermes); Playwright E2E on the Expo web build against the real local API — GPS locate → Pune → Marathi → red flags → results (5 clinics) → provider detail → connect → case created → tracker → emergency (Maharashtra numbers) → offline card. Zero console/page errors.
- Not verified here: a physical device / Expo Go session and an EAS cloud build (no Android SDK in this sandbox; see `mobile/README.md` for the two commands).

## 5. Next steps (not in this round)
- EAS `init` + `build -p android --profile preview` → installable APK for pilot phones.
- Play Store listing (AAB via `--profile production`), privacy form, data-safety declarations.
- Real Marathi strings for UI chrome (currently labels are English; clinic names/addresses are already bilingual; Marathi language selection already drives the `lang` filter and slot checks).
- Field verification wave 1 in Pune (replace fixtures with real, verified facilities).
- Push notifications for coordinator replies (expo-notifications + webhook from the cases table).
