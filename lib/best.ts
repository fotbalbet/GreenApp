import { db, dayKey } from "@/lib/db";
import { topPick } from "@/lib/summary";

// Cele mai mari procente la meciurile neîncepute: hours = 0 înseamnă doar azi
export async function bestPicks(hours: number) {
  const now = Date.now(), today = dayKey(now);
  const { data, error } = await db().from("fixtures").select("id, home_name, away_name, kickoff, pred").in("status", ["NS", "TBD"])
    .gt("kickoff", new Date(now).toISOString()).lt("kickoff", new Date(now + (hours || 25) * 36e5).toISOString())
    .not("pred", "is", null).order("kickoff").limit(1000);
  if (error) throw new Error(error.message);
  return data.filter((m) => !m.pred.lowData && (hours || dayKey(m.kickoff) === today)).map((m) => {
    const k = topPick(m.pred);
    return { m, k, v: m.pred[k] as number };
  }).sort((a, b) => b.v - a.v).slice(0, 25);
}
