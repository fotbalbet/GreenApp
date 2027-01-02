import { CODES } from "@/lib/calcul";

// Numele pieței și al variantei din API-Football -> pronosticul nostru; null = nu îl avem
const FULL: Record<string, string> = { "0.5": "goals_0.5", "1.5": "over15", "2.5": "over25", "3.5": "over35", "4.5": "goals_4.5" };
const COUNTED: [RegExp, string][] = [
  [/^goals over\/under$/, "goals"], [/^goals over\/under (- )?first half$/, "ht"], [/^goals over\/under (- )?second half$/, "h2"],
  [/^corners over ?\/?under$/, "corners"], [/^total corners \(1st half\)$/, "htcorners"], [/^home corners over\/under$/, "hcorners"], [/^away corners over\/under$/, "acorners"],
  [/^cards over\/under$/, "cards"], [/^home team total cards$/, "hcards"], [/^away team total cards$/, "acards"],
  [/^total shots$/, "shots"], [/^home total shots$/, "hshots"], [/^away total shots$/, "ashots"],
  [/^total shotongoal$/, "sot"], [/^home total shotongoal$/, "hsot"], [/^away total shotongoal$/, "asot"],
];
export function oddsCode(bet: string, value: string): string | null {
  const b = bet.trim().toLowerCase(), v = String(value).trim().toLowerCase();
  if (b === "match winner") return ["home", "draw", "away"].includes(v) ? v : null;
  if (b === "double chance") return ({ "home/draw": "dc1x", "home/away": "dc12", "draw/away": "dcx2" } as Record<string, string>)[v] ?? null;
  if (b === "both teams score") return v === "yes" ? "gg" : null;
  const m = /^(over|under) (\d+\.5)$/.exec(v);
  if (!m) return null;
  const [, side, line] = m;
  if (b === "total - home" || b === "total - away") {
    const who = b.endsWith("home") ? "home" : "away";
    return side !== "over" ? null : line === "0.5" ? who + "scores" : line === "1.5" ? who + "2" : null;
  }
  const kind = COUNTED.find(([r]) => r.test(b))?.[1];
  const code = !kind ? null : kind === "goals" ? (side === "over" ? FULL[line] : `ugoals_${line}`) : side === "over" ? `${kind}_${line}` : null;
  return code && CODES.includes(code) ? code : null;
}

export type Odds = Record<string, Record<string, number>>; // pronostic -> agenție -> cotă
// un meci venit de la /odds; seen numără piețele pe care nu le folosim, ca să știm ce mai există
export function readOdds(item: any, seen?: { bets: Map<string, string>; houses: Map<string, number> }): Odds {
  const out: Odds = {};
  for (const house of item.bookmakers ?? []) {
    seen?.houses.set(house.name, (seen.houses.get(house.name) ?? 0) + 1);
    for (const bet of house.bets ?? []) for (const x of bet.values ?? []) {
      const code = oddsCode(bet.name, x.value), odd = Number(x.odd);
      if (code && odd > 1) (out[code] ??= {})[house.name] = odd;
      else if (!code && seen && !seen.bets.has(bet.name)) seen.bets.set(bet.name, String(x.value));
    }
  }
  return out;
}
