import { createClient } from "@supabase/supabase-js";
import { allStats, api, matchEvents, statsRow, LEAGUES, NEW_LEAGUES, NEW_NAMES } from "@/lib/api-football";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

// /api/sync?key=SECRET          meciurile sezonului curent + statistici
// /api/sync?key=SECRET&list=Italy  campionatele unei țări: număr, nume, sezon și ce statistici au
// /api/sync?key=SECRET&prev=1   și sezoanele trecute, la toate campionatele
export async function GET(req: Request) {
  const url = new URL(req.url);
  const secret = process.env.SYNC_SECRET;
  if (!secret || url.searchParams.get("key") !== secret)
    return Response.json({ error: "Acces interzis" }, { status: 401 });

  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
  const check = (r: { error: { message: string } | null }) => {
    if (r.error) throw new Error(r.error.message);
  };
  const failed: string[] = [];
  const started = Date.now();
  let matches = 0, stats = 0;

  try {
    // cu &only=stats sare peste meciuri și aduce doar statisticile
    if (url.searchParams.get("only") !== "stats") {
      const every = await api("/leagues?current=true"), want = url.searchParams.get("list");
      const about = (x: any) => { const s = x.seasons.find((s: any) => s.current); return [x.league.id, x.country.name, x.league.name, x.league.type, s.start, s.end, !!s.coverage?.fixtures?.statistics_fixtures, !!s.coverage?.odds]; };
      if (want) return Response.json(every.filter((x) => want === "all" || want.split(",").includes(x.country.name)).map(about));
      const current = every.filter((x) => LEAGUES.includes(x.league.id));
      for (const id of Object.keys(NEW_NAMES)) if (!current.some((x) => x.league.id === Number(id))) failed.push(`${id} nu are sezon în curs`);

      for (const item of current) {
        const country = (item.country.name as string).replaceAll("-", " "), expected = NEW_LEAGUES[item.league.id];
        if (expected && expected !== country) { failed.push(`${item.league.id} e ${country}: ${item.league.name}, nu ${expected}`); continue; }
        if (NEW_NAMES[item.league.id] && !NEW_NAMES[item.league.id].test(item.league.name)) { failed.push(`${item.league.id} e ${country}: ${item.league.name}, alt nume`); continue; }
        const now = item.seasons.find((s: any) => s.current), season: number = now.year;
        try {
          check(await db.from("leagues").upsert({
            id: item.league.id, name: item.league.name, country, season,
          }));
          // fiecare campionat are nevoie de două sezoane jucate; dacă nu avem meciuri mai vechi de un an, le aducem o dată
          let prev = url.searchParams.has("prev");
          if (!prev) {
            const old = await db.from("fixtures").select("id").eq("league_id", item.league.id)
              .lt("kickoff", new Date(Date.now() - 365 * 864e5).toISOString()).limit(1);
            check(old); prev = !old.data?.length;
          }
          // sezonul nou încă nu a început (Brazilia, Norvegia, Suedia iarna): ultimele două jucate sunt cele dinainte
          const waiting = Date.parse(now.start) > Date.now();
          const seasons = !prev ? [season] : waiting ? [season - 2, season - 1, season] : [season - 1, season];
          for (const s of seasons) {
            const list = await api(`/fixtures?league=${item.league.id}&season=${s}`);
            const rows = list.map((f) => ({
              id: f.fixture.id, league_id: item.league.id, kickoff: f.fixture.date,
              status: f.fixture.status.short, referee: f.fixture.referee?.split(",")[0] ?? null,
              home_id: f.teams.home.id, home_name: f.teams.home.name,
              away_id: f.teams.away.id, away_name: f.teams.away.name,
              // scorul după 90 de minute
              home_goals: f.score.fulltime.home, away_goals: f.score.fulltime.away,
            home_ht: f.score.halftime.home, away_ht: f.score.halftime.away,
              updated_at: new Date().toISOString(),
            }));
            if (rows.length) check(await db.from("fixtures").upsert(rows));
            matches += rows.length;
          }
        } catch (e) {
          failed.push(`${item.league.name}: ${(e as Error).message}`);
        }
      }
    }

    // Cornere, cartonașe, șuturi, faulturi: până la 1000 de meciuri la o rulare, câte 20 într-o singură cerere
    const { data: pending, error } = await db.from("fixtures")
      .select("id, kickoff")
      .in("status", ["FT", "AET", "PEN"]).eq("fouls_synced", false)
      .not("league_id", "in", "(43,50,51)") // National League nu are statistici
      .order("kickoff", { ascending: false }).limit(1000);
    check({ error });
    for (let n = 0; n < (pending ?? []).length && Date.now() - started < 200000; n += 20) {
      const part = pending!.slice(n, n + 20);
      const list = await api(`/fixtures?ids=${part.map((f) => f.id).join("-")}`);
      // păstrăm și restul statisticilor, cu golurile și cartonașele pe minute, ca să nu mai cerem o dată meciurile
      const raw = list.flatMap((x) => {
        const side = (id: number) => x.statistics?.find((t: any) => t.team.id === id)?.statistics;
        const full_time = allStats(side(x.teams.home.id), side(x.teams.away.id)), events = matchEvents(x);
        return full_time || events ? [{ fixture_id: x.fixture.id, full_time, events, updated_at: new Date().toISOString() }] : [];
      });
      if (raw.length) check(await db.from("match_stats").upsert(raw));
      await Promise.all(part.map(async (f) => {
        const row = statsRow(list.find((x) => x.fixture.id === f.id) ?? {});
        if (!row) {
          if (Date.now() - Date.parse(f.kickoff) < 3 * 864e5) return; // pot apărea mai târziu; la meciurile vechi renunțăm
        }
        check(await db.from("fixtures").update(row ?? { stats_synced: true, sot_synced: true, fouls_synced: true }).eq("id", f.id));
        if (row) stats++;
      }));
    }
    return Response.json({ matches, stats, failed });
  } catch (e) {
    return Response.json({ error: (e as Error).message, matches, stats, failed }, { status: 500 });
  }
}
