import { LABELS } from "@/lib/calcul";
import { dayKey, TZ } from "@/lib/db";

// Generatorul Machetei: cele mai mari procente de azi, câte un pronostic pe meci
export type Cand = { id: number; home_name: string; away_name: string; kickoff: string; pred: any };
type Chosen = { fixture_id: number; pick: string; probability: number };
export const FLOOR = 60; // sub atât nu mai propunem

// pronosticurile unui meci, de la cel mai mare procent
export const options = (m: Cand) => Object.keys(LABELS).filter((k) => typeof m.pred?.[k] === "number")
  .map((pick) => ({ pick, p: m.pred[pick] as number })).sort((a, b) => b.p - a.p);

// de câte ori poate apărea același pronostic într-o Machetă de n meciuri: 2 din 5, 3 din 8, 4 din 10
export const capOf = (n: number) => Math.max(2, Math.ceil(n * 0.35));

// alege încă „need” meciuri; mix = limita de mai sus
export function choose(all: Cand[], have: { fixture_id: number; pick: string }[], skip: number[], need: number, mix: boolean): Chosen[] {
  const cap = mix ? capOf(have.length + need) : Infinity, used = new Set([...skip, ...have.map((x) => x.fixture_id)]), count = new Map<string, number>();
  for (const x of have) count.set(x.pick, (count.get(x.pick) ?? 0) + 1);
  const pairs = all.filter((m) => !used.has(m.id) && !m.pred?.lowData && Date.parse(m.kickoff) > Date.now())
    .flatMap((m) => options(m).filter((o) => o.p >= FLOOR).map((o) => ({ m, ...o }))).sort((a, b) => b.p - a.p);
  const out: Chosen[] = [];
  for (const { m, pick, p } of pairs) {
    if (out.length >= need) break;
    if (used.has(m.id) || (count.get(pick) ?? 0) >= cap) continue;
    used.add(m.id); count.set(pick, (count.get(pick) ?? 0) + 1);
    out.push({ fixture_id: m.id, pick, probability: p });
  }
  return out;
}

// cota de la care pronosticul nu mai pierde pe termen lung: 100 / procent, rotunjit în sus
export const fairOdds = (p: number) => Math.ceil(10000 / p - 1e-9) / 100;

// cota scrisă de mână, cu punct sau virgulă; null dacă nu e bună
export const odd = (s: string) => { const n = Number(s.replace(",", ".")); return s.trim() && n > 1 && n < 1000 ? n : null; };

export const longDay = (day: string) => new Date(day + "T12:00:00Z").toLocaleDateString("ro-RO", { timeZone: TZ, day: "numeric", month: "long",
  ...(day.slice(0, 4) === dayKey(Date.now()).slice(0, 4) ? {} : { year: "numeric" }) });
