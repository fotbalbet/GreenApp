import { LIVE } from "@/lib/live";

export type Kind = "match_start" | "goal" | "half_time" | "full_time";
export type Snap = { status: string; elapsed: number | null; h: number | null; a: number | null };
export type State = { s?: number; h?: number; a?: number; ht?: number; f?: number };
export const DONE = ["FT", "AET", "PEN"];

// Compară ce s-a anunțat deja cu starea de acum. age = minute de la ora de start.
export function matchEvents(old: State | null, now: Snap, age: number, home: string, away: string) {
  const st: State = { ...old };
  const events: { kind: Kind; title: string; body: string }[] = [];
  const h = now.h ?? 0, a = now.a ?? 0, score = `${home} ${h}–${a} ${away}`;
  const add = (kind: Kind, title: string, body: string) => events.push({ kind, title, body });

  if (LIVE.includes(now.status)) {
    if (!st.s) {
      st.s = 1;
      if (now.status === "1H" && (now.elapsed ?? 0) <= 10) add("match_start", "🟢 A început meciul", `${home} – ${away}`);
      else { st.h = h; st.a = a; } // l-am prins târziu: pornim de la scorul actual
    }
    const ph = st.h ?? 0, pa = st.a ?? 0, min = now.elapsed ? `${now.elapsed}' · ` : "";
    if (now.h !== null && now.a !== null) {
      if (h > ph || a > pa)
        add("goal", h > ph && a > pa ? "⚽ Goluri!" : `⚽ Gol ${h > ph ? home : away}!`, min + score);
      else if (h < ph || a < pa) add("goal", "❌ Gol anulat", min + score);
      st.h = h; st.a = a;
    }
    if (now.status === "HT" && !st.ht) { st.ht = 1; add("half_time", "⏸️ Pauză", score); }
  } else if (DONE.includes(now.status) && !st.f) {
    st.f = 1;
    if (age < 210) add("full_time", "🏁 Final", score +
      (now.status === "AET" ? " (după prelungiri)" : now.status === "PEN" ? " (departajare la penalty-uri)" : ""));
  }
  return { events, state: st, changed: JSON.stringify(st) !== JSON.stringify(old ?? {}) };
}
