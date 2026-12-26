import Link from "next/link";
import LiveRefresh from "@/components/LiveRefresh";
import MatchList from "@/components/MatchList";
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

  const matches = data.filter((m) => dayKey(m.kickoff) === d)
    .map((m) => ({ ...m, time: hour(m.kickoff), title: `${m.leagues.country}: ${m.leagues.name}` }));

  return (
    <>
      <div className="days">
        {[-1, 0, 1, 2, 3, 4, 5, 6].map((i) => {
          const t = Date.now() + i * 864e5, k = dayKey(t);
          const name = i === 0 ? "Azi" : new Date(t).toLocaleDateString("ro-RO", { timeZone: TZ, weekday: "short", day: "numeric" });
          return <Link key={k} href={`/?d=${k}`} className={k === d ? "on" : ""}>{name}</Link>;
        })}
      </div>
      <LiveRefresh />
      <MatchList key={d} matches={matches} />
    </>
  );
}
