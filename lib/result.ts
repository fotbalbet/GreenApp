export const WIN: Record<string, (h: number, a: number) => boolean> = {
  home: (h, a) => h > a, draw: (h, a) => h === a, away: (h, a) => h < a,
  over15: (h, a) => h + a > 1, over25: (h, a) => h + a > 2, over35: (h, a) => h + a > 3,
  gg: (h, a) => h > 0 && a > 0,
  dc1x: (h, a) => h >= a, dcx2: (h, a) => h <= a, dc12: (h, a) => h !== a,
  homescores: (h) => h > 0, awayscores: (_, a) => a > 0,
  dc1xo: (h, a) => h >= a && h + a > 1, dcx2o: (h, a) => h <= a && h + a > 1,
  home2: (h) => h > 1, away2: (_, a) => a > 1,
};

// true = ieșit, false = pierdut, null = încă nu știm
export function itemResult(i: any): boolean | null {
  const f = i.fixtures;
  if (f.home_goals === null) return null;
  const [kind, line] = i.pick.split("_");
  if (!line) return WIN[i.pick](f.home_goals, f.away_goals);
  if (kind === "hcards" || kind === "acards") {
    const v = f[kind === "hcards" ? "home_cards" : "away_cards"];
    return v === null ? null : v > Number(line);
  }
  if (f["home_" + kind] === null) return null;
  return f["home_" + kind] + f["away_" + kind] > Number(line);
}

export function result(t: any): "won" | "lost" | "void" | "open" {
  if (t.manual_result) return t.manual_result;
  const r = (t.ticket_items ?? []).map(itemResult);
  if (r.includes(false)) return "lost";
  return r.length && r.every((x: any) => x === true) ? "won" : "open";
}

export const profit = (t: any) =>
  result(t) === "won" ? t.stake * (t.odds - 1) : result(t) === "lost" ? -t.stake : 0;
