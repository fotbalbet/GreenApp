"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import PauseGate from "@/components/Pause";

const LINKS = [["/macheta", "⭐", "Macheta"], ["/speciale", "💎", "Speciale"], ["/live", "🔴", "Live"]] as const;
export default function HeadLinks() {
  const path = usePathname();
  return (
    <PauseGate>
      {LINKS.map(([href, icon, name]) => <Link key={href} href={href} className={path === href ? "hl on" : "hl"} aria-current={path === href ? "page" : undefined}>
        <span aria-hidden="true">{icon}</span>{name}</Link>)}
    </PauseGate>
  );
}
