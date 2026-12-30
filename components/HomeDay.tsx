"use client";
import { useRouter } from "next/navigation";
import { addDays } from "@/lib/game";

// calendarul de la începutul rândului cu zile: orice altă dată
export default function HomeDay({ day, today }: { day: string; today: string }) {
  const router = useRouter(), min = "2025-02-22", max = addDays(today, 150);
  return (
    <label className="cal">
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16v13H4zM4 11h16M8 4v5M16 4v5" /></svg>
      <input type="date" aria-label="Alege ziua" value={day} min={min} max={max} onClick={(e) => { try { e.currentTarget.showPicker(); } catch {} }}
        onChange={(e) => { const d = e.target.value; if (/^20\d\d-/.test(d) && d >= min && d <= max) router.push(d === today ? "/" : `/?d=${d}`, { scroll: false }); }} />
    </label>
  );
}
