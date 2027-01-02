import { admin, userId } from "@/lib/server";
import { liveStats } from "@/lib/live-stats";
import { api } from "@/lib/api-football";

export async function GET(req: Request) {
  const user = await userId(req);
  const a = user ? await admin().from("admins").select("user_id").eq("user_id", user).maybeSingle() : null;
  if (!a?.data) return Response.json({ error: "Acces interzis" }, { status: 403 });
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return Response.json({ error: "Meci greșit" }, { status: 400 });
  try {
    const [f] = await api(`/fixtures?ids=${id}`); // o singură cerere: scor și statistici
    const { data } = await admin().from("fixtures").select("pred").eq("id", id).maybeSingle();
    return Response.json({
      status: f.fixture.status.short, elapsed: f.fixture.status.elapsed,
      live_home: f.goals.home, live_away: f.goals.away, live_stats: liveStats(f), pred: data?.pred,
    });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
