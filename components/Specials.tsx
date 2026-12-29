"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { readDraft, saveDraft } from "@/components/AddPick";
import Ask from "@/components/Ask";
import { pickLabel } from "@/lib/calcul";
import { sb } from "@/lib/client";
import { hour, TZ } from "@/lib/db";
import { loadDrafts, oneIn, pct, together, useDrafts, type Special } from "@/lib/drafts";
import { isLive, minute } from "@/lib/live";
import { isVoid, itemResult, result } from "@/lib/result";

const day = (d: string) => new Date(d).toLocaleDateString("ro-RO", { timeZone: TZ, day: "numeric", month: "short" }).replace(".", "");
const num = (s: string) => { const n = Number(s.replace(",", ".")); return s.trim() && n > 1 && n < 1e6 ? n : null; };
const KIND = { cota: "Cotă mare", joc: "Îl joc și eu" };
const byTime = (a: any, b: any) => Date.parse(a.fixtures.kickoff) - Date.parse(b.fixtures.kickoff);
// un meci anulat iese din calcul, celelalte decid biletul
const outcome = (t: Special) => result({ ticket_items: t.special_items });

export default function Specials() {
  const { admin, specials } = useDrafts();
  const [rows, setRows] = useState<Special[] | null>(null);
  const [tab, setTab] = useState<"open" | "done">("open");
  const [msg, setMsg] = useState("");
  const [fail, setFail] = useState(false);
  async function load() {
    const { data, error } = await sb.from("special_tickets").select("*, special_items(*, fixtures(*))").eq("status", "published")
      .order("published_at", { ascending: false }).limit(200);
    setFail(!!error);
    if (!error) setRows(data as Special[]);
  }
  useEffect(() => {
    load(); loadDrafts();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 60000);
    return () => clearInterval(t);
  }, []);

  const open = (rows ?? []).filter((t) => outcome(t) === "open"), done = (rows ?? []).filter((t) => outcome(t) !== "open");
  const counted = done.filter((t) => outcome(t) !== "void"), won = counted.filter((t) => outcome(t) === "won");
  const priced = counted.filter((t) => t.odds && !t.special_items.some((i) => isVoid(i.fixtures)));
  const gain = priced.reduce((s, t) => s + (outcome(t) === "won" ? Number(t.odds) - 1 : -1), 0);
  const list = tab === "open" ? open : done;
  return (
    <div className="form">
      <h1 className="title">Bilete speciale</h1>
      <p style={{ margin: 0 }}>Bilete cu cotă mare sau pe care le jucăm și noi. <b>Cele mai multe nu ies</b>, așa că pune doar cât îți permiți să pierzi. <Ask to="bilete-lungi" /></p>
      {admin && <>
        {specials.map((t) => <Editor key={t.id} t={t} reload={load} say={setMsg} />)}
        {!specials.length && <p className="hint" style={{ margin: 0 }}>Ca să faci unul, deschide un meci, apasă + la un pronostic și alege „Bilet special nou”.</p>}
      </>}
      {msg && <p role="status" style={{ margin: 0 }}>{msg}</p>}
      {counted.length > 0 && <div className="tally" style={{ marginTop: 0 }}>
        <span><b>Au ieșit {won.length} din {counted.length}</b><small>{priced.length > 0 && `Cu 1 leu pe fiecare: ${gain > 0 ? "+" : ""}${gain.toFixed(2)} lei`}</small></span>
        <em className="ok">✓ {won.length}</em><em className="no">✕ {counted.length - won.length}</em></div>}
      {rows && <div className="tabs" style={{ background: "var(--card)" }}>
        <button aria-pressed={tab === "open"} onClick={() => setTab("open")}>În curs ({open.length})</button>
        <button aria-pressed={tab === "done"} onClick={() => setTab("done")}>Încheiate ({done.length})</button></div>}
      {!rows && <p>{fail ? "Nu am putut încărca biletele. Încearcă din nou." : "Se încarcă..."}</p>}
      {rows && !list.length && <p>{tab === "open" ? "Niciun bilet în curs." : "Niciun bilet încheiat încă."}</p>}
      {list.map((t) => <Card key={t.id} t={t} admin={admin} reload={load} say={setMsg} />)}
    </div>
  );
}

