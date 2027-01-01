import { createClient } from "@supabase/supabase-js";
import { api } from "@/lib/api-football";
import { readOdds } from "@/lib/odds";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

// Cotele dinainte de meci, pentru ligile cu meciuri în următoarele zile. O cerere aduce 10 meciuri.
// /api/odds?key=SECRET            următoarele 3 zile, cel mult 120 de cereri
// /api/odds?key=SECRET&probe=1    o singură cerere pe ligă, cu lista agențiilor și a piețelor
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, secret = process.env.SYNC_SECRET;
  if (!secret || q.get("key") !== secret) return Response.json({ error: "Acces interzis" }, { status: 401 });
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
  const started = Date.now(), probe = q.has("probe"), max = Math.min(Number(q.get("max")) || 120, 300);
  const hours = Math.min(Number(q.get("h")) || 72, 168);
  const { data, error } = await db.from("fixtures").select("id, league_id, leagues(name, season)").eq("status", "NS")
    .gt("kickoff", new Date().toISOString()).lt("kickoff", new Date(started + hours * 36e5).toISOString()).order("kickoff").limit(1000);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const ours = new Set(data.map((f) => f.id)), leagues = new Map<number, any>(data.map((f) => [f.league_id, f.leagues]));
  const seen = { bets: new Map<string, string>(), houses: new Map<string, number>() };
  let used = 0, saved = 0, stop = "";
  const failed: string[] = [], empty: string[] = [];
  for (const [id, l] of leagues) {
    let found = 0;
    try {
      for (let page = 1; page <= (probe ? 1 : 20) && used < max && Date.now() - started < 270000; page++) {
        used++;
        const list = await api(`/odds?league=${id}&season=${l.season}&page=${page}`);
        const rows = list.filter((x) => ours.has(x.fixture.id))
          .map((x) => ({ fixture_id: x.fixture.id, data: readOdds(x, seen), updated_at: new Date().toISOString() }))
          .filter((x) => Object.keys(x.data).length);
        if (rows.length) {
          const r = await db.from("odds").upsert(rows);
          if (r.error) { stop = r.error.message; break; }
        }
        found += rows.length;
        if (list.length < 10) break;
        await new Promise((ok) => setTimeout(ok, 250)); // loc și pentru celelalte cereri
      }
    } catch (e) { failed.push(`${l.name}: ${(e as Error).message}`); }
    saved += found;
    if (!found) empty.push(l.name);
    if (stop || used >= max) break;
  }
  return Response.json({ matches: ours.size, saved, used, stop, failed, empty,
    houses: Object.fromEntries(seen.houses), ...(probe ? { other: Object.fromEntries(seen.bets) } : {}) });
}
