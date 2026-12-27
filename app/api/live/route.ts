import { admin } from "@/lib/server";
import { api, LEAGUES } from "@/lib/api-football";
import { LIVE } from "@/lib/live";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.SYNC_SECRET;
  if (!secret || new URL(req.url).searchParams.get("key") !== secret)
    return Response.json({ error: "Acces interzis" }, { status: 401 });
  const db = admin();
  const now = Date.now();
  // meciuri care ar putea fi în desfășurare
  const { data, error } = await db.from("fixtures").select("id")
    .gt("kickoff", new Date(now - 4 * 36e5).toISOString())
    .lte("kickoff", new Date(now).toISOString())
    .in("status", ["NS", ...LIVE]);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  if (!data.length) return Response.json({ live: 0 });

  const live = (await api("/fixtures?live=all")).filter((f) => LEAGUES.includes(f.league.id));
  for (const f of live)
    await db.from("fixtures").update({
      status: f.fixture.status.short, elapsed: f.fixture.status.elapsed,
      live_home: f.goals.home, live_away: f.goals.away,
      home_ht: f.score.halftime.home, away_ht: f.score.halftime.away,
    }).eq("id", f.fixture.id);

  // statistici live doar pentru meciurile postate în secțiunea Live
  const posted = await db.from("admin_picks").select("fixture_id").eq("section", "live")
    .in("fixture_id", live.map((f) => f.fixture.id));
  const ids = [...new Set((posted.data ?? []).map((p) => p.fixture_id))];
  // o singură cerere aduce statisticile pentru până la 20 de meciuri
  const detailed: any[] = [];
  for (let n = 0; n < ids.length; n += 20)
    detailed.push(...await api(`/fixtures?ids=${ids.slice(n, n + 20).join("-")}`));
  for (const match of detailed) {
    const id = match.fixture.id;
    const home = match.statistics?.find((t: any) => t.team.id === match.teams.home.id);
    const away = match.statistics?.find((t: any) => t.team.id === match.teams.away.id);
    if (!home || !away) continue;
    // valorile pot veni ca număr, "55%" sau "1.23"; null = API-ul nu le oferă
    const val = (t: any, type: string) => {
      const v = t.statistics.find((x: any) => x.type === type)?.value;
      return v == null ? null : parseFloat(v);
    };
    const stats: Record<string, number[]> = {};
    for (const [name, type] of [["Posesie %", "Ball Possession"], ["xG", "expected_goals"],
      ["Șuturi", "Total Shots"], ["Șuturi pe poartă", "Shots on Goal"], ["Cornere", "Corner Kicks"],
      ["Faulturi", "Fouls"], ["Cartonașe galbene", "Yellow Cards"], ["Cartonașe roșii", "Red Cards"]]) {
      const h = val(home, type), a = val(away, type);
      if (h !== null || a !== null) stats[name] = [h ?? 0, a ?? 0];
    }
    await db.from("fixtures").update({ live_stats: stats }).eq("id", id);
  }

  // cele care nu mai apar live: aducem starea finală
  const seen = new Set(live.map((f) => f.fixture.id));
  const gone = data.map((m) => m.id).filter((id) => !seen.has(id)).slice(0, 40);
  for (let n = 0; n < gone.length; n += 20) {
    for (const f of await api(`/fixtures?ids=${gone.slice(n, n + 20).join("-")}`)) {
      const status = f.fixture.status.short;
      if (status === "NS" || LIVE.includes(status)) continue;
      await db.from("fixtures").update({
        status, elapsed: null,
        home_goals: f.score.fulltime.home, away_goals: f.score.fulltime.away,
        home_ht: f.score.halftime.home, away_ht: f.score.halftime.away,
      }).eq("id", f.fixture.id);
    }
  }
  return Response.json({ live: live.length, checked: gone.length });
}
