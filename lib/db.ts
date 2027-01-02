import { createClient } from "@supabase/supabase-js";

export const db = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);

export const TZ = "Europe/Bucharest";
export const dayKey = (d: string | number | Date) => new Date(d).toLocaleDateString("en-CA", { timeZone: TZ });
export const hour = (d: string) =>
  new Date(d).toLocaleTimeString("ro-RO", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });

// doar coloanele folosite la calcule; restul (live, pred, extra) ar fi de câteva ori mai mult
const PAST = ["id", "league_id", "kickoff", "status", ...["id", "name", "goals", "ht", "corners", "cards", "shots", "sot", "fouls"].flatMap((k) => [`home_${k}`, `away_${k}`])].join(", ");

// Meciurile terminate se schimbă rar: le ținem minte 5 minute, ca o pagină deschisă des să nu le ceară de fiecare dată
const KEEP = 5 * 6e4, seen = new Map<number, { at: number; list: Promise<any[]> }>();
export function history(league: number): Promise<any[]> {
  const old = seen.get(league);
  if (old && Date.now() - old.at < KEEP) return old.list;
  const list = load(league);
  seen.delete(league); seen.set(league, { at: Date.now(), list });
  if (seen.size > 20) seen.delete(seen.keys().next().value!);
  list.catch(() => seen.get(league)?.list === list && seen.delete(league)); // o eroare nu se ține minte
  return list;
}
// Toate meciurile terminate dintr-o ligă (Supabase dă max. 1000 pe cerere)
async function load(league: number): Promise<any[]> {
  const out: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db().from("fixtures").select(PAST)
      .eq("league_id", league).not("home_goals", "is", null)
      .not("status", "in", "(AWD,ABD,WO)") // scorurile de la masa verde strică mediile
      .order("kickoff", { ascending: false }).order("id").range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...data);
    if (data.length < 1000) return out;
  }
}
