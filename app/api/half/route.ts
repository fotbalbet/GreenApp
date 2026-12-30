import { createClient } from "@supabase/supabase-js";
import { allStats, api, halfRow } from "@/lib/api-football";

export const maxDuration = 300;
export const dynamic = "force-dynamic";

const SINCE = "2026-07-01"; // doar sezonul acesta
const MAIN = [283, 39, 140, 135, 78, 61, 2, 3, 848, 88, 94, 40, 203, 144, 179]; // ligile mari, primele la rând

// Statisticile primei reprize: o cerere pentru fiecare meci
// /api/half?key=SECRET&probe=1   câte un meci din fiecare ligă, cu detalii
// /api/half?key=SECRET&n=300     următoarele n meciuri
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, secret = process.env.SYNC_SECRET;
  if (!secret || q.get("key") !== secret) return Response.json({ error: "Acces interzis" }, { status: 401 });
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
  const started = Date.now(), probe = q.has("probe"), n = Math.min(Math.max(Number(q.get("n")) || 20, 1), 600);
  const pending = () => db.from("fixtures").select("id, league_id, kickoff, home_corners, away_corners")
    .eq("half_synced", false).not("home_goals", "is", null).not("home_corners", "is", null).gte("kickoff", SINCE)
    .order("kickoff", { ascending: false });

  const main = await pending().in("league_id", MAIN).limit(probe ? 1000 : n);
  const rest = main.error || (!probe && main.data.length >= n) ? main : await pending().not("league_id", "in", `(${MAIN})`).limit(1000);
  const error = main.error ?? rest.error;
  if (error) return Response.json({ error: error.message }, { status: 500 });
  let list = rest === main ? main.data! : [...main.data!, ...rest.data!];
  if (probe) list = list.filter((f, i) => list.findIndex((x) => x.league_id === f.league_id) === i);
  else list = list.slice(0, n);

  let got = 0, missing = 0, sample: unknown = null, stop = "";
  const leagues: Record<number, string> = {};
  // câte 3 pe secundă, ca să rămână loc și pentru celelalte cereri
  for (let i = 0; i < list.length && !stop && Date.now() - started < 270000; i += 3) {
    const tick = Date.now();
    await Promise.all(list.slice(i, i + 3).map(async (f) => {
      try {
        const teams = await api(`/fixtures/statistics?fixture=${f.id}&half=true`);
        if (probe && !sample && teams.length) sample = teams[0];
        const half = halfRow(teams, f);
        leagues[f.league_id] = half ? JSON.stringify(half) : "lipsă";
        if (half) got++; else missing++;
        if (!half && Date.now() - Date.parse(f.kickoff) < 3 * 864e5) return; // poate apare mai târziu
        const first_half = allStats(teams[0]?.statistics_1h, teams[1]?.statistics_1h);
        if (first_half) {
          const s = await db.from("match_stats").upsert({ fixture_id: f.id, first_half, updated_at: new Date().toISOString() });
          if (s.error) { stop = s.error.message; return; }
        }
        const r = await db.from("fixtures").update({ half_stats: half, half_synced: true }).eq("id", f.id);
        if (r.error) stop = r.error.message;
      } catch (e) { stop = (e as Error).message; } // de obicei limita de cereri: continuăm data viitoare
    }));
    await new Promise((ok) => setTimeout(ok, Math.max(0, 1000 - (Date.now() - tick))));
  }
  return Response.json({ got, missing, stop, ...(probe ? { leagues, sample } : {}) });
}
