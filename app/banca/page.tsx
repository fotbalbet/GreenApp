"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { sb } from "@/lib/client";
import BankRules from "@/components/BankRules";
import PauseGate from "@/components/Pause";
import BetTabs from "@/components/BetTabs";
import { loadBank, lei, type Bank, type Rules } from "@/lib/bank";
import { result, profit, itemResult, needsOdds } from "@/lib/result";

const kind = (p: string) => p.startsWith("corners") ? "Cornere" : p.includes("cards") ? "Cartonașe" : /shots|sot/.test(p) ? "Șuturi"
  : ["home", "draw", "away", "dc1x", "dcx2", "dc12", "dc1xo", "dcx2o"].includes(p) ? "1X2" : "Goluri";
const KINDS = ["Goluri", "1X2", "Cornere", "Cartonașe", "Șuturi"];
const num = (s: string) => Number(s.replace(",", "."));
const roi = (list: any[]) => {
  const done = list.filter((t) => ["won", "lost"].includes(result(t)));
  const staked = done.reduce((s, t) => s + Number(t.stake), 0);
  const p = done.reduce((s, t) => s + profit(t), 0);
  return { n: done.length, p, r: staked ? (p / staked) * 100 : 0 };
};

export default function Page() {
  return <PauseGate message><BetTabs /><Banca /></PauseGate>;
}

