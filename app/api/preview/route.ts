import { admin, userId } from "@/lib/server";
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
    const home = f.statistics?.find((t: any) => t.team.id === f.teams.home.id);
    const away = f.statistics?.find((t: any) => t.team.id === f.teams.away.id);
    const val = (t: any, type: string) => {
      const v = t?.statistics.find((x: any) => x.type === type)?.value;
      return v == null ? null : parseFloat(v);
    };
    const stats: Record<string, number[]> = {};
    for (const [name, type] of [["Posesie %", "Ball Possession"], ["xG", "expected_goals"],
      ["Șuturi", "Total Shots"], ["Șuturi pe poartă", "Shots on Goal"], ["Cornere", "Corner Kicks"],
      ["Faulturi", "Fouls"], ["Cartonașe galbene", "Yellow Cards"], ["Cartonașe roșii", "Red Cards"]]) {
      const h = val(home, type), w = val(away, type);
      if (h !== null || w !== null) stats[name] = [h ?? 0, w ?? 0];
    }
    return Response.json({
      status: f.fixture.status.short, elapsed: f.fixture.status.elapsed,
      live_home: f.goals.home, live_away: f.goals.away, live_stats: stats, pred: data?.pred,
    });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
