"use client";

// Client-side bits for the (statically rendered) provider page.
// The page itself is ISR (revalidate 3600) and therefore must not read
// searchParams on the server; per-visitor context (the language the traveller
// searched in, the need, the partner) is read here in the browser instead.
// Everything here renders a neutral placeholder during prerender and upgrades
// after mount, so hydration never mismatches.

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Globe, Chat } from "./icons";

const LANG_NAMES: Record<string, string> = { en: "English", hi: "Hindi", ta: "Tamil", ru: "Russian", mr: "Marathi" };
const DOW_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

type Slot = { lang: string; dow: number; slot: string };

function istSlotNow(d: Date) {
  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", weekday: "short", hour: "2-digit", hour12: false });
  const parts = Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]));
  const dowMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const dow = dowMap[parts.weekday] ?? 0;
  const hour = parseInt(parts.hour, 10);
  const slot = hour >= 6 && hour < 14 ? "morning" : hour >= 14 && hour < 22 ? "evening" : "night";
  return { dow, slot, dayKey: DOW_KEYS[dow] };
}

/**
 * "‹Language› spoken now" / "Language not confirmed for this hour" — for the
 * language the traveller actually searched in (?lang=), evaluated in the
 * browser at view time because the page itself is a static snapshot.
 */
export function LangNowPill({ slots }: { slots: Slot[] }) {
  const sp = useSearchParams();
  const lang = sp.get("lang") ?? "en";
  const [state, setState] = useState<null | boolean>(null);
  useEffect(() => {
    const now = istSlotNow(new Date());
    setState(slots.some((s) => s.lang === lang && s.dow === now.dow && s.slot === now.slot));
  }, [slots, lang]);
  const name = LANG_NAMES[lang] ?? lang;
  if (state === null) {
    return (
      <div className="statpill warn">
        <Globe width={14} height={14} />
        <span>Checking whether {name} is spoken this hour…</span>
      </div>
    );
  }
  return (
    <div className={`statpill ${state ? "ok" : "warn"}`}>
      <Globe width={14} height={14} />
      <span>{state ? `${name} spoken now` : `Language not confirmed for this hour (${name})`}</span>
    </div>
  );
}

/** "Ask a coordinator…" CTA that carries need/lang/partner from the query string. */
export function AskCoordinatorLink({
  facilityId, citySlug, className, style,
}: {
  facilityId: string; citySlug: string; className?: string; style?: React.CSSProperties;
}) {
  const sp = useSearchParams();
  const need = sp.get("need") ?? "other";
  const lang = sp.get("lang") ?? "en";
  const partner = sp.get("partner");
  const href = `/connect?city=${citySlug}&need=${need}&lang=${lang}&facility=${facilityId}${partner ? `&partner=${partner}` : ""}`;
  return (
    <Link href={href} className={className} style={style}>
      <Chat width={17} height={17} /> Ask a coordinator to confirm they&apos;ll see you
    </Link>
  );
}

/** Full-prices link that keeps the current language. */
export function AllPricesLink({ facilityId, count }: { facilityId: string; count: number }) {
  const sp = useSearchParams();
  const lang = sp.get("lang") ?? "en";
  return (
    <Link href={`/provider/${facilityId}/prices?lang=${lang}`} className="btn secondary sm" style={{ width: "100%" }}>
      See all {count} prices
    </Link>
  );
}
