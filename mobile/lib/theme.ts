// CareCompass mobile theme — mirrors web globals.css tokens ("calm clinical warmth").

export const C = {
  paper: "#f5f1e8",
  surface: "#ffffff",
  surface2: "#efeadd",
  ink: "#15211d",
  ink2: "#3f4f49",
  ink3: "#6c7a73",
  line: "rgba(21,33,29,0.10)",
  lineStrong: "rgba(21,33,29,0.18)",
  brand: "#0b6e5c",
  brandStrong: "#085a4b",
  brandSoft: "#e0f1eb",
  brandTint: "rgba(11,110,92,0.07)",
  accent: "#c9542b",
  danger: "#b3261e",
  dangerStrong: "#8f1b15",
  dangerSoft: "#fcebe9",
  warn: "#8a5a00",
  warnSoft: "#faf0da",
  ok: "#1c6b40",
  okSoft: "#e2f2e8",
  tier3: "#0b6e5c",
  tier2: "#2a4fa8",
  tier1: "#7a5a12",
  radius: 20,
  radiusMd: 14,
  radiusSm: 11,
};

export const shadow = {
  shadowColor: "#15211d",
  shadowOpacity: 0.08,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
} as const;

export const TIER_LABEL: Record<number, string> = {
  0: "Not verified",
  1: "Registry-checked",
  2: "Site-verified",
  3: "Tourist-ready",
};

export function inr(paise: number): string {
  return "₹" + Math.round(paise / 100).toLocaleString("en-IN");
}
