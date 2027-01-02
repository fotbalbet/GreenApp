import { admin, push, wants } from "@/lib/server";
import { api, halfRow, statsRow } from "@/lib/api-football";
import { result } from "@/lib/result";
import { remindGame } from "@/lib/game-server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.SYNC_SECRET;
  if (!secret || new URL(req.url).searchParams.get("key") !== secret)
    return Response.json({ error: "Acces interzis" }, { status: 401 });
  const db = admin();
  try { await remindGame(); } catch (e) { console.error("amintire joc", e); }
  const { data, error } = await db.from("tickets").select("*, ticket_items(*, fixtures(*))")
    .eq("notified_result", false).order("created_at", { ascending: false }).limit(200);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const items = data.flatMap((t) => t.ticket_items.map((i: any) => ({ ...i, user: t.user_id })));
  const now = Date.now();

  // 1. rezultate proaspete doar pentru meciurile de pe bilete
  const due = [...new Set(items.filter((i) => {
    const f = i.fixtures, age = now - Date.parse(f.kickoff);
    const [kind, line] = i.pick.split("_");
    const missing = f.home_goals === null || (line && (
      (/corners|cards|shots|sot|fouls/.test(kind) && !f.stats_synced) || (kind.includes("sot") && !f.sot_synced) || (/(ht|h2)$/.test(kind) && f.home_ht === null)));
    return missing && age > 105 * 6e4 && age < 2 * 864e5;
  }).map((i) => i.fixture_id))].slice(0, 100);
  for (let n = 0; n < due.length; n += 20) {
    const list = await api(`/fixtures?ids=${due.slice(n, n + 20).join("-")}`);
    for (const f of list) {
      if (!["FT", "AET", "PEN"].includes(f.fixture.status.short)) continue;
      const row: Record<string, any> = {
        status: f.fixture.status.short,
        home_goals: f.score.fulltime.home, away_goals: f.score.fulltime.away,
        home_ht: f.score.halftime.home, away_ht: f.score.halftime.away,
      };
      Object.assign(row, statsRow(f) ?? {});
      await db.from("fixtures").update(row).eq("id", f.fixture.id);
      for (const i of items) if (i.fixture_id === f.fixture.id) Object.assign(i.fixtures, row);
    }
  }

  // cornere pe reprize: cifrele de la pauză se cer separat, câte o cerere pe meci
  const halves = [...new Map(items.filter((i) => /(ht|h2)corners_/.test(i.pick) && !i.fixtures.half_stats && i.fixtures.home_corners != null
    && now - Date.parse(i.fixtures.kickoff) < 5 * 36e5).map((i) => [i.fixture_id, i.fixtures])).values()].slice(0, 10);
  for (const f of halves) try {
    const half_stats = halfRow(await api(`/fixtures/statistics?fixture=${f.id}&half=true`), f);
    if (!half_stats) continue;
    await db.from("fixtures").update({ half_stats }).eq("id", f.id);
    for (const i of items) if (i.fixture_id === f.id) i.fixtures.half_stats = half_stats;
  } catch (e) { console.error("cornere pe reprize", e); }

  // 2. bilet ieșit sau picat
  const ok = await wants("tickets");
  let done = 0;
  for (const t of data) {
    t.ticket_items = items.filter((i) => i.ticket_id === t.id);
    const r = result(t), games = new Set(t.ticket_items.map((i: any) => i.fixture_id)).size;
    if (r === "open") continue;
    if (!t.manual_result && ok(t.user_id))
      await push(t.user_id, r === "won" ? "✅ Bilet câștigător" : r === "void" ? "Bilet anulat" : "❌ Bilet pierdut",
        `${games} ${games === 1 ? "meci" : "meciuri"}${t.odds ? `, cota ${t.odds}` : ""}`, "/bilete");
    await db.from("tickets").update({ notified_result: true,
      // rămâne anulat chiar dacă meciul se reprogramează
      ...(r === "void" ? { manual_result: "void" } : {}) }).eq("id", t.id);
    done++;
  }
  return Response.json({ checked: due.length, tickets: done });
}
