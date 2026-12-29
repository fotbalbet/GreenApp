"use client";
import { TZ, dayKey } from "@/lib/db";
import { addDays } from "@/lib/game";

const label = (d: string) => {
  const today = dayKey(Date.now()), t = new Date(d + "T12:00:00Z").toLocaleDateString("ro-RO", { timeZone: TZ, weekday: "short", day: "numeric", month: "long",
    ...(d.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }) });
  return d === today ? "Azi, " + t.replace(/^\S+\s/, "") : d === addDays(today, -1) ? "Ieri, " + t.replace(/^\S+\s/, "") : t.replace(".", "");
};

// ‹ data ›  Apăsând pe dată se deschide calendarul; cu list, doar zilele din listă.
export default function DayNav({ day, go, min, max, list }: { day: string; go: (d: string) => void; min?: string; max?: string; list?: string[] }) {
  const days = list && [...list].sort(), i = days ? days.indexOf(day) : 0;
  const prev = days ? days[i - 1] : !min || day > min ? addDays(day, -1) : undefined;
  const next = days ? days[i + 1] : !max || day < max ? addDays(day, 1) : undefined;
  return (
    <div className="daynav">
      <button aria-label="Ziua dinainte" disabled={!prev} onClick={() => prev && go(prev)}>‹</button>
      <label><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16v13H4zM4 11h16M8 4v5M16 4v5" /></svg>
        <b>{label(day)}</b>
        {days ? <select aria-label="Alege ziua" value={day} onChange={(e) => go(e.target.value)}>{[...days].reverse().map((d) => <option key={d} value={d}>{label(d)}</option>)}</select>
          : <input type="date" aria-label="Alege ziua" value={day} min={min} max={max} onClick={(e) => { try { e.currentTarget.showPicker(); } catch {} }}
              onChange={(e) => /^20\d\d-/.test(e.target.value) && go(e.target.value)} />}
      </label>
      <button aria-label="Ziua următoare" disabled={!next} onClick={() => next && go(next)}>›</button>
    </div>
  );
}
