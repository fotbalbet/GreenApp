"use client";
import { useState } from "react";
import { sb } from "@/lib/client";
import Ask from "@/components/Ask";
import { Help, pauseChanged } from "@/components/Pause";
import { lei, limitNow, type Bank, type Rules } from "@/lib/bank";

const day = (d: string) => new Date(d).toLocaleDateString("ro-RO", { timeZone: "Europe/Bucharest", day: "numeric", month: "long" });

export default function BankRules({ rules, bank, reload }: { rules: Rules | null; bank: Bank; reload: () => void }) {
  const [value, setValue] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const limit = limitNow(rules), pending = rules?.next_from && Date.parse(rules.next_from) > Date.now() ? rules : null;

  async function run(fn: string, args: object, done: string) {
    setBusy(true); setMsg("");
    const { error } = await sb.rpc(fn, args);
    setBusy(false);
    if (error) return setMsg("Nu am putut salva. Încearcă din nou.");
    setMsg(done); reload();
    return true;
  }
  async function save(n: number | null) {
    const later = limit !== null && (n === null || n > limit);
    if (later && !confirm(n === null ? "Limita va dispărea abia peste 7 zile. Continui?" : `Limita mai mare se va aplica abia peste 7 zile. Continui?`)) return;
    if (await run("set_month_limit", { new_limit: n }, later ? "Salvat. Se aplică peste 7 zile." : "Limita e activă.")) setValue("");
  }
  async function pause(days: number) {
    if (!confirm(`Pauză de ${days === 7 ? "7 zile" : "30 de zile"}: dispar biletele, miza, macheta și live. Nu o poți opri mai devreme. Începi?`)) return;
    if (await run("start_pause", { days }, "")) pauseChanged();
  }
  const used = limit ? Math.min(100, ((limit - (bank.left ?? 0)) / limit) * 100) : 0;
  const n = Number(value.replace(",", "."));

  return (
    <>
      <h2>Regulile mele <Ask to="protejeaza-banca" /></h2>
      <div className="card form">
        <b>Miza pe bilet</b>
        <div className="tabs" role="group" aria-label="Miza pe bilet">
          {[1, 2].map((p) => <button key={p} aria-pressed={Number(rules?.stake_pct) === p} disabled={busy}
            onClick={() => run("set_stake_pct", { pct: p }, `Regula e ${p}% din bancă.`)}>{p}% din bancă</button>)}
        </div>
        <small className="hint" style={{ margin: 0 }}>{bank.stake ? `Acum înseamnă ${lei(bank.stake)}. Te anunțăm când pui mai mult.`
          : rules ? "Pune mai sus banca de start, ca să-ți calculăm suma." : "Alege una și te anunțăm când pui mai mult."}</small>

        <b style={{ marginTop: 8 }}>Limita de pierdere pe lună</b>
        {limit !== null && <>
          <div className="meter"><i style={{ width: `${used}%`, background: used >= 100 ? "var(--red)" : undefined }} /></div>
          <span>Pierdut luna asta <b>{lei(bank.lost)}</b> din {lei(limit)}. {bank.left! > 0 ? <>Mai ai <b>{lei(bank.left!)}</b>, după biletele în curs.</> : <b>Limita e atinsă.</b>}</span>
        </>}
        {pending && <small className="hint" style={{ margin: 0 }}>Din {day(pending.next_from!)}: {pending.next_limit ? lei(Number(pending.next_limit)) : "fără limită"}.</small>}
        <div className="line">
          <input inputMode="decimal" aria-label="Limita pe lună" placeholder={limit === null ? "ex: 200 lei" : "Limită nouă"} value={value} onChange={(e) => setValue(e.target.value)} />
          <button className="main" disabled={busy || !(n > 0)} onClick={() => save(n)}>Salvează</button>
        </div>
        <small className="hint" style={{ margin: 0 }}>Când o atingi, nu mai poți salva bilete cu miză până luna viitoare. O poți micșora oricând; dacă o mărești, se aplică peste 7 zile.</small>
        {limit !== null && !(pending && pending.next_limit === null) && <button disabled={busy} onClick={() => save(null)}>Scoate limita</button>}
        {msg && <p role="status" style={{ margin: 0 }}>{msg}</p>}
      </div>

      <h2>Ai nevoie de o pauză?</h2>
      <div className="card form">
        <span>Ascundem tot ce ține de pariuri. Statisticile rămân. Nu se poate opri mai devreme.</span>
        <div className="line">{[7, 30].map((d) => <button key={d} style={{ flex: 1 }} disabled={busy} onClick={() => pause(d)}>{d === 7 ? "7 zile" : "30 de zile"}</button>)}</div>
      </div>
      <Help />
      <small className="hint">Regulile funcționează doar aici. Limitele și autoexcluderea de la casa de pariuri se pun în contul de acolo.</small>
    </>
  );
}
