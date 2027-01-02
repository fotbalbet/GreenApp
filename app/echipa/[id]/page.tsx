import Link from "next/link";
import { notFound } from "next/navigation";
import { Logo, TeamStar } from "@/components/fav";
import TeamForm, { type Game } from "@/components/TeamForm";
import { db, dayKey, hour, TZ } from "@/lib/db";

export const dynamic = "force-dynamic";

const COLUMNS = ["id", "league_id", "kickoff", "status", "half_corners:half_stats->corners", ...["id", "name", "goals", "ht", "corners", "cards", "shots", "sot"].flatMap((k) => [`home_${k}`, `away_${k}`])].join(", ");

// Pagina unei echipe: ce a făcut în ultimele meciuri din liga ei și ce urmează
export default async function Team({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ liga?: string }> }) {
  const id = Number((await params).id), wanted = Number((await searchParams).liga);
  if (!Number.isInteger(id)) notFound();
  const mine = `home_id.eq.${id},away_id.eq.${id}`;
  const [done, next] = await Promise.all([
    db().from("fixtures").select(COLUMNS).or(mine).not("home_goals", "is", null).not("status", "in", "(AWD,ABD,WO)").order("kickoff", { ascending: false }).limit(80),
    db().from("fixtures").select(COLUMNS).or(mine).eq("status", "NS").gt("kickoff", new Date().toISOString()).order("kickoff").limit(3)]);
  if (done.error || next.error) throw new Error((done.error ?? next.error)!.message); // baza de date nu răspunde: nu e „pagină inexistentă”
  const all = (done.data ?? []) as any[], soon = (next.data ?? []) as any[];
  const one = all[0] ?? soon[0];
  if (!one) notFound();
  // competițiile nu se amestecă: cea din care vii, altfel cea cu cele mai multe meciuri
  const count = new Map<number, number>();
  for (const x of [...all, ...soon]) count.set(x.league_id, (count.get(x.league_id) ?? 0) + 1);
  const leagues = [...count].sort((a, b) => b[1] - a[1]).map(([l]) => l), league = count.has(wanted) ? wanted : leagues[0];
  const { data: info } = await db().from("leagues").select("id, name, country, standings").in("id", leagues);
  const at = info?.find((l) => l.id === league);
  const place = ((at?.standings ?? []) as any[]).flatMap((g) => g.rows).find((r) => r.id === id);
  const name = one.home_id === id ? one.home_name : one.away_name;

  const games: Game[] = all.filter((x) => x.league_id === league).map((x) => {
    const home = x.home_id === id, us = home ? "home_" : "away_", them = home ? "away_" : "home_";
    const pair = (k: string): [number, number] | null => x[us + k] == null || x[them + k] == null ? null : [x[us + k], x[them + k]];
    // un meci fără niciun șut nu are, de fapt, statistici
    const real = x.home_shots + x.away_shots > 0;
    return { id: x.id, home, rival: x[them + "name"], score: `${x.home_goals}-${x.away_goals}`,
      date: new Date(x.kickoff).toLocaleDateString("ro-RO", { timeZone: TZ, day: "numeric", month: "short" }).replace(".", ""),
      goals: pair("goals")!, ht: pair("ht"), corners: pair("corners"), half: x.half_corners ? (home ? x.half_corners : [x.half_corners[1], x.half_corners[0]]) : null, cards: pair("cards"), shots: real ? pair("shots") : null, sot: real ? pair("sot") : null };
  });

  return (
    <>
      <div className="jump-top" />
      <div className="thead">
        <TeamStar id={id} name={name} />
        <div><h1>{name}</h1>
          <small>{at?.country}: {at?.name}{place && ` · locul ${place.rank} · ${place.pts} puncte`}</small></div>
      </div>
      {leagues.length > 1 && <div className="tabs" style={{ background: "var(--card)", marginBottom: 10 }}>{leagues.slice(0, 3).map((l) =>
        <Link key={l} replace href={`/echipa/${id}?liga=${l}`} aria-current={l === league ? "page" : undefined}>{info?.find((x) => x.id === l)?.name}</Link>)}</div>}
      <TeamForm key={league} name={name} games={games} />
      {soon.length > 0 && <>
        <h2>Urmează</h2>
        <div className="box">{soon.map((x) => (
          <Link className="row" key={x.id} href={`/meci/${x.id}`}>
            <span className="teams"><Logo type="teams" id={x.home_id === id ? x.away_id : x.home_id} />{x.home_id === id ? x.away_name : x.home_name}<br />
              <small>{dayKey(x.kickoff).split("-").reverse().join(".")}, {hour(x.kickoff)} · {x.home_id === id ? "acasă" : "în deplasare"}</small></span>
            <span aria-hidden="true">›</span>
          </Link>))}</div>
      </>}
    </>
  );
}
