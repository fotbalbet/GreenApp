import Link from "next/link";
import { db, history, dayKey, hour } from "@/lib/db";
import { train, predict, LABELS } from "@/lib/calcul";

export const revalidate = 900; // recalculat cel mult o dată la 15 minute
export const maxDuration = 60;

export default async function Top() {
  const { data } = await db().from("fixtures").select("*")
    .eq("status", "NS")
    .gt("kickoff", new Date().toISOString())
    .lt("kickoff", new Date(Date.now() + 2 * 864e5).toISOString())
    .order("kickoff").limit(400);
  const list = data ?? [];
  const ids = [...new Set(list.map((m) => m.league_id as number))];
  const models = new Map(await Promise.all(ids.map(async (l) => [l, train(await history(l))] as const)));

  const best = list.flatMap((m) => {
    const p = predict(models.get(m.league_id)!, m.home_id, m.away_id);
    if (!p || p.lowData) return [];
    const k = (["home", "away", "over25", "gg"] as const).reduce((a, b) => (p[b] > p[a] ? b : a));
    return [{ m, k, v: p[k] }];
  }).sort((a, b) => b.v - a.v).slice(0, 15);

  return (
    <>
      <h2>Top 15 pentru următoarele 48 de ore</h2>
      <div className="box">
        {best.map(({ m, k, v }) => (
          <Link key={m.id} href={`/meci/${m.id}`} className="row">
            <span className="teams">{m.home_name} – {m.away_name}<br />
              <small>{dayKey(m.kickoff).slice(8)}.{dayKey(m.kickoff).slice(5, 7)}, {hour(m.kickoff)} · {LABELS[k]}</small></span>
            <b>{v}%</b>
          </Link>
        ))}
        {best.length === 0 && <div className="row">Nu sunt destule date încă.</div>}
      </div>
    </>
  );
}
