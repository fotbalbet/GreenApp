import Link from "next/link";
import Ask from "@/components/Ask";
import { dayKey, hour } from "@/lib/db";
import { LABELS } from "@/lib/calcul";
import { bestPicks } from "@/lib/best";

export const revalidate = 900; // recalculat cel mult o dată la 15 minute
export const maxDuration = 60;

export default async function Top() {
  const best = await bestPicks();

  return (
    <>
      <Link href="/rezumat" className="strip"><span><small>Rezumatul zilei</small><b>Câte au ieșit ieri?</b></span></Link>
      <h2>Top 15 pentru următoarele 48 de ore <Ask to="ce-inseamna-70" /></h2>
      <div className="box">
        {best.map(({ m, k, v }) => (
          <Link key={m.id} href={`/meci/${m.id}`} className="row">
            <span className="teams">{m.home_name} – {m.away_name}<br />
              <small>{dayKey(m.kickoff).slice(8)}.{dayKey(m.kickoff).slice(5, 7)}, {hour(m.kickoff)} · {LABELS[k]}</small></span>
            <b className="pct">{v}%</b>
          </Link>
        ))}
        {best.length === 0 && <div className="row">Nu sunt destule date încă.</div>}
      </div>
    </>
  );
}
