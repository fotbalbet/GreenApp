import Link from "next/link";
import HomeDay from "@/components/HomeDay";
import LiveRefresh from "@/components/LiveRefresh";
import MatchList from "@/components/MatchList";
import { db, dayKey, hour, TZ } from "@/lib/db";
import { LESSONS } from "@/lib/lessons";
import { newsImage } from "@/lib/news";
import { FIRST_DAY } from "@/lib/summary";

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
  // ultima știre, dacă e din ultimele 7 zile
  const news = d !== today ? null : (await db().from("news").select("id, title, image")
    .gt("created_at", new Date(Date.now() - 7 * 864e5).toISOString())
    .order("created_at", { ascending: false }).limit(1)).data?.[0];

  const matches = data.filter((m) => dayKey(m.kickoff) === d)
    .map((m) => ({ ...m, time: hour(m.kickoff), title: `${m.leagues.country}: ${m.leagues.name}` }));

  const lesson = LESSONS[Math.floor(Date.parse(today) / 864e5) % LESSONS.length]; // alta în fiecare zi

  return (
    <>
      <HomeDay day={d} today={today} />
      <div className="days" style={{ marginTop: 8 }}>
        {[-1, 0, 1, 2, 3, 4, 5, 6].map((i) => {
          const t = Date.now() + i * 864e5, k = dayKey(t);
          const name = i === 0 ? "Azi" : new Date(t).toLocaleDateString("ro-RO", { timeZone: TZ, weekday: "short", day: "numeric" });
          return <Link key={k} href={`/?d=${k}`} className={k === d ? "on" : ""}>{name}</Link>;
        })}
      </div>
      {news && (
        <Link href={`/stiri/${news.id}`} className="strip">
          {news.image && <img src={newsImage(news.image)} alt="" />}
          <span><small>Știri în cifre</small><b>{news.title}</b></span>
        </Link>
      )}
      {!news && d === today && <Link href={`/invata/${lesson.slug}`} className="strip"><span><small>Învață cifrele</small><b>{lesson.title}</b></span></Link>}
      <LiveRefresh />
      <MatchList key={d} matches={matches} />
      {d < FIRST_DAY && matches.length > 0 && <p><small className="hint">Pronosticurile de dinainte de meci se păstrează din 27 decembrie 2026. Pentru zilele mai vechi vezi doar scorurile.</small></p>}
    </>
  );
}
