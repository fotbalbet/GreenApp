"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [["/bilete", "Bilete"], ["/bankroll", "Cât pun?"], ["/banca", "Banca mea"], ["/simulator", "Simulator"]];

// biletele, miza, banca și simulatorul stau împreună
export default function BetTabs() {
  const path = usePathname();
  return <div className="days" style={{ marginBottom: 6 }}>{TABS.map(([href, name]) =>
    <Link key={href} href={href} className={path === href ? "on" : ""} aria-current={path === href ? "page" : undefined}>{name}</Link>)}</div>;
}
