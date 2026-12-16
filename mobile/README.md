# CareCompass mobile (Expo / React Native)

The Android + iOS app for CareCompass. It talks only to the website's `/api/v1`
(server-side proxy over the locked-down database) — no direct Supabase access
from the device.

## Why React Native / Expo, not Swift
Swift/SwiftUI is iOS + macOS only — it cannot compile or run on Android. The
cross-platform options were React Native (Expo), Flutter, or Kotlin Multiplatform.
Expo was chosen because it reuses the TypeScript stack of the web app, ships one
codebase to both stores, gives OTA updates for safety-critical copy, and lets anyone
on the team test over Expo Go without building an APK.

## Screens
| Route | What it does |
|---|---|
| `/` (index) | Home: GPS or city pick (rollout order — Maharashtra first), language, need, 3-step flow with a fixed red-flag safety check |
| `/results` | Ranked verified facilities: open-now, language-staffed-now, travel time, price hints. Widens to 40 min automatically if <3 matches. Honest out-of-coverage state. |
| `/provider/[id]` | Full detail: declared prices vs city bands, languages on duty by shift, evidence checklist, doctors, insurers |
| `/connect` | "Talk to a person" — creates a case (callback), consent-gated |
| `/case/[id]` | Live case tracker: status, timeline, EN_ROUTE/ARRIVED, handoff pack, post-visit bill |
| `/emergency` | State-aware emergency numbers (Maharashtra: 112 / 108 / 1091 / 104) + first-aid pointers |
| `/card` | Offline emergency card (AsyncStorage): blood group, allergies, meds, contact, numbers |

## Run
```bash
npm install
npx expo start          # Expo Go: scan QR (Android/iOS)
npx expo start --web    # browser preview (needs a proxy from /api/v1 → web server, or set EXPO_PUBLIC_API_URL)
```

Device against a local web server:
```bash
EXPO_PUBLIC_API_URL=http://<your-lan-ip>:3100 npx expo start
```

## Build (no Android SDK needed)
```bash
npx eas-cli@latest login
npx eas-cli@latest init          # creates the EAS project (once)
npx eas-cli@latest build -p android --profile preview    # internal APK
npx eas-cli@latest build -p android --profile production # Play Store AAB
```
`eas.json` has development/preview/production profiles; the production API URL is
baked in via `EXPO_PUBLIC_API_URL`.

## Verification done in this repo
- `npx tsc --noEmit` — clean.
- `CI=1 npx expo export --platform android` — bundles (1156 modules, 2.6 MB Hermes bytecode).
- `CI=1 npx expo export --platform web` + Playwright E2E against the real local
  `/api/v1` — home → GPS locate (Pune) → Marathi → need → red flags → results (5 Pune
  facilities) → provider detail → connect → case created → case tracker, emergency
  screen, offline card. Zero console/page errors.

Not yet verified here: an actual on-device / Expo Go run and a store submission —
those need a machine with Expo Go or the EAS cloud (see Build above).