function Banca() {
  const [logged, setLogged] = useState<boolean | null>(null);
  const [start, setStart] = useState<number>(0);
  const [rules, setRules] = useState<Rules | null>(null);
  const [bank, setBank] = useState<Bank | null>(null);
  const [tickets, setTickets] = useState<any[]>([]);
  const [f, setF] = useState({ start: "", odds: "", stake: "", date: "" });
  const [msg, setMsg] = useState("");

  async function load() {
    const { data } = await sb.auth.getSession();
    setLogged(!!data.session);
    if (!data.session) return;
    try {
      const d = await loadBank();
      setStart(d.start); setTickets(d.tickets); setRules(d.rules); setBank(d.bank);
      // calculatorul de miză preia suma disponibilă
      try { localStorage.setItem("bank", d.bank.free.toFixed(2)); } catch {}
    } catch (e: any) { setMsg(e.message); }
  }
  useEffect(() => { load(); }, []);

  async function run(q: PromiseLike<{ error: any }>) {
    const { error } = await q;
    setMsg(error ? error.message : "");
    if (!error) load();
  }

  if (logged === null) return <p>Se încarcă...</p>;
  if (!logged) return <p><Link href="/login"><b>Intră în cont ca să îți vezi banca</b></Link></p>;

  // meci anulat pe un bilet câștigat: agenția plătește la o cotă mai mică
  function newOdds(t: any) {
    const o = num(prompt(`Cota recalculată de agenție (acum ${t.odds}). Biletul va fi marcat câștigat.`) || "");
    if (!o) return;
    if (!(o > 1)) return setMsg("Cota trebuie să fie mai mare de 1.");
    run(sb.from("tickets").update({ odds: o, manual_result: "won" }).eq("id", t.id));
  }

  const balance = start + tickets.reduce((s, t) => s + profit(t), 0);
  const open = tickets.filter((t) => result(t) === "open").reduce((s, t) => s + Number(t.stake), 0);
  const all = roi(tickets);
  const months: Record<string, any[]> = {};
  for (const t of [...tickets].reverse())
    (months[new Date(t.created_at).toLocaleDateString("ro-RO", { month: "short", year: "numeric" })] ??= []).push(t);
  const monthly = Object.entries(months).map(([m, l]) => ({ m, ...roi(l) }));
  const max = Math.max(1, ...monthly.map((x) => Math.abs(x.p)));
  const row = (a: string, b: string) => <div className="row" key={a}><span>{a}</span><b>{b}</b></div>;

  return (
    <div className="form">
      <h2>Banca mea</h2>
      <div className="box">
        {row("Banca actuală", lei(balance))}
        {row("În joc", lei(open))}
        {row("Disponibil", lei(balance - open))}
        {row("Profit / pierdere", lei(all.p))}
        {row("ROI total", all.r.toFixed(1) + "%")}
      </div>
      <input inputMode="decimal" placeholder={`Banca de start (acum ${start})`} value={f.start}
        onChange={(e) => setF({ ...f, start: e.target.value })} />
      <button onClick={() => num(f.start) >= 0 && f.start && run(sb.from("bankrolls").upsert({ start_amount: num(f.start) }))}>
        Salvează banca de start</button>

      {bank && <BankRules rules={rules} bank={bank} reload={load} />}
      <Link href="/simulator" className="strip"><span><small>Simulator</small><b>Ce se poate întâmpla cu banca ta?</b></span></Link>

      <h2>ROI pe praguri de cotă</h2>
      <div className="box">
        {([["Sub 2", 0, 2], ["2–5", 2, 5], ["5–10", 5, 10], ["10+", 10, Infinity]] as const).map(([name, a, b]) => {
          const x = roi(tickets.filter((t) => t.odds >= a && t.odds < b));
          return row(`${name} (${x.n} bilete)`, x.n ? `${x.r.toFixed(1)}% · ${lei(x.p)}` : "–");
        })}
      </div>

      <h2>Rata de reușită pe selecții</h2>
      <div className="box">
        {KINDS.map((k) => {
          const l = tickets.flatMap((t) => t.ticket_items).filter((i: any) => kind(i.pick) === k && itemResult(i) !== null);
          return row(`${k} (${l.length})`, l.length
            ? `${(l.filter(itemResult).length / l.length * 100).toFixed(0)}% ieșite · estimat ${(l.reduce((s: number, i: any) => s + Number(i.probability), 0) / l.length).toFixed(0)}%`
            : "–");
        })}
      </div>
      <h2>ROI pe tipul biletului</h2>
      <div className="box">
        {[...KINDS, "Combinat", "Din afara site-ului"].map((k) => {
          const x = roi(tickets.filter((t) => {
            const set = [...new Set(t.ticket_items.map((i: any) => kind(i.pick)))];
            return (!set.length ? "Din afara site-ului" : set.length > 1 ? "Combinat" : set[0]) === k;
          }));
          return row(`${k} (${x.n} bilete)`, x.n ? `${x.r.toFixed(1)}% · ${lei(x.p)}` : "–");
        })}
      </div>

      <h2>Profit pe luni</h2>
      <div className="box">
        {monthly.map((x) => (
          <div className="row" key={x.m} style={{ display: "block" }}>
            <div>{x.m}: <b>{lei(x.p)}</b> · ROI {x.r.toFixed(1)}%</div>
            <div style={{ height: 10, width: `${(Math.abs(x.p) / max) * 100}%`, background: x.p >= 0 ? "var(--top)" : "var(--red)" }} />
          </div>
        ))}
        {!monthly.length && <div className="row">Nu ai încă bilete cu cotă și miză.</div>}
      </div>

      <h2>Adaugă un bilet din afara site-ului</h2>
      <input inputMode="decimal" placeholder="Cota" value={f.odds} onChange={(e) => setF({ ...f, odds: e.target.value })} />
      <input inputMode="decimal" placeholder="Miza (lei)" value={f.stake} onChange={(e) => setF({ ...f, stake: e.target.value })} />
      <input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
      <button onClick={() => {
        if (!(num(f.odds) > 1 && num(f.stake) > 0)) return setMsg("Completează cota și miza.");
        run(sb.from("tickets").insert({ title: "Bilet extern", odds: num(f.odds), stake: num(f.stake),
          ...(f.date ? { created_at: f.date + "T12:00:00Z" } : {}) }));
        setF({ ...f, odds: "", stake: "", date: "" });
      }}>Adaugă</button>
      <p>{msg}</p>

      <h2>Istoric</h2>
      {tickets.slice(0, 50).map((t) => (
        <div className="box" key={t.id}>
          {row(`${new Date(t.created_at).toLocaleDateString("ro-RO")} · cota ${t.odds} · ${t.stake} lei`,
            { won: "✅", lost: "❌", void: "anulat", open: "⏳" }[result(t)])}
          {result(t) === "open" && t.ticket_items.length > 1 && <div className="row">
            <span>{needsOdds(t) ? <b>Un meci a fost anulat, restul au ieșit.</b> : <small>Meci anulat și bilet câștigat?</small>}</span>
            <button onClick={() => newOdds(t)}>Pune cota nouă</button>
          </div>}
          <div className="row">
            <select value={t.manual_result ?? ""} onChange={(e) =>
              run(sb.from("tickets").update({ manual_result: e.target.value || null }).eq("id", t.id))}>
              <option value="">Rezultat automat</option>
              <option value="won">Câștigat</option>
              <option value="lost">Pierdut</option>
              <option value="void">Anulat</option>
            </select>
            <button onClick={() => confirm("Ștergi biletul?") && run(sb.from("tickets").delete().eq("id", t.id))}>Șterge</button>
          </div>
        </div>
      ))}
    </div>
  );
}
