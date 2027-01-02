import Link from "next/link";
import HomeDay from "@/components/HomeDay";
import Slide from "@/components/Slide";
import LiveRefresh from "@/components/LiveRefresh";
import MatchList from "@/components/MatchList";
import { addDays } from "@/lib/game";
import { isLive } from "@/lib/live";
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
  const { data, error } = await db().from("fixtures").select("id, league_id, kickoff, status, elapsed, home_id, home_name, away_id, away_name, home_goals, away_goals, live_home, live_away, pred, leagues(name, country)")
    .gte("kickoff", new Date(start - 4 * 36e5).toISOString())
    .lt("kickoff", new Date(start + 864e5).toISOString())
    .order("league_id").order("kickoff");
  if (error) return <p>Eroare: {error.message}</p>;
  // ultima știre, dacă e din ultimele 7 zile
  const news = d !== today ? null : (await db().from("news").select("id, title, image")
    .gt("created_at", new Date(Date.now() - 7 * 864e5).toISOString())
    .order("created_at", { ascending: false }).limit(1)).data?.[0];

  const matches = (data as any[]).filter((m) => dayKey(m.kickoff) === d || (d === today && isLive(m))) // și cele de aseară care încă se joacă
    .map((m) => ({ ...m, time: hour(m.kickoff), title: `${m.leagues.country}: ${m.leagues.name}` }));

  const lesson = LESSONS[Math.floor(Date.parse(today) / 864e5) % LESSONS.length]; // alta în fiecare zi

  // de ieri până peste 6 zile; la o dată mai îndepărtată, zilele din jurul ei și butonul „Azi”
  const far = d < addDays(today, -1) || d > addDays(today, 6);
  const week = [-1, 0, 1, 2, 3, 4, 5, 6].map((i) => addDays(far ? d : today, i));
  const days = !far || week.includes(today) ? week : d > today ? [today, ...week] : [...week, today];
  const strip = news ? (
    <Link href={`/stiri/${news.id}`} className="strip">
      {news.image && <img src={newsImage(news.image)} alt="" />}
      <span><small>Știri în cifre</small><b>{news.title}</b></span>
    </Link>
  ) : d === today && <Link href={`/invata/${lesson.slug}`} className="strip"><span><small>Învață cifrele</small><b>{lesson.title}</b></span></Link>;

  return (
    <>
      <div className="dayrow">
        <HomeDay day={d} today={today} />
        <Slide on={d} label="Zilele">
          {days.map((k) => <Link key={k} href={k === today ? "/" : `/?d=${k}`} aria-current={k === d ? "date" : undefined}>{k === today ? "Azi"
            : new Date(k + "T12:00:00Z").toLocaleDateString("ro-RO", { timeZone: TZ, weekday: "short", day: "numeric", ...(far ? { month: "short" } : {}) })}</Link>)}
        </Slide>
      </div>
      <LiveRefresh />
      <MatchList key={d} matches={matches} news={strip} />
      {d < FIRST_DAY && matches.length > 0 && <p><small className="hint">Pronosticurile de dinainte de meci se păstrează din 27 decembrie 2026. Pentru zilele mai vechi vezi doar scorurile.</small></p>}
    </>
  );
}
