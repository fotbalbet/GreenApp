"use client";
import { useState } from "react";
import { sb } from "@/lib/client";
import { lei, month, type Bank, type Move } from "@/lib/bank";

type Mode = "add" | "withdraw" | "set";
const NAMES = { add: "Adăugat", withdraw: "Retras", set: "Corectat", keep: "Continuat" };
const day = (d: string | number, o: Intl.DateTimeFormatOptions) => new Date(d).toLocaleDateString("ro-RO", { timeZone: "Europe/Bucharest", ...o });

// Bani puși sau retrași. La început de lună întreabă ce facem cu banca.
export default function BankMoves({ bank, moves, tickets, reload }: { bank: Bank; moves: Move[]; tickets: any[]; reload: () => Promise<void> | void }) {
  const [mode, setMode] = useState<Mode>("add");
  const [value, setValue] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const now = month(Date.now());
  // luna e nouă dacă s-a jucat înainte și nu ai hotărât încă nimic luna asta
  const fresh = [...tickets, ...moves].some((x) => month(x.created_at) < now) && !moves.some((m) => month(m.created_at) === now);

  async function save(kind: Move["kind"], amount: number, done: string) {
    setBusy(true); setMsg("");
    const { error } = await sb.from("bank_moves").insert({ kind, amount: Math.round(amount * 100) / 100 });
    if (error) setMsg("Nu am putut salva. Încearcă din nou.");
    else { setValue(""); setMsg(done); await reload(); }
    setBusy(false);
  }
  function go() {
    const n = Number(value.replace(",", "."));
    if (!value.trim() || !(mode === "set" ? n >= 0 : n > 0) || n > 1e6) return setMsg("Scrie o sumă corectă.");
    if (mode === "withdraw" && n > bank.free + 0.001) return setMsg(`Ai disponibili ${lei(bank.free)}. Banii din biletele în curs nu se pot retrage.`);
    if (mode === "add" && bank.lost > 0 && !confirm(`Luna asta ești pe minus cu ${lei(bank.lost)}. Dacă adaugi ca să recuperezi, mai bine mai aștepți. Adaugi totuși?`)) return;
    if (mode === "add") save("add", n, `Ai adăugat ${lei(n)}.${bank.limit !== null ? " Limita de pierdere pe lună rămâne aceeași." : ""}`);
    else if (mode === "withdraw") save("withdraw", -n, `Ai retras ${lei(n)}. Nu uita să îi retragi și de la agenție.`);
    else save("set", n - bank.free, `Acum ai disponibili ${lei(n)}.`);
  }
  const hint = { add: "Bani pe care i-ai pus la agenție.", withdraw: "Bani pe care i-ai scos de la agenție.",
    set: "Cât ai acum la agenție, fără biletele în curs. Diferența nu se pune la profit." }[mode];

  return (
    <>
      {fresh && <div className="card form" style={{ border: "2px solid var(--top)" }} role="status">
        <b>A început {day(Date.now(), { month: "long" })}! Ai {lei(bank.free)} disponibili.</b>
        <span>Continui cu ei sau adaugi, retragi ori pornești cu altă sumă, mai jos. Luna trecută rămâne în statistici.</span>
        <button className="main" disabled={busy} onClick={() => save("keep", 0, "Spor la citit cifre!")}>Continui cu {lei(bank.free)}</button>
      </div>}
      <div className="card form">
        <div className="tabs" role="group" aria-label="Ce faci cu banii">
          {([["add", "Adaug"], ["withdraw", "Retrag"], ["set", "Altă sumă"]] as const).map(([k, n]) =>
            <button key={k} aria-pressed={mode === k} onClick={() => { setMode(k); setMsg(""); }}>{n}</button>)}
        </div>
        <div className="line">
          <input inputMode="decimal" aria-label="Suma" placeholder="Suma (lei)" value={value} onChange={(e) => setValue(e.target.value)} />
          <button className={value ? "main" : ""} disabled={busy || !value.trim()} onClick={go}>{mode === "add" ? "Adaugă" : mode === "withdraw" ? "Retrage" : "Setează"}</button>
        </div>
        <small className="hint" style={{ margin: 0 }}>{hint}</small>
        {msg && <span role="alert">{msg}</span>}
      </div>
      {moves.some((m) => m.kind !== "keep") && <details className="fold" style={{ margin: 0 }}>
        <summary><b>Bani adăugați și retrași</b></summary>
        {moves.filter((m) => m.kind !== "keep").slice(0, 60).map((m) => (
          <div className="row" key={m.id}><span className="teams">{NAMES[m.kind]}<br /><small>{day(m.created_at, { day: "numeric", month: "long", year: "numeric" })}</small></span>
            <b>{m.amount > 0 ? "+" : ""}{lei(Number(m.amount))}</b>
            <button disabled={busy} onClick={async () => {
              if (!confirm("Ștergi rândul? Banca se recalculează.")) return;
              const { error } = await sb.from("bank_moves").delete().eq("id", m.id);
              if (error) setMsg("Nu am putut șterge."); else { setMsg(""); reload(); }
            }}>Șterge</button></div>
        ))}
      </details>}
    </>
  );
}
