import { db, dayKey } from "@/lib/db";
import { itemResult, isVoid, pickOutcome } from "@/lib/result";
import type { LABELS } from "@/lib/calcul";

type Outcome = "won" | "lost" | "void" | "open";
export type Item = { id: string; m: any; pick: string; p?: number; odds?: number; main?: boolean; r: Outcome };
export const FIRST_DAY = "2026-12-27"; // de atunci se păstrează procentele de dinainte de meci

const KEYS = ["home", "away", "over25", "gg"] as const;
export type TopKey = (typeof KEYS)[number] & keyof typeof LABELS;
// același pronostic ca în Top 15: cel mai mare procent dintre cele patru
export const topPick = (p: any): TopKey => KEYS.reduce((a, b) => (p[b] > p[a] ? b : a));

export const tally = (list: Item[]) => {
  const won = list.filter((x) => x.r === "won").length, lost = list.filter((x) => x.r === "lost").length;
  return { won, lost, done: won + lost, open: list.filter((x) => x.r === "open").length };
};

// Ce s-a ales din procentele salvate înainte de meci (nu se mai recalculează după fluierul de start)
export async function summary(day: string): Promise<{ top: Item[]; macheta: Item[] }> {
  const start = Date.parse(day + "T00:00:00Z");
  const from = new Date(start - 4 * 36e5).toISOString(), to = new Date(start + 864e5).toISOString();
  const [fx, picks] = await Promise.all([
    db().from("fixtures").select("*, leagues(name, country)").gte("kickoff", from).lt("kickoff", to)
      .not("pred", "is", null).order("kickoff").limit(1000),
    db().from("admin_picks").select("*, fixtures!inner(*, leagues(name, country))").eq("section", "macheta")
      .gte("fixtures.kickoff", from).lt("fixtures.kickoff", to).order("id"),
  ]);
  if (fx.error || picks.error) throw new Error((fx.error ?? picks.error)!.message);

  const top = fx.data.filter((m) => dayKey(m.kickoff) === day && !m.pred.lowData).map((m): Item => {
    const pick = topPick(m.pred), r = itemResult({ pick, fixtures: m });
    return { id: `t${m.id}`, m, pick, p: m.pred[pick], r: isVoid(m) ? "void" : r === null ? "open" : r ? "won" : "lost" };
  }).sort((a, b) => b.p! - a.p!).slice(0, 15);
  const macheta = picks.data.filter((x: any) => dayKey(x.fixtures.kickoff) === day).map((x: any): Item =>
    ({ id: `m${x.id}`, m: x.fixtures, pick: x.pick, odds: x.odds ?? undefined, main: x.main, r: pickOutcome(x) }));
  return { top, macheta };
}

// Top 15 pentru meciurile neîncepute din următoarele ore
export async function nextTop(hours: number): Promise<Item[]> {
  const { data, error } = await db().from("fixtures").select("*, leagues(name, country)").in("status", ["NS", "TBD"])
    .gt("kickoff", new Date().toISOString()).lt("kickoff", new Date(Date.now() + hours * 36e5).toISOString())
    .not("pred", "is", null).order("kickoff").limit(1000);
  if (error) throw new Error(error.message);
  return data.filter((m) => !m.pred.lowData).map((m): Item => {
    const pick = topPick(m.pred);
    return { id: `t${m.id}`, m, pick, p: m.pred[pick], r: "open" };
  }).sort((a, b) => b.p! - a.p!).slice(0, 15);
}
