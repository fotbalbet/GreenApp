import { createClient } from "@supabase/supabase-js";

export const db = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);

export const TZ = "Europe/Bucharest";
export const dayKey = (d: string | number | Date) => new Date(d).toLocaleDateString("en-CA", { timeZone: TZ });
export const hour = (d: string) =>
  new Date(d).toLocaleTimeString("ro-RO", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });

// Toate meciurile terminate dintr-o ligă (Supabase dă max. 1000 pe cerere)
export async function history(league: number): Promise<any[]> {
  const out: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db().from("fixtures").select("*")
      .eq("league_id", league).not("home_goals", "is", null)
      .not("status", "in", "(AWD,ABD,WO)") // scorurile de la masa verde strică mediile
      .order("kickoff", { ascending: false }).order("id").range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...data);
    if (data.length < 1000) return out;
  }
}
