import { sb } from "@/lib/client";
import { profit, result } from "@/lib/result";

export type Rules = { stake_pct: number; month_limit: number | null; next_limit: number | null; next_from: string | null; pause_until: string | null };
export const TICKETS = "*, ticket_items(pick, probability, fixtures(status, kickoff, home_goals, away_goals, home_ht, away_ht, home_corners, away_corners, home_cards, away_cards, home_shots, away_shots, home_sot, away_sot))";
export const lei = (x: number) => x.toFixed(2) + " lei";
const month = (d: string | number) => new Date(d).toLocaleDateString("en-CA", { timeZone: "Europe/Bucharest" }).slice(0, 7);

// limita care se aplică acum, ținând cont de schimbările programate
export const limitNow = (r: Rules | null) =>
  !r ? null : r.next_from && Date.parse(r.next_from) <= Date.now() ? r.next_limit : r.month_limit;

export type Bank = ReturnType<typeof summarize>;
export function summarize(start: number, tickets: any[], rules: Rules | null) {
  const sum = (l: any[], f: (t: any) => number) => l.reduce((s, t) => s + f(t), 0);
  const isOpen = (t: any) => result(t) === "open";
  const balance = start + sum(tickets, profit), open = sum(tickets.filter(isOpen), (t) => Number(t.stake));
  const free = balance - open, limit = limitNow(rules);
  const now = tickets.filter((t) => month(t.created_at) === month(Date.now()));
  // cât s-a pierdut luna asta, plus ce e încă în joc
  const lost = Math.max(0, -sum(now, profit)), risk = sum(now.filter(isOpen), (t) => Number(t.stake));
  const byDate = [...tickets].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const last = byDate.filter((t) => ["won", "lost"].includes(result(t))).slice(0, 2);
  const recent = byDate.slice(0, 10);
  const pct = rules ? Number(rules.stake_pct) : null;
  return {
    balance, open, free, limit, lost, pct,
    left: limit === null ? null : Math.max(0, limit - lost - risk),
    stake: pct && start > 0 && free > 0 ? Math.max(0.01, Math.floor(free * pct) / 100) : null, // miza după regulă
    losing: last.length === 2 && last.every((t) => result(t) === "lost"),
    usual: recent.length >= 3 ? sum(recent, (t) => Number(t.stake)) / recent.length : null,
  };
}

export async function loadBank() {
  const [b, t, r] = await Promise.all([
    sb.from("bankrolls").select("start_amount").maybeSingle(),
    sb.from("tickets").select(TICKETS).not("stake", "is", null).not("odds", "is", null).order("created_at", { ascending: false }).limit(1000),
    sb.from("bank_rules").select("*").maybeSingle(),
  ]);
  const error = b.error || t.error || r.error;
  if (error) throw new Error(error.message);
  const start = Number(b.data?.start_amount ?? 0), tickets = t.data ?? [], rules = r.data as Rules | null;
  return { start, tickets, rules, bank: summarize(start, tickets, rules) };
}

// Ce spunem înainte de a salva un bilet cu miză. block = nu se poate salva.
export function checkStake(b: Bank, stake: number): { text: string; suggest?: number; block?: boolean } | null {
  if (b.left !== null && stake > b.left + 0.001)
    return { block: true, suggest: b.left >= 1 ? Math.min(b.left, b.stake ?? b.left) : undefined,
      text: b.left < 1 ? `Ai atins limita de pierdere de ${lei(b.limit!)} pentru luna asta. Poți salva din nou bilete cu miză de luna viitoare.`
        : `Din limita ta de ${lei(b.limit!)} pe lună mai ai ${lei(b.left)}, cu tot cu biletele în curs.` };
  const chase = b.losing && b.usual !== null && stake > b.usual * 1.5;
  if (b.stake !== null && stake > b.stake * 1.05)
    return { suggest: b.stake, text: `Regula ta este ${b.pct}% din bancă, adică ${lei(b.stake)}. Ai pus ${lei(stake)}.`
      + (chase ? " Ultimele două bilete au pierdut: ești sigur că nu vrei doar să recuperezi?" : "") };
  if (chase)
    return { suggest: Math.round(b.usual! * 100) / 100,
      text: `Ultimele două bilete au pierdut, iar miza e mult peste cea obișnuită (${lei(b.usual!)}). Ești sigur că nu vrei doar să recuperezi?` };
  return null;
}