function Card({ t, admin, reload, say }: { t: Special; admin: boolean; reload: () => void; say: (s: string) => void }) {
  const router = useRouter(), r = outcome(t), items = [...t.special_items].sort(byTime);
  const all = items.every((i) => i.probability != null) ? together(items) : null;
  const fresh = items.every((i) => Date.parse(i.fixtures.kickoff) > Date.now());
  const hit = items.filter((i) => itemResult(i) === true).length;
  function use() {
    if (readDraft().length && !confirm("Ai deja un bilet în lucru. Îl înlocuiești cu acesta?")) return;
    saveDraft(items.map((i) => ({ fixture_id: i.fixture_id, pick: i.pick, probability: Number(i.probability ?? 0), name: `${i.fixtures.home_name} – ${i.fixtures.away_name}`, kickoff: i.fixtures.kickoff })));
    router.push("/bilete");
  }
  return (
    <section className="box pcard">
      <div style={{ padding: 12 }}>
        <div className="top"><small>{day(t.published_at!)}, {hour(t.published_at!)} · {KIND[t.kind]}</small>
          {r === "won" ? <em className="ok">✓ Ieșit</em> : r === "lost" ? <em className="no">✕ Pierdut</em> : r === "void" ? <em>Anulat</em> : <em>⏳ {hit} din {items.length}</em>}</div>
        <h2 style={{ fontSize: 19, color: "var(--ink)", margin: "8px 0 4px" }}>{t.title}</h2>
        {items.map((i) => {
          const f = i.fixtures, x = itemResult(i);
          return (
            <Link href={`/meci/${i.fixture_id}`} className="sitem" key={i.id}>
              <span><b>{f.home_name} – {f.away_name}</b>
                <small>{isLive(f) ? <b style={{ color: "var(--red)" }}>{minute(f)} · {f.live_home}-{f.live_away}</b> : f.home_goals !== null ? `Final ${f.home_goals}-${f.away_goals}` : `${day(f.kickoff)}, ${hour(f.kickoff)}`} · {pickLabel(i.pick)}{i.probability != null && <> · <b className="pct">{i.probability}%</b></>}</small></span>
              <span>{isVoid(f) ? "anulat" : x === null ? "⏳" : x ? "✅" : "❌"}</span>
            </Link>
          );
        })}
        {t.note && <p>{t.note}</p>}
        <div className="foot" style={{ marginTop: 10 }}>
          <span><small>Șansa să iasă tot</small><b>{all === null ? "–" : <>{pct(all)} <small style={{ display: "inline" }}>{oneIn(all)}</small></>}</b></span>
          {t.odds && <span><small>Cotă</small><b>{Number(t.odds).toFixed(2)}</b></span>}</div>
      </div>
      {fresh && <div className="row"><button style={{ flex: 1 }} onClick={use}>Pune-l pe biletul meu</button></div>}
      {admin && fresh && <form className="row" key={`o${t.odds}`} onSubmit={async (e) => {
        e.preventDefault();
        const s = String(new FormData(e.currentTarget).get("odds"));
        if (s.trim() && !num(s)) return say("Scrie o cotă corectă.");
        const { error } = await sb.from("special_tickets").update({ odds: num(s) }).eq("id", t.id);
        say(error ? error.message : "Cota e salvată."); reload();
      }}>
        <input name="odds" inputMode="decimal" aria-label="Cota biletului" placeholder="Pune cota" defaultValue={t.odds ?? ""} style={{ flex: 1, minWidth: 0 }} />
        <button>Salvează cota</button>
        <button type="button" onClick={async () => {
          if (!confirm(`Ștergi biletul „${t.title}”?`)) return;
          const { error } = await sb.from("special_tickets").delete().eq("id", t.id);
          say(error ? error.message : "Biletul e șters."); reload();
        }}>Șterge</button>
      </form>}
    </section>
  );
}

