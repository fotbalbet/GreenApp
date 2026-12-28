"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { sb } from "@/lib/client";
import BankRules from "@/components/BankRules";
import PauseGate from "@/components/Pause";
import BetTabs from "@/components/BetTabs";
import BankMoves from "@/components/BankMoves";
import BankStats, { periodName } from "@/components/BankStats";
import { loadBank, lei, month, type Bank, type Move, type Rules } from "@/lib/bank";
import { result, needsOdds } from "@/lib/result";

const num = (s: string) => Number(s.replace(",", "."));
export default function Page() {
  return <PauseGate message><BetTabs /><Banca /></PauseGate>;
}

function Banca() {
  const [logged, setLogged] = useState<boolean | null>(null);
  const [start, setStart] = useState<number>(0);
  const [rules, setRules] = useState<Rules | null>(null);
  const [bank, setBank] = useState<Bank | null>(null);
  const [tickets, setTickets] = useState<any[]>([]);
  const [moves, setMoves] = useState<Move[]>([]);
  const [pick, setPick] = useState(() => month(Date.now())); // luna, anul sau "" = tot
  const [f, setF] = useState({ start: "", odds: "", stake: "", date: "" });
  const [msg, setMsg] = useState("");

  async function load() {
    const { data } = await sb.auth.getSession();
    setLogged(!!data.session);
    if (!data.session) return;
    try {
      const d = await loadBank();
      setStart(d.start); setTickets(d.tickets); setMoves(d.moves); setRules(d.rules); setBank(d.bank);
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

  const row = (a: string, b: string) => <div className="row" key={a}><span>{a}</span><b>{b}</b></div>;
  if (!bank) return <p>{msg || "Se încarcă..."}</p>;
  const shown = tickets.filter((t) => month(t.created_at).startsWith(pick));
  const ready = start > 0 || moves.length > 0;

  return (
    <div className="form">
      <h2>Banca mea</h2>
      <div className="box">
        {row("Banca actuală", lei(bank.balance))}
        {row("În joc", lei(bank.open))}
        {row("Disponibil", lei(bank.free))}
      </div>
      {!ready ? <>
        <span>Cu câți bani pornești? Pune doar cât ești dispus să pierzi.</span>
        <div className="line">
          <input inputMode="decimal" aria-label="Banca de start" placeholder="Banca de start (lei)" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} />
          <button className="main" onClick={() => num(f.start) > 0 ? run(sb.from("bankrolls").upsert({ start_amount: num(f.start) })) : setMsg("Pune o sumă mai mare de 0.")}>Salvează</button>
        </div>
      </> : <BankMoves bank={bank} moves={moves} tickets={tickets} reload={load} />}

      <BankStats start={start} tickets={tickets} moves={moves} pick={pick} setPick={setPick} />

      <BankRules rules={rules} bank={bank} reload={load} />
      <Link href="/simulator" className="strip"><span><small>Simulator</small><b>Ce se poate întâmpla cu banca ta?</b></span></Link>

      <h2>Adaugă un bilet din afara site-ului</h2>
      <input inputMode="decimal" placeholder="Cota" value={f.odds} onChange={(e) => setF({ ...f, odds: e.target.value })} />
      <input inputMode="decimal" placeholder="Miza (lei)" value={f.stake} onChange={(e) => setF({ ...f, stake: e.target.value })} />
      <input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
      <button onClick={() => {
        if (!(num(f.odds) > 1 && num(f.stake) > 0)) return setMsg("Completează cota și miza.");
        run(sb.from("tickets").insert({ title: "Bilet extern", odds: num(f.odds), stake: num(f.stake),
          ...(f.date ? { created_at: f.date + "T12:00:00Z" } : {}) }));
        setF({ ...f, odds: "", stake: "", date: "" });
      }}>Adaugă biletul</button>
      <p>{msg}</p>

      <h2>Istoric{pick && `, ${periodName(pick)}`}</h2>
      {!shown.length && <span>Niciun bilet cu miză aici.</span>}
      {shown.slice(0, 100).map((t) => (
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
