"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/ops", label: "Case board" },
  { href: "/ops/verification", label: "Verification queue" },
  { href: "/ops/flags", label: "Flags" },
  { href: "/ops/coverage", label: "Coverage" },
];

export default function OpsTabs() {
  const path = usePathname();
  return (
    <nav className="tabbar" aria-label="Console sections">
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} className={path === t.href ? "on" : ""}>{t.label}</Link>
      ))}
    </nav>
  );
}
