"use client";
import { useState } from "react";
import Link from "next/link";
import { sb } from "@/lib/client";
import { lei } from "@/lib/bank";
import { pickLabel } from "@/lib/calcul";
import { dayKey, TZ } from "@/lib/db";
import { isPostponed, isVoid, itemResult, needsOdds, profit, result } from "@/lib/result";

const MARK = { won: "✅", lost: "❌", void: "anulat", open: "⏳" };
const sign = (x: number) => (x > 0 ? "+" : "") + lei(x);
const dayName = (d: string) => d === dayKey(Date.now()) ? "Azi" : d === dayKey(Date.now() - 864e5) ? "Ieri"
  : new Date(d + "T12:00:00Z").toLocaleDateString("ro-RO", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });
const mark = (i: any) => {
  if (isVoid(i.fixtures)) return "anulat";
  if (isPostponed(i.fixtures)) return "amânat";
  const r = itemResult(i);
  return r === null ? "⏳" : r ? "✅" : "❌";
};

// Biletele cu miză, pe zile. Ziua se deschide, apoi fiecare bilet.
export default function BankHistory({ tickets, run, newOdds }:
  { tickets: any[]; run: (q: PromiseLike<{ error: any }>) => void; newOdds: (t: any) => void }) {
  const days: Record<string, any[]> = {};
  for (const t of tickets) (days[dayKey(t.created_at)] ??= []).push(t);
  const keys = Object.keys(days).sort().reverse();
  const [open, setOpen] = useState<Record<string, boolean>>({});
  if (!keys.length) return <span>Niciun bilet cu miză aici.</span>;
  return <>{keys.map((d, n) => {
    const list = days[d], shown = open[d] ?? n === 0; // cea mai nouă zi e deschisă
    const count = (r: string) => list.filter((t) => result(t) === r).length;
    const done = count("won") + count("lost"), gain = list.reduce((s, t) => s + profit(t), 0);
    const parts = [count("won") && `${count("won")} ✅`, count("lost") && `${count("lost")} ❌`, count("open") && `${count("open")} ⏳`, count("void") && `${count("void")} anulat${count("void") > 1 ? "e" : ""}`];
    return (
      <section className="fold day-group" key={d}>
        <button className="plain grp" aria-expanded={shown} onClick={() => setOpen({ ...open, [d]: !shown })}>
          <span><b>{dayName(d)}</b><small>{list.length} {list.length === 1 ? "bilet" : "bilete"} · {parts.filter(Boolean).join("  ")}</small></span>
          <span>{done > 0 && <b style={{ color: gain < 0 ? "var(--red)" : "var(--top)" }}>{sign(gain)}</b>} {shown ? "▴" : "▾"}</span>
        </button>
        {shown && list.map((t) => <Ticket key={t.id} t={t} run={run} newOdds={newOdds} />)}
      </section>
    );
  })}</>;
}

function Ticket({ t, run, newOdds }: { t: any; run: (q: PromiseLike<{ error: any }>) => void; newOdds: (t: any) => void }) {
  const r = result(t), items = [...t.ticket_items].sort((a: any, b: any) => Date.parse(a.fixtures.kickoff) - Date.parse(b.fixtures.kickoff)), games = new Set(items.map((i: any) => i.fixture_id)).size;
  return (
    <details className="ticket">
      <summary>
        <span><b>Cota {Number(t.odds).toFixed(2)}</b> · {lei(Number(t.stake))}<small>{items.length ? `${games} ${games === 1 ? "meci" : "meciuri"}${items.length > games ? `, ${items.length} pronosticuri` : ""}${t.auto ? ", generat automat" : ""}` : "scris de mână, fără meciuri"}</small></span>
        <span className="res">{(r === "won" || r === "lost") && <small style={{ color: r === "lost" ? "var(--red)" : "var(--top)" }}>{sign(profit(t))}</small>}{MARK[r]}</span>
      </summary>
      {items.map((i: any) => (
        <Link href={`/meci/${i.fixture_id}`} className="row" key={i.id}>
          <span className="teams">{i.fixtures.home_name} – {i.fixtures.away_name}{i.fixtures.home_goals !== null && <b> {i.fixtures.home_goals}-{i.fixtures.away_goals}</b>}<br />
            <small>{new Date(i.fixtures.kickoff).toLocaleString("ro-RO", { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })} · {pickLabel(i.pick)}{i.probability != null && ` · ${i.probability}%`}</small></span>
          <span>{mark(i)}</span>
        </Link>
      ))}
      {!items.length && <div className="row"><small>L-ai adăugat doar cu cota și miza. Ca să vezi meciurile, salvează biletul din pagina Bilete.</small></div>}
      {r === "open" && items.length > 1 && <div className="row">
        <span>{needsOdds(t) ? <b>Un meci a fost anulat, restul au ieșit.</b> : <small>Meci anulat și bilet câștigat?</small>}</span>
        <button onClick={() => newOdds(t)}>Pune cota nouă</button>
      </div>}
      <div className="row">
        <select aria-label="Rezultatul biletului" value={t.manual_result ?? ""} onChange={(e) => run(sb.from("tickets").update({ manual_result: e.target.value || null }).eq("id", t.id))}>
          <option value="">Rezultat automat</option>
          <option value="won">Câștigat</option>
          <option value="lost">Pierdut</option>
          <option value="void">Anulat</option>
        </select>
        <button onClick={() => confirm("Ștergi biletul?") && run(sb.from("tickets").delete().eq("id", t.id))}>Șterge</button>
      </div>
    </details>
  );
}
