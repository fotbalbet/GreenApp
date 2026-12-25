import { db, history } from "@/lib/db";
import { train, predict } from "@/lib/calcul";

export async function bestPicks() {
  const { data } = await db().from("fixtures").select("*")
    .eq("status", "NS")
    .gt("kickoff", new Date().toISOString())
    .lt("kickoff", new Date(Date.now() + 2 * 864e5).toISOString())
    .order("kickoff").limit(400);
  const list = data ?? [];
  const ids = [...new Set(list.map((m) => m.league_id as number))];
  const models = new Map(await Promise.all(ids.map(async (l) => [l, train(await history(l))] as const)));

  return list.flatMap((m) => {
    const p = predict(models.get(m.league_id)!, m.home_id, m.away_id);
    if (!p || p.lowData) return [];
    const k = (["home", "away", "over25", "gg"] as const).reduce((a, b) => (p[b] > p[a] ? b : a));
    return [{ m, k, v: p[k] }];
  }).sort((a, b) => b.v - a.v).slice(0, 15);
}
