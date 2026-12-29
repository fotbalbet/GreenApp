import { dayKey } from "@/lib/db";
import { poisson } from "@/lib/calcul";

// Jocul de pronosticuri: 5 meciuri pe zi, scor exact, fără bani
export const PER_DAY = 5;
export const FINAL = ["FT", "AET", "PEN"];
export type Table = { user_id: string | null; nickname: string | null; avatar: string | null; points: number; exact: number; played: number; place: number };

export const addDays = (day: string, n: number) => new Date(Date.parse(day + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const monday = (day: string) => addDays(day, -((new Date(day + "T12:00:00Z").getUTCDay() + 6) % 7));

// 3 = scor exact, 1 = a nimerit doar cine câștigă sau egalul (la fel ca funcția game_table din baza de date)
export const points = (ph: number, pa: number, h: number, a: number) =>
  ph === h && pa === a ? 3 : Math.sign(ph - pa) === Math.sign(h - a) ? 1 : 0;

// scorul final al unui meci din joc; null = neterminat, anulat sau mutat în altă zi
export const finalScore = (f: any, day: string): [number, number] | null =>
  FINAL.includes(f.status) && f.home_goals !== null && f.away_goals !== null && dayKey(f.kickoff) === day ? [f.home_goals, f.away_goals] : null;

// scorul GreenApp: cel care aduce, în medie, cele mai multe puncte după procentele lui
export function bestScore(lh: number, la: number): [number, number] {
  const ph = poisson(lh, 10), pa = poisson(la, 10), side = [0, 0, 0];
  ph.forEach((x, h) => pa.forEach((y, a) => { side[Math.sign(h - a) + 1] += x * y; }));
  let best: [number, number] = [0, 0], max = -1;
  for (let h = 0; h <= 10; h++) for (let a = 0; a <= 10; a++) {
    const v = 2 * ph[h] * pa[a] + side[Math.sign(h - a) + 1];
    if (v > max) { max = v; best = [h, a]; }
  }
  return best;
}

// cele mai probabile scoruri, ca sugestie
export function likelyScores(pred: any, n = 3): { s: [number, number]; p: number }[] {
  if (!pred || pred.lh == null || pred.la == null) return [];
  const ph = poisson(pred.lh, 8), pa = poisson(pred.la, 8);
  return ph.flatMap((x, h) => pa.map((y, a) => ({ s: [h, a] as [number, number], raw: x * y })))
    .sort((a, b) => b.raw - a.raw).slice(0, n).map(({ s, raw }) => ({ s, p: Math.round(raw * 100) }));
}

const LEAGUE: Record<number, number> = { 2: 10, 283: 8, 39: 8, 140: 7, 3: 7, 135: 7, 78: 6.5, 61: 6, 848: 5, 94: 4, 88: 4, 203: 4, 40: 3, 307: 3, 179: 2, 144: 2, 197: 2 };
const KNOWN = new Set([
  33, 34, 40, 42, 47, 49, 50, 66, 529, 530, 541, 157, 165, 168, 173, 81, 85, 489, 492, 496, 497, 499, 505, // echipe mari
  211, 212, 228, 194, 197, 209, 611, 645, 549, 247, 257,
  559, 2246, 632, 6231, 635, 2599, // FCSB, CFR, Craiova, Rapid, Dinamo, U Cluj
]);
export const playable = (m: any) => !!m.pred && m.pred.lh != null && ["NS", "TBD"].includes(m.status) && Date.parse(m.kickoff) > Date.now();

// cele mai cunoscute meciuri ale zilei, cel mult 2-3 din aceeași ligă dacă sunt destule altele
export function pickFive(list: any[]) {
  const value = (m: any) => (LEAGUE[m.league_id] ?? 0) + 2.5 * (Number(KNOWN.has(m.home_id)) + Number(KNOWN.has(m.away_id))) - (m.pred.lowData ? 5 : 0);
  const sorted = list.filter(playable).sort((a, b) => value(b) - value(a) || Date.parse(a.kickoff) - Date.parse(b.kickoff) || a.id - b.id);
  const out: any[] = [];
  for (const [cap, min] of [[2, 5], [3, 0], [PER_DAY, 0]]) for (const m of sorted)
    if (out.length < PER_DAY && !out.includes(m) && LEAGUE[m.league_id] && value(m) >= min && out.filter((x) => x.league_id === m.league_id).length < cap) out.push(m);
  for (const m of sorted) if (out.length < PER_DAY && !out.includes(m)) out.push(m);
  return out;
}
