import { CODES, COMBO, comboWin } from "@/lib/calcul";

export const WIN: Record<string, (h: number, a: number) => boolean> = {
  home: (h, a) => h > a, draw: (h, a) => h === a, away: (h, a) => h < a,
  over15: (h, a) => h + a > 1, over25: (h, a) => h + a > 2, over35: (h, a) => h + a > 3,
  gg: (h, a) => h > 0 && a > 0,
  ggor25: (h, a) => (h > 0 && a > 0) || h + a > 2, ggand25: (h, a) => h > 0 && a > 0 && h + a > 2,
  dc1x: (h, a) => h >= a, dcx2: (h, a) => h <= a, dc12: (h, a) => h !== a,
  homescores: (h) => h > 0, awayscores: (_, a) => a > 0,
  dc1xo: (h, a) => h >= a && h + a > 1, dcx2o: (h, a) => h <= a && h + a > 1,
  home2: (h) => h > 1, away2: (_, a) => a > 1,
};

// Meci anulat, întrerupt sau decis la masa verde: selecția nu se pune.
// Cel amânat devine anulat la 48 de ore după ora la care trebuia să înceapă.
export const isVoid = (f: any): boolean =>
  ["CANC", "ABD", "AWD", "WO"].includes(f?.status) ||
  (f?.status === "PST" && Date.now() - Date.parse(f.kickoff) > 48 * 36e5);

// true = ieșit, false = pierdut, null = încă nu știm (sau meci anulat)
export function itemResult(i: any): boolean | null {
  const f = i.fixtures;
  if (isVoid(f) || f.home_goals == null) return null;
  const [kind, line] = i.pick.split("_");
  if (!line) return WIN[i.pick]?.(f.home_goals, f.away_goals) ?? null;
  if (kind in COMBO) return comboWin(kind, line, f.home_goals, f.away_goals);
  if (kind === "ugoals") return f.home_goals + f.away_goals < Number(line);
  if (line.includes("-")) { // interval de goluri, cu tot cu capete
    const first = kind.endsWith("ht"), half = first || kind.endsWith("h2");
    if (half && (f.home_ht == null || f.away_ht == null)) return null;
    const goals = (side: "home" | "away") => first ? f[side + "_ht"] : f[side + "_goals"] - (half ? f[side + "_ht"] : 0);
    const v = kind.length > 2 && kind[0] === "h" ? goals("home") : kind[0] === "a" ? goals("away") : goals("home") + goals("away");
    const [from, to] = line.split("-").map(Number);
    return v >= from && v <= to;
  }
  if (kind === "h2") { // a doua repriză = final minus pauză
    if (f.home_ht == null || f.away_ht == null) return null;
    return f.home_goals + f.away_goals - f.home_ht - f.away_ht > Number(line);
  }
  const part = /^([ha]?)(ht|h2)corners$/.exec(kind); // cornere într-o repriză; cele din prima vin separat, la câteva ore după meci
  if (part) {
    const first = f.half_stats?.corners, all = [f.home_corners, f.away_corners];
    if (!first || all[0] == null || all[1] == null) return null;
    const v = [0, 1].map((i) => part[2] === "ht" ? first[i] : all[i] - first[i]);
    return (part[1] === "h" ? v[0] : part[1] === "a" ? v[1] : v[0] + v[1]) > Number(line);
  }
  const one = /^([ha])(corners|cards|shots|sot|fouls)$/.exec(kind); // o singură echipă
  if (one) {
    const v = f[(one[1] === "h" ? "home_" : "away_") + one[2]];
    return v == null ? null : v > Number(line);
  }
  if (f["home_" + kind] == null || f["away_" + kind] == null) return null;
  return f["home_" + kind] + f["away_" + kind] > Number(line);
}

export function result(t: any): "won" | "lost" | "void" | "open" {
  if (t.manual_result) return t.manual_result;
  const items = t.ticket_items ?? [];
  const played = items.filter((i: any) => !isVoid(i.fixtures));
  const r = played.map(itemResult);
  if (r.includes(false)) return "lost";
  if (items.length && !played.length) return "void";
  if (!r.length || !r.every((x: any) => x === true)) return "open";
  // un meci anulat scade cota: biletul cu bani așteaptă cota recalculată de agenție
  return played.length < items.length && t.odds ? "open" : "won";
}

// amânat, fără să știm încă noua dată
export const isPostponed = (f: any): boolean => f?.status === "PST";

// restul selecțiilor au ieșit, dar un meci a fost anulat
export const needsOdds = (t: any): boolean => {
  const items = t.ticket_items ?? [];
  const played = items.filter((i: any) => !isVoid(i.fixtures));
  return result(t) === "open" && played.length > 0 && played.length < items.length
    && played.every((i: any) => itemResult(i) === true);
};

// rezultatul unui pronostic de la Macheta sau Live
export function pickOutcome(x: any): "won" | "lost" | "void" | "open" {
  if (x.result === "void") return "void";
  if (!CODES.includes(x.pick)) return x.result ?? (isVoid(x.fixtures) ? "void" : "open");
  if (isVoid(x.fixtures)) return "void";
  const r = itemResult(x);
  return r === null ? "open" : r ? "won" : "lost";
}

export const profit = (t: any) =>
  result(t) === "won" ? t.stake * (t.odds - 1) : result(t) === "lost" ? -t.stake : 0;