// Doar adminul: biletul înainte de publicare
function Editor({ t, reload, say }: { t: Special; reload: () => void; say: (s: string) => void }) {
  const [f, setF] = useState({ title: t.title, odds: t.odds ? String(t.odds) : "", note: t.note ?? "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const items = [...t.special_items].sort((a, b) => (b.probability ?? 0) - (a.probability ?? 0)), all = together(items);
  const edit = (x: typeof f) => { setErr(""); setF(x); };
  const values = () => ({ title: f.title.trim(), odds: num(f.odds), note: f.note.trim() || null });
  async function save(extra: object = {}) {
    const { error } = await sb.from("special_tickets").update({ ...(f.title.trim().length >= 3 ? values() : { odds: num(f.odds), note: f.note.trim() || null }), ...extra }).eq("id", t.id);
    if (error) setErr("Nu am putut salva. Încearcă din nou.");
    await loadDrafts();
  }
  async function publish() {
    if (f.title.trim().length < 3) return setErr("Pune un nume de cel puțin 3 litere.");
    if (f.odds.trim() && !num(f.odds)) return setErr("Cota nu e bună.");
    if (!confirm(`Publici „${f.title.trim()}” cu ${items.length} ${items.length === 1 ? "meci" : "meciuri"}? După aceea meciurile nu se mai pot schimba.${num(f.odds) ? "" : " Nu ai pus cota, o poți adăuga până începe primul meci."}`)) return;
    setBusy(true);
    const { error } = await sb.from("special_tickets").update({ ...values(), status: "published" }).eq("id", t.id);
    setBusy(false);
    if (error) return setErr(error.message);
    say("Biletul e publicat. Notificarea pleacă imediat."); await loadDrafts(); reload();
  }
  return (
    <div className="card form" style={{ border: "2px solid var(--top)" }}>
      <small className="hint" style={{ margin: 0 }}>Bilet în lucru, îl vezi doar tu</small>
      <input aria-label="Numele biletului" maxLength={40} value={f.title} onChange={(e) => edit({ ...f, title: e.target.value })} onBlur={() => save()} />
      <div className="tabs">{(["cota", "joc"] as const).map((k) => <button key={k} aria-pressed={t.kind === k} onClick={() => save({ kind: k })}>{KIND[k]}</button>)}</div>
      <div>{items.map((i) => (
        <div className="drow" key={i.id}>
          <div className="line2"><Link href={`/meci/${i.fixture_id}`}>{i.fixtures.home_name} – {i.fixtures.away_name}</Link>
            <button aria-label={`Scoate ${i.fixtures.home_name}`} onClick={async () => { await sb.from("special_items").delete().eq("id", i.id); loadDrafts(); }}>✕</button></div>
          <span>{pickLabel(i.pick)}{i.probability !== null && <> · <b className="pct">{i.probability}%</b></>}
            {items.length > 1 && <small className="hint"> fără el, ies toate: {pct(together(items.filter((x) => x !== i)))}</small>}</span>
          {Date.parse(i.fixtures.kickoff) <= Date.now() && <small style={{ color: "var(--red)" }}>Meciul a început, scoate-l.</small>}
        </div>))}</div>
      {items.length > 0 ? <div className="line2"><span>Șansa să iasă tot<br /><small className="hint" style={{ margin: 0 }}>{oneIn(all)}</small></span><b className="pct">{pct(all)}</b></div>
        : <span>Biletul e gol. Pune meciuri cu +.</span>}
      <input inputMode="decimal" aria-label="Cota biletului" placeholder="Cota totală de la agenție" value={f.odds} onChange={(e) => edit({ ...f, odds: e.target.value })} onBlur={() => save()} />
      <input aria-label="Observație" placeholder="Observație (opțional)" maxLength={300} value={f.note} onChange={(e) => edit({ ...f, note: e.target.value })} onBlur={() => save()} />
      <button className="main" disabled={busy || !items.length} onClick={publish}>{busy ? "Se publică…" : `Publică biletul (${items.length})`}</button>
      <button onClick={async () => { if (!confirm(`Ștergi biletul în lucru „${t.title}”?`)) return; await sb.from("special_tickets").delete().eq("id", t.id); loadDrafts(); }}>Șterge biletul în lucru</button>
      {err && <span role="alert">{err}</span>}
    </div>
  );
}
