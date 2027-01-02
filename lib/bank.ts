import { sb } from "@/lib/client";
import { itemResult, profit, result } from "@/lib/result";

export type Rules = { stake_pct: number; month_limit: number | null; next_limit: number | null; next_from: string | null; pause_until: string | null };
export const TICKETS = "*, ticket_items(id, fixture_id, pick, probability, fixtures(home_name, away_name, status, kickoff, home_goals, away_goals, home_ht, away_ht, home_corners, away_corners, home_cards, away_cards, home_shots, away_shots, home_sot, away_sot, home_fouls, away_fouls, half_stats))";
export const lei = (x: number) => x.toFixed(2) + " lei";
// add = bani puși, withdraw = retrași, set = sumă corectată, keep = „continui cu ce am” la început de lună
export type Move = { id: number; kind: "add" | "withdraw" | "set" | "keep"; amount: number; created_at: string };
export const month = (d: string | number) => new Date(d).toLocaleDateString("en-CA", { timeZone: "Europe/Bucharest" }).slice(0, 7);

// limita care se aplică acum, ținând cont de schimbările programate
export const limitNow = (r: Rules | null) =>
  !r ? null : r.next_from && Date.parse(r.next_from) <= Date.now() ? r.next_limit : r.month_limit;

export type Bank = ReturnType<typeof summarize>;
export function summarize(start: number, tickets: any[], rules: Rules | null, moves: Move[] = []) {
  const sum = (l: any[], f: (t: any) => number) => l.reduce((s, t) => s + f(t), 0);
  const isOpen = (t: any) => result(t) === "open";
  const balance = start + sum(moves, (m) => Number(m.amount)) + sum(tickets, profit), open = sum(tickets.filter(isOpen), (t) => Number(t.stake));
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
    stake: pct && (start > 0 || moves.length > 0) && free > 0 ? Math.max(0.01, Math.floor(free * pct) / 100) : null, // miza după regulă
    losing: last.length === 2 && last.every((t) => result(t) === "lost"),
    usual: recent.length >= 3 ? sum(recent, (t) => Number(t.stake)) / recent.length : null,
  };
}

// Statisticile unei perioade: "2026-12" = o lună, "2026" = un an, "" = tot
export function period(start: number, tickets: any[], moves: Move[], key: string) {
  const inside = (x: any) => month(x.created_at).startsWith(key), before = (x: any) => key !== "" && month(x.created_at) < key;
  const sum = (l: any[], f: (x: any) => number) => l.reduce((s, x) => s + f(x), 0), amount = (m: Move) => Number(m.amount);
  const list = tickets.filter(inside), mv = moves.filter(inside);
  const done = list.filter((t) => ["won", "lost"].includes(result(t))), staked = sum(done, (t) => Number(t.stake)), gain = sum(done, profit);
  const items = list.flatMap((t) => t.ticket_items).filter((i: any) => i.probability != null && itemResult(i) !== null);
  const opening = start + sum(moves.filter(before), amount) + sum(tickets.filter(before), profit);
  return {
    key, list, opening, gain, staked, roi: staked ? (gain / staked) * 100 : 0,
    added: sum(mv.filter((m) => m.kind === "add"), amount), out: -sum(mv.filter((m) => m.kind === "withdraw"), amount),
    fixed: sum(mv.filter((m) => m.kind === "set"), amount), closing: opening + sum(mv, amount) + gain,
    done: done.length, won: done.filter((t) => result(t) === "won").length,
    // câte bilete ar fi trebuit să iasă dacă fiecare cotă ar fi exact cât riscul
    fair: sum(done, (t) => 1 / Number(t.odds)), odds: done.length ? sum(done, (t) => Number(t.odds)) / done.length : 0,
    items: items.length, hit: items.length ? (items.filter(itemResult).length / items.length) * 100 : 0,
    said: items.length ? sum(items, (i) => Number(i.probability)) / items.length : 0,
  };
}
export type Period = ReturnType<typeof period>;

// toate biletele cu miză (Supabase dă cel mult 1000 pe cerere)
async function allTickets() {
  const out: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from("tickets").select(TICKETS).not("stake", "is", null).not("odds", "is", null)
      .order("created_at", { ascending: false }).order("id").range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

export async function loadBank() {
  const [b, tickets, r, m] = await Promise.all([
    sb.from("bankrolls").select("start_amount").maybeSingle(),
    allTickets(),
    sb.from("bank_rules").select("*").maybeSingle(),
    sb.from("bank_moves").select("id, kind, amount, created_at").order("created_at", { ascending: false }).limit(1000),
  ]);
  const error = b.error || r.error || m.error;
  if (error) throw new Error(error.message);
  const start = Number(b.data?.start_amount ?? 0), moves = (m.data ?? []) as Move[], rules = r.data as Rules | null;
  return { start, tickets, moves, rules, bank: summarize(start, tickets, rules, moves) };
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
