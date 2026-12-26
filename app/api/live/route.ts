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
    }).eq("id", f.fixture.id);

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
      }).eq("id", f.fixture.id);
    }
  }
  return Response.json({ live: live.length, checked: gone.length });
}
