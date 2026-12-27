import { admin, push } from "@/lib/server";
import { api, stat } from "@/lib/api-football";
import { result } from "@/lib/result";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.SYNC_SECRET;
  if (!secret || new URL(req.url).searchParams.get("key") !== secret)
    return Response.json({ error: "Acces interzis" }, { status: 401 });
  const db = admin();
  const { data, error } = await db.from("tickets").select("*, ticket_items(*, fixtures(*))")
    .eq("notified_result", false).order("created_at", { ascending: false }).limit(200);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const items = data.flatMap((t) => t.ticket_items.map((i: any) => ({ ...i, user: t.user_id })));
  const now = Date.now();

  // 1. început de meci (o singură notificare pe utilizator și meci)
  const starting = items.filter((i) => {
    const age = now - Date.parse(i.fixtures.kickoff);
    return !i.notified_start && age >= 0 && age < 20 * 6e4;
  });
  const unique = new Map(starting.map((i) => [i.user + i.fixture_id, i]));
  for (const i of unique.values())
    await push(i.user, "Începe meciul", `${i.fixtures.home_name} – ${i.fixtures.away_name}`, "/bilete");
  if (starting.length)
    await db.from("ticket_items").update({ notified_start: true }).in("id", starting.map((i) => i.id));

  // 2. rezultate proaspete doar pentru meciurile de pe bilete
  const due = [...new Set(items.filter((i) => {
    const f = i.fixtures, age = now - Date.parse(f.kickoff);
    const missing = f.home_goals === null || (i.pick.includes("_") && f.home_corners === null);
    return missing && age > 105 * 6e4 && age < 2 * 864e5;
  }).map((i) => i.fixture_id))].slice(0, 100);
  for (let n = 0; n < due.length; n += 20) {
    const list = await api(`/fixtures?ids=${due.slice(n, n + 20).join("-")}`);
    for (const f of list) {
      if (!["FT", "AET", "PEN"].includes(f.fixture.status.short)) continue;
      const row: Record<string, any> = {
        status: f.fixture.status.short,
        home_goals: f.score.fulltime.home, away_goals: f.score.fulltime.away,
      };
      const home = f.statistics?.find((s: any) => s.team.id === f.teams.home.id);
      const away = f.statistics?.find((s: any) => s.team.id === f.teams.away.id);
      if (home && away) {
        for (const [side, t] of [["home", home], ["away", away]] as const) {
          row[side + "_corners"] = stat(t, "Corner Kicks");
          row[side + "_cards"] = stat(t, "Yellow Cards") + stat(t, "Red Cards");
          row[side + "_shots"] = stat(t, "Total Shots");
        }
        row.stats_synced = true;
      }
      await db.from("fixtures").update(row).eq("id", f.fixture.id);
      for (const i of items) if (i.fixture_id === f.fixture.id) Object.assign(i.fixtures, row);
    }
  }

  // 3. bilet ieșit sau picat
  let done = 0;
  for (const t of data) {
    t.ticket_items = items.filter((i) => i.ticket_id === t.id);
    const r = result(t);
    if (r === "open") continue;
    if (!t.manual_result)
      await push(t.user_id, r === "won" ? "✅ Bilet câștigător" : r === "void" ? "Bilet anulat" : "❌ Bilet pierdut",
        `${t.ticket_items.length} meciuri${t.odds ? `, cota ${t.odds}` : ""}`, "/bilete");
    await db.from("tickets").update({ notified_result: true,
      // rămâne anulat chiar dacă meciul se reprogramează
      ...(r === "void" ? { manual_result: "void" } : {}) }).eq("id", t.id);
    done++;
  }
  return Response.json({ started: unique.size, checked: due.length, tickets: done });
}
