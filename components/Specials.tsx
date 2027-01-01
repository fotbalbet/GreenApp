"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { readDraft, saveDraft } from "@/components/AddPick";
import Ask from "@/components/Ask";
import { pickLabel } from "@/lib/calcul";
import { sb } from "@/lib/client";
import { hour, TZ } from "@/lib/db";
import { jointPct } from "@/lib/builder";
import { loadDrafts, oneIn, pct, useDrafts, type Special, type SpecialItem } from "@/lib/drafts";
import { isLive, minute } from "@/lib/live";
import { isVoid, itemResult, result } from "@/lib/result";
import { badMix, byMatch, ticketPct } from "@/lib/ticket";

const day = (d: string) => new Date(d).toLocaleDateString("ro-RO", { timeZone: TZ, day: "numeric", month: "short" }).replace(".", "");
const num = (s: string) => { const n = Number(s.replace(",", ".")); return s.trim() && n > 1 && n < 1e6 ? n : null; };
const KIND = { cota: "Cotă mare", joc: "Îl joc și eu" };
const byTime = (a: any, b: any) => Date.parse(a.fixtures.kickoff) - Date.parse(b.fixtures.kickoff);
// un meci anulat iese din calcul, celelalte decid biletul
const outcome = (t: Special) => result({ ticket_items: t.special_items });

// șansa să iasă tot, ținând cont că pronosticurile de pe același meci se leagă între ele
const legs = (l: SpecialItem[]) => l.map((i) => ({ ...i, probability: Number(i.probability ?? 100) }));
const chance = (l: SpecialItem[]) => ticketPct(legs(l), (id) => l.find((i) => i.fixture_id === id)?.fixtures.pred);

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
  const all = items.every((i) => i.probability != null) ? chance(items) : null;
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
        {byMatch(items).map(({ id, legs: l }) => {
          const f = l[0].fixtures, more = l.length > 1, mark = (i: SpecialItem) => { const x = itemResult(i); return isVoid(f) ? "anulat" : x === null ? "⏳" : x ? "✅" : "❌"; };
          const what = (i: SpecialItem) => <>{pickLabel(i.pick)}{i.probability != null && <> · <b className="pct">{i.probability}%</b></>}</>;
          return (
            <Link href={`/meci/${id}`} className="sitem" key={id} style={more ? { display: "block" } : undefined}>
              <span><b>{f.home_name} – {f.away_name}</b>
                <small>{isLive(f) ? <b style={{ color: "var(--red)" }}>{minute(f)} · {f.live_home}-{f.live_away}</b> : f.home_goals !== null ? `Final ${f.home_goals}-${f.away_goals}` : `${day(f.kickoff)}, ${hour(f.kickoff)}`}{!more && <> · {what(l[0])}</>}</small></span>
              {more ? l.map((i) => <span key={i.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, marginTop: 4 }}><small style={{ color: "var(--ink)" }}>{what(i)}</small><span>{mark(i)}</span></span>)
                : <span>{mark(l[0])}</span>}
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
  const items = [...t.special_items].sort((a, b) => (b.probability ?? 0) - (a.probability ?? 0)), all = chance(items) ?? 0, games = byMatch(items);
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
    if (games.some((g) => badMix(legs(g.legs), g.legs[0].fixtures.pred).startsWith("Nu pot"))) return setErr("Ai la același meci pronosticuri care nu pot ieși împreună. Scoate unul.");
    if (!confirm(`Publici „${f.title.trim()}” cu ${games.length} ${games.length === 1 ? "meci" : "meciuri"}? După aceea meciurile nu se mai pot schimba.${num(f.odds) ? "" : " Nu ai pus cota, o poți adăuga până începe primul meci."}`)) return;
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
      <div>{games.map(({ id, legs: l }) => {
        const f = l[0].fixtures, more = l.length > 1, bad = badMix(legs(l), f.pred), both = more ? jointPct(legs(l), f.pred) : null;
        return (
          <div className="drow" key={id}>
            <Link href={`/meci/${id}`}><b>{f.home_name} – {f.away_name}</b></Link>
            {l.map((i) => (
              <div className="line2" key={i.id}><span>{pickLabel(i.pick)}{i.probability !== null && <> · <b className="pct" style={{ fontSize: "inherit" }}>{i.probability}%</b></>}</span>
                <button aria-label={`Scoate ${pickLabel(i.pick)} de la ${f.home_name}`} onClick={async () => { await sb.from("special_items").delete().eq("id", i.id); loadDrafts(); }}>✕</button></div>))}
            {both !== null && <span>{l.length === 2 ? "Ies amândouă" : `Ies toate ${l.length}`}: <b className="pct">{both}%</b></span>}
            {bad && <small style={{ color: "var(--red)" }}>{bad}</small>}
            {games.length > 1 && <small className="hint" style={{ margin: 0 }}>Fără {more ? "meciul ăsta" : "el"}, ies toate: {pct(chance(items.filter((x) => x.fixture_id !== id)) ?? 0)}</small>}
            {Date.parse(f.kickoff) <= Date.now() && <small style={{ color: "var(--red)" }}>Meciul a început, scoate-l.</small>}
          </div>);
      })}</div>
      {items.length > 0 ? <div className="line2"><span>Șansa să iasă tot<br /><small className="hint" style={{ margin: 0 }}>{oneIn(all)}</small></span><b className="pct">{pct(all)}</b></div>
        : <span>Biletul e gol. Pune meciuri cu +.</span>}
      <input inputMode="decimal" aria-label="Cota biletului" placeholder="Cota totală de la agenție" value={f.odds} onChange={(e) => edit({ ...f, odds: e.target.value })} onBlur={() => save()} />
      <input aria-label="Observație" placeholder="Observație (opțional)" maxLength={300} value={f.note} onChange={(e) => edit({ ...f, note: e.target.value })} onBlur={() => save()} />
      <button className="main" disabled={busy || !items.length} onClick={publish}>{busy ? "Se publică…" : `Publică biletul (${games.length} ${games.length === 1 ? "meci" : "meciuri"})`}</button>
      <button onClick={async () => { if (!confirm(`Ștergi biletul în lucru „${t.title}”?`)) return; await sb.from("special_tickets").delete().eq("id", t.id); loadDrafts(); }}>Șterge biletul în lucru</button>
      {err && <span role="alert">{err}</span>}
    </div>
  );
}
