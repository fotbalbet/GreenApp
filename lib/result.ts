const WIN: Record<string, (h: number, a: number) => boolean> = {
  home: (h, a) => h > a, draw: (h, a) => h === a, away: (h, a) => h < a,
  over15: (h, a) => h + a > 1, over25: (h, a) => h + a > 2, over35: (h, a) => h + a > 3,
  gg: (h, a) => h > 0 && a > 0,
};

export function result(t: any): "won" | "lost" | "void" | "open" {
  if (t.manual_result) return t.manual_result;
  const r = (t.ticket_items ?? []).map((i: any) =>
    i.fixtures.home_goals === null ? null : WIN[i.pick](i.fixtures.home_goals, i.fixtures.away_goals));
  if (r.includes(false)) return "lost";
  return r.length && r.every((x: any) => x === true) ? "won" : "open";
}

export const profit = (t: any) =>
  result(t) === "won" ? t.stake * (t.odds - 1) : result(t) === "lost" ? -t.stake : 0;
