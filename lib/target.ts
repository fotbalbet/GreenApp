import { EDGE, options, withExtra, type Cand } from "@/lib/maker";
import { HOUSE, type Price } from "@/lib/prices";

export type Found = { m: Cand; pick: string; p: number; odds: number };
// șansa dată de agenție, după ce scoatem câștigul ei din cotă
export const housePct = (odds: number[]) => odds.reduce((s, o) => s / o / MARGIN, 100);
export const pickKey = (id: number, pick: string) => `${id}:${pick}`;
const STEP = 0.01, LEGS = 8, MARGIN = 1.06;

// Biletul cu cea mai mare șansă la o cotă totală: cel mult un pronostic pe meci și 8 meciuri.
// Când nu suntem de acord cu agenția, adevărul e de obicei la mijloc: de aceea socotim cu media dintre procentul nostru și al ei.
// max = câte meciuri mai încap; skip = pronosticuri de ocolit (vezi pickKey); extra = și cornere, cartonașe; good = doar cote peste „merită de la”
export function forTarget(all: Cand[], prices: Map<number, Price>, target: number, floor: number, good: boolean, extra = false, max = LEGS, skip = new Set<string>(), rnd = Math.random): Found[] {
  const from = Math.round(Math.log(target * 1.01) / STEP), to = Math.round(Math.log(target * 1.12) / STEP);
  const games = all.filter((m) => !m.pred?.lowData && Date.parse(m.kickoff) > Date.now()).map((m) => (extra ? withExtra(m) : options(m)).flatMap(({ pick, p }) => {
    const odds = prices.get(m.id)?.data[pick]?.[HOUSE], edge = odds ? odds * p / 100 : 0;
    // o diferență mare față de agenție e, de cele mai multe ori, greșeala noastră; fără limita asta ar alege tocmai greșelile
    if (!odds || skip.has(pickKey(m.id, pick)) || p < floor || odds < 1.08 || edge < (good ? 1 : 0.9) || edge > EDGE) return [];
    const chance = (p / 100 + 1 / odds / MARGIN) / 2;
    return [{ m, pick, p, odds, w: Math.max(1, Math.round(Math.log(odds) / STEP)), v: Math.log(chance) + (rnd() - 0.5) * 0.03 }]; // puțin noroc, ca să iasă alt bilet data viitoare
  })).filter((l) => l.length);

  // best[k][w] = cel mai bun bilet cu k meciuri și cota e^(w·STEP)
  const size = to + 1, best = Array.from({ length: LEGS + 1 }, () => new Float64Array(size).fill(-Infinity));
  best[0][0] = 0;
  const from_ = games.map(() => Array.from({ length: LEGS + 1 }, () => new Int16Array(size).fill(-1)));
  games.forEach((l, g) => {
    for (let k = LEGS; k > 0; k--) for (let w = size - 1; w > 0; w--) l.forEach((o, i) => {
      const v = w >= o.w ? best[k - 1][w - o.w] + o.v : -Infinity;
      if (v > best[k][w]) { best[k][w] = v; from_[g][k][w] = i; }
    });
  });
  let k = 0, w = 0, top = -Infinity;
  for (let a = 1; a <= Math.min(max, LEGS); a++) for (let b = Math.max(from, 1); b <= to; b++) if (best[a][b] > top) { top = best[a][b]; k = a; w = b; }
  const out: Found[] = [];
  for (let g = games.length - 1; g >= 0 && k > 0; g--) {
    const i = from_[g][k][w];
    if (i < 0) continue;
    const { m, pick, p, odds, w: used } = games[g][i];
    out.push({ m, pick, p, odds }); k--; w -= used;
  }
  return out;
}
