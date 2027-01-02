import { admin } from "@/lib/server";
import { api, LEAGUES } from "@/lib/api-football";
import { isLive, LIVE } from "@/lib/live";

const TYPES = [["Posesie %", "Ball Possession"], ["xG", "expected_goals"],
  ["Șuturi", "Total Shots"], ["Șuturi pe poartă", "Shots on Goal"], ["Cornere", "Corner Kicks"],
  ["Faulturi", "Fouls"], ["Cartonașe galbene", "Yellow Cards"], ["Cartonașe roșii", "Red Cards"]];

// statisticile unui meci venit de la /fixtures?ids=...; {} = API-ul nu le are
export function liveStats(f: any): Record<string, number[]> {
  const side = (id: number) => f.statistics?.find((t: any) => t.team.id === id);
  // valorile pot veni ca număr, "55%" sau "1.23"; null = API-ul nu le oferă
  const val = (t: any, type: string) => {
    const v = t?.statistics.find((x: any) => x.type === type)?.value;
    return v == null ? null : parseFloat(v);
  };
  const home = side(f.teams.home.id), away = side(f.teams.away.id), out: Record<string, number[]> = {};
  for (const [name, type] of TYPES) {
    const h = val(home, type), a = val(away, type);
    if (h !== null || a !== null) out[name] = [h ?? 0, a ?? 0];
  }
  return out;
}

// Pagina unui meci live: cerem statisticile cel mult o dată pe minut.
// Aceeași cerere aduce până la 20 de meciuri, așa că le împrospătăm și pe celelalte în desfășurare.
export async function freshStats(m: any): Promise<Record<string, number[]> | null> {
  const old = Date.now() - 55e3;
  if (!isLive(m) || Date.parse(m.live_stats_at ?? "1970-01-01") > old) return m.live_stats;
  try {
    const db = admin(), stale = `live_stats_at.is.null,live_stats_at.lt.${new Date(old).toISOString()}`;
    const rest = await db.from("fixtures").select("id").in("status", LIVE).in("league_id", LEAGUES).neq("id", m.id)
      .gt("kickoff", new Date(Date.now() - 4 * 36e5).toISOString()).or(stale)
      .order("live_stats_at", { ascending: true, nullsFirst: true }).limit(19);
    // le „rezervăm” înainte de cerere, ca doi vizitatori să nu ceară același lucru
    const mine = await db.from("fixtures").update({ live_stats_at: new Date().toISOString() })
      .in("id", [m.id, ...(rest.data ?? []).map((x) => x.id)]).or(stale).select("id");
    const ids = (mine.data ?? []).map((x) => x.id);
    if (!ids.includes(m.id)) return m.live_stats;
    let found = m.live_stats;
    await Promise.all((await api(`/fixtures?ids=${ids.join("-")}`)).map(async (f) => {
      const stats = liveStats(f);
      if (!Object.keys(stats).length) return;
      if (f.fixture.id === m.id) found = stats;
      await db.from("fixtures").update({ live_stats: stats }).eq("id", f.fixture.id);
    }));
    return found;
  } catch (e) { console.error("statistici live", e); return m.live_stats; }
}

// după meci: cifrele finale, din baza de date
export function finalStats(m: any): Record<string, number[]> | null {
  if (m.home_goals == null) return null;
  const out: Record<string, number[]> = {};
  for (const [name, key] of [["Șuturi", "shots"], ["Șuturi pe poartă", "sot"], ["Cornere", "corners"], ["Faulturi", "fouls"], ["Cartonașe", "cards"]])
    if (m["home_" + key] != null && m["away_" + key] != null) out[name] = [m["home_" + key], m["away_" + key]];
  return Object.keys(out).length ? out : null;
}
