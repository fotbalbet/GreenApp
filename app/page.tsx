import Link from "next/link";
import { db, dayKey, hour, TZ } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const today = dayKey(Date.now());
  const q = (await searchParams).d;
  const d = q && /^\d{4}-\d{2}-\d{2}$/.test(q) && !Number.isNaN(Date.parse(q)) ? q : today;
  const start = Date.parse(d + "T00:00:00Z");
  const { data, error } = await db().from("fixtures").select("*, leagues(name, country)")
    .gte("kickoff", new Date(start - 4 * 36e5).toISOString())
    .lt("kickoff", new Date(start + 864e5).toISOString())
    .order("league_id").order("kickoff");
  if (error) return <p>Eroare: {error.message}</p>;

  const groups: Record<string, any[]> = {};
  for (const m of data.filter((m) => dayKey(m.kickoff) === d))
    (groups[`${m.leagues.country}: ${m.leagues.name}`] ??= []).push(m);

  return (
    <>
      <div className="days">
        {[-1, 0, 1, 2, 3, 4, 5, 6].map((i) => {
          const t = Date.now() + i * 864e5, k = dayKey(t);
          const name = i === 0 ? "Azi" : new Date(t).toLocaleDateString("ro-RO", { timeZone: TZ, weekday: "short", day: "numeric" });
          return <Link key={k} href={`/?d=${k}`} className={k === d ? "on" : ""}>{name}</Link>;
        })}
      </div>
      {Object.keys(groups).length === 0 && <p>Nu sunt meciuri în ziua aleasă. Alege altă zi.</p>}
      {Object.entries(groups).map(([league, list]) => (
        <section key={league}>
          <h2>{league}</h2>
          <div className="box">
            {list.map((m) => (
              <Link key={m.id} href={`/meci/${m.id}`} className="row">
                <span className="time">{m.home_goals === null ? hour(m.kickoff) : "Final"}</span>
                <span className="teams">{m.home_name}<br />{m.away_name}</span>
                <b>{m.home_goals ?? ""}<br />{m.away_goals ?? ""}</b>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
