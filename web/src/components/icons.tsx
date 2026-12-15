// Inline SVG icon set — no external icon font (PWA works offline, preview-safe).
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = (p: P) => ({
  viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const,
  "aria-hidden": true, ...p,
});

export const Phone = (p: P) => (
  <svg {...base(p)}><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/></svg>
);
export const Ambulance = (p: P) => (
  <svg {...base(p)}><path d="M10 10H6"/><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.3a1 1 0 0 0-.2-.6L19 10h-5v8"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/><path d="M12 10h3"/></svg>
);
export const Siren = (p: P) => (
  <svg {...base(p)}><path d="M7 18v-6a5 5 0 1 1 10 0v6"/><rect x="5" y="18" width="14" height="3" rx="1"/><path d="M12 2v2"/><path d="m5 5 1.5 1.5"/><path d="M19 5l-1.5 1.5"/></svg>
);
export const MapPin = (p: P) => (
  <svg {...base(p)}><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
);
export const Chevron = (p: P) => (<svg {...base(p)}><path d="m9 18 6-6-6-6"/></svg>);
export const ChevronLeft = (p: P) => (<svg {...base(p)}><path d="m15 18-6-6 6-6"/></svg>);
export const Check = (p: P) => (<svg {...base(p)}><path d="M20 6 9 17l-5-5"/></svg>);
export const Shield = (p: P) => (
  <svg {...base(p)}><path d="M12 22s8-3.5 8-10V5l-8-3-8 3v7c0 6.5 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></svg>
);
export const Warning = (p: P) => (
  <svg {...base(p)}><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
);
export const Clock = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>);
export const Nurse = (p: P) => (
  <svg {...base(p)}><path d="M3 7v11a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7"/><path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2"/><path d="M12 8v6"/><path d="M9 11h6"/></svg>
);
export const Thermo = (p: P) => (<svg {...base(p)}><path d="M14 4v10.5a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"/></svg>);
export const Bandage = (p: P) => (
  <svg {...base(p)}><path d="M10 10 4.5 15.5a2.5 2.5 0 0 0 3.5 3.5L13.5 13.5"/><path d="M14 10 19.5 4.5a2.5 2.5 0 0 0-3.5-3.5L10.5 6.5" transform="translate(0 2.5)"/><circle cx="12" cy="12" r="1.5"/></svg>
);
export const Child = (p: P) => (<svg {...base(p)}><circle cx="12" cy="6" r="3"/><path d="M6 21v-4a6 6 0 0 1 12 0v4"/><path d="M9 15h6"/></svg>);
export const Tooth = (p: P) => (
  <svg {...base(p)}><path d="M12 5.5C10 4 7 3.5 5.5 5.5 4 7.5 4.5 11 5.5 14c.8 2.4 1 5 2.5 5s1.6-2.5 2-4c.4 1.5.5 4 2 4s1.7-2.6 2.5-5C15.5 11 16 7.5 14.5 5.5 13 4 12.5 4.5 12 5.5Z"/></svg>
);
export const Heart = (p: P) => (<svg {...base(p)}><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8Z"/></svg>
);
export const Dots = (p: P) => (<svg {...base(p)}><circle cx="5" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="19" cy="12" r="1.5" fill="currentColor"/></svg>);
export const Globe = (p: P) => (<svg {...base(p)}><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z"/></svg>);
export const Chat = (p: P) => (<svg {...base(p)}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z"/></svg>);
export const User = (p: P) => (<svg {...base(p)}><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>);
export const Doc = (p: P) => (<svg {...base(p)}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M9 13h6"/><path d="M9 17h6"/></svg>);
export const Qr = (p: P) => (<svg {...base(p)}><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3z"/><path d="M20 14v.01"/><path d="M14 20h3"/><path d="M20 17v4"/></svg>);
export const Logo = (p: P) => (
  <svg viewBox="0 0 32 32" className={p.className ?? "logo"} aria-hidden>
    <circle cx="16" cy="16" r="15" fill="currentColor" />
    <path d="M13.5 8h5v5.5H24v5h-5.5V24h-5v-5.5H8v-5h5.5z" fill="#fff" />
  </svg>
);

export const NEED_ICONS: Record<string, (p: P) => React.JSX.Element> = {
  thermo: Thermo, bandage: Bandage, child: Child, tooth: Tooth, heart: Heart, dots: Dots,
};
