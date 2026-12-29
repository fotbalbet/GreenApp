"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { pickLabel } from "@/lib/calcul";
import { sb } from "@/lib/client";
import { loadDrafts, pct, together, useDrafts, type Draft } from "@/lib/drafts";

const started = (d: Draft) => Date.parse(d.fixtures.kickoff) <= Date.now();
const odd = (s: string) => { const n = Number(s.replace(",", ".")); return s.trim() && n > 1 && n < 1000 ? n : null; };

// Doar adminul: meciurile alese cu +, înainte să le vadă ceilalți
export default function MachetaDraft({ reload }: { reload: () => void }) {
  const { admin, list } = useDrafts();
  const [odds, setOdds] = useState<Record<number, string>>({});
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { loadDrafts(); }, []);
  if (!admin) return null;
  if (!list.length) return msg ? <p role="status">{msg}</p> : <p className="hint">Ca să faci Macheta, deschide un meci, apasă + la un pronostic și alege „La Macheta”.</p>;

  const typed = (d: Draft) => odds[d.fixture_id] ?? (d.odds ? String(d.odds) : "");
  async function change(d: Draft, values: object) {
    const { error } = await sb.from("admin_drafts").update(values).eq("fixture_id", d.fixture_id);
    setMsg(error ? "Nu am putut salva. Încearcă din nou." : "");
    await loadDrafts();
  }
  async function publish() {
    if (list.some(started)) return setMsg("Scoate meciurile care au început deja.");
    const wrong = list.find((d) => typed(d).trim() && !odd(typed(d)));
    if (wrong) return setMsg(`Cota de la ${wrong.fixtures.home_name} nu e bună.`);
    const none = list.filter((d) => !odd(typed(d))).length;
    if (!confirm(`Publici Macheta cu ${list.length} ${list.length === 1 ? "meci" : "meciuri"}?${none ? ` ${none} nu ${none === 1 ? "are" : "au"} cotă, o poți pune și după, până începe meciul.` : ""}`)) return;
    setBusy(true);
    const { error } = await sb.from("admin_picks").insert(list.map((d) => ({ section: "macheta", fixture_id: d.fixture_id, pick: d.pick,
      probability: d.probability, odds: odd(typed(d)), main: d.main })));
    if (error) { setBusy(false); return setMsg(error.message); }
    const del = await sb.from("admin_drafts").delete().in("fixture_id", list.map((d) => d.fixture_id));
    setMsg(del.error ? "Macheta e publicată, dar lista în lucru nu s-a golit. Scoate tu meciurile din ea." : "Macheta e publicată. Notificarea pleacă în câteva minute.");
    setOdds({}); setBusy(false); await loadDrafts(); reload();
  }
  const groups = [["Biletul cota 2+", list.filter((d) => d.main)], ["Restul meciurilor", list.filter((d) => !d.main)]] as const;
  return (
    <div className="card form" style={{ border: "2px solid var(--top)" }}>
      <span><b>Macheta în lucru</b><br /><small className="hint">O vezi doar tu. Ceilalți o văd după ce o publici.</small></span>
      {groups.map(([title, l]) => {
        const all = together(l), product = l.every((d) => odd(typed(d))) ? l.reduce((s, d) => s * odd(typed(d))!, 1) : null;
        return l.length > 0 && <div key={title}>
          <div className="line2" style={{ marginBottom: 4 }}><b style={{ fontSize: 15 }}>{title}</b><small className="hint">ies toate: {pct(all)}{product && ` · cotă ${product.toFixed(2)}`}</small></div>
          {[...l].sort((a, b) => (b.probability ?? 0) - (a.probability ?? 0)).map((d) => (
            <div className="drow" key={d.fixture_id}>
              <div className="line2"><Link href={`/meci/${d.fixture_id}`}>{d.fixtures.home_name} – {d.fixtures.away_name}</Link>
                <button aria-label={`Scoate ${d.fixtures.home_name}`} onClick={async () => { await sb.from("admin_drafts").delete().eq("fixture_id", d.fixture_id); loadDrafts(); }}>✕</button></div>
              <span>{pickLabel(d.pick)}{d.probability !== null && <> · <b className="pct">{d.probability}%</b></>}
                {l.length > 1 && d.probability !== null && <small className="hint"> fără el, ies toate: {pct(together(l.filter((x) => x !== d)))}</small>}</span>
              {started(d) && <small style={{ color: "var(--red)" }}>Meciul a început, scoate-l.</small>}
              <div className="line">
                <input inputMode="decimal" aria-label={`Cota la ${d.fixtures.home_name}`} placeholder="Cota" value={typed(d)} onChange={(e) => setOdds({ ...odds, [d.fixture_id]: e.target.value })}
                  onBlur={() => (odd(typed(d)) ?? null) !== (d.odds === null ? null : Number(d.odds)) && change(d, { odds: odd(typed(d)) })} />
                <button aria-pressed={d.main} onClick={() => change(d, { main: !d.main })}>{d.main ? "Mută la rest" : "Pe cota 2+"}</button>
              </div>
            </div>
          ))}
        </div>;
      })}
      <button className="main" disabled={busy} onClick={publish}>{busy ? "Se publică…" : `Publică Macheta (${list.length})`}</button>
      {msg && <span role="alert">{msg}</span>}
    </div>
  );
}
