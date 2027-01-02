import { admin } from "@/lib/server";
import { history } from "@/lib/db";
import { fillGame } from "@/lib/game-server";
import { extraPct, train, predict } from "@/lib/calcul";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  const secret = process.env.SYNC_SECRET;
  if (!secret || new URL(req.url).searchParams.get("key") !== secret)
    return Response.json({ error: "Acces interzis" }, { status: 401 });
  const db = admin();
  const { data, error } = await db.from("fixtures").select("id, league_id, home_id, away_id")
    .eq("status", "NS").gt("kickoff", new Date().toISOString())
    .lt("kickoff", new Date(Date.now() + 7 * 864e5).toISOString()).order("kickoff").limit(1000);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  let done = 0;
  for (const league of new Set(data.map((m) => m.league_id))) {
    const past = await history(league), model = train(past);
    await Promise.all(data.filter((m) => m.league_id === league).map(async (m) => {
      const p = predict(model, m.home_id, m.away_id);
      if (!p) return;
      await db.from("fixtures").update({ pred: p, pred_extra: extraPct(past, m.home_id, m.away_id) }).eq("id", m.id);
      done++;
    }));
  }
  let game = 0;
  try { game = await fillGame(); } catch (e) { console.error("meciurile jocului", e); }
  return Response.json({ done, game });
}
