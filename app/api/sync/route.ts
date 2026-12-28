import { createClient } from "@supabase/supabase-js";
import { api, statsRow, LEAGUES } from "@/lib/api-football";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

// /api/sync?key=SECRET          meciurile sezonului curent + statistici
// /api/sync?key=SECRET&prev=1   și sezonul trecut (o singură dată)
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
      const current = (await api("/leagues?current=true")).filter((x) => LEAGUES.includes(x.league.id));

      for (const item of current) {
        const season: number = item.seasons.find((s: any) => s.current).year;
        try {
          check(await db.from("leagues").upsert({
            id: item.league.id, name: item.league.name, country: item.country.name, season,
          }));
          const seasons = url.searchParams.has("prev") ? [season - 1, season] : [season];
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

    // Cornere, cartonașe, șuturi: până la 1000 de meciuri la o rulare, câte 20 într-o singură cerere
    const { data: pending, error } = await db.from("fixtures")
      .select("id, home_id, away_id, kickoff, stats_synced")
      .in("status", ["FT", "AET", "PEN"]).eq("sot_synced", false)
      .not("league_id", "in", "(43,50,51)") // National League nu are statistici
      .order("kickoff", { ascending: false }).limit(1000);
    check({ error });
    let single = 0;

    for (let n = 0; n < (pending ?? []).length && Date.now() - started < 200000; n += 20) {
      const part = pending!.slice(n, n + 20);
      const list = await api(`/fixtures?ids=${part.map((f) => f.id).join("-")}`);
      await Promise.all(part.map(async (f) => {
        let row = statsRow(list.find((x) => x.fixture.id === f.id) ?? {});
        if (!row) {
          if (Date.now() - Date.parse(f.kickoff) < 3 * 864e5) return; // pot apărea mai târziu
          // meci vechi fără statistici: mai întrebăm o dată separat, apoi renunțăm
          if (!f.stats_synced) {
            if (++single > 100) return;
            row = statsRow({ teams: { home: { id: f.home_id }, away: { id: f.away_id } }, statistics: await api(`/fixtures/statistics?fixture=${f.id}`) });
          }
        }
        check(await db.from("fixtures").update(row ?? { stats_synced: true, sot_synced: true }).eq("id", f.id));
        if (row) stats++;
      }));
    }
    return Response.json({ matches, stats, failed });
  } catch (e) {
    return Response.json({ error: (e as Error).message, matches, stats, failed }, { status: 500 });
  }
}
