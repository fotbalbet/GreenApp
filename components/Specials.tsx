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
import { bandName, BANDS, loadDrafts, oneIn, pct, useDrafts, type Band, type Special, type SpecialItem } from "@/lib/drafts";
import { month } from "@/lib/bank";
import { odd } from "@/lib/maker";
import { HOUSE, usePrices } from "@/lib/prices";
import { periodName } from "@/components/BankStats";
import { isLive, minute } from "@/lib/live";
import { isPostponed, isVoid, itemResult, result } from "@/lib/result";
import { badMix, byMatch, ticketPct } from "@/lib/ticket";

const day = (d: string) => new Date(d).toLocaleDateString("ro-RO", { timeZone: TZ, day: "numeric", month: "short" }).replace(".", "");
const num = (s: string) => { const n = Number(s.replace(",", ".")); return s.trim() && n > 1 && n < 1e6 ? n : null; };
const byTime = (a: any, b: any) => Date.parse(a.fixtures.kickoff) - Date.parse(b.fixtures.kickoff);
// un meci anulat iese din calcul, celelalte decid biletul
const outcome = (t: Special) => result({ ticket_items: t.special_items });

// șansa să iasă tot, ținând cont că pronosticurile de pe același meci se leagă între ele
const legs = (l: SpecialItem[]) => l.map((i) => ({ ...i, probability: Number(i.probability ?? 100) }));
const chance = (l: SpecialItem[]) => ticketPct(legs(l), (id) => l.find((i) => i.fixture_id === id)?.fixtures.pred);

const COLS = "id, home_name, away_name, kickoff, status, elapsed, live_home, live_away, half_stats, " + ["goals", "ht", "corners", "cards", "shots", "sot", "fouls"].flatMap((k) => [`home_${k}`, `away_${k}`]).join(", ");
const RECENT = 35; // zile; ce e mai vechi nu se mai schimbă, deci se ia o singură dată
const tickets = (cols: string) => sb.from("special_tickets").select(`*, special_items(*, fixtures(${cols}))`).eq("status", "published");
async function older(before: string) {
  const out: Special[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await tickets(COLS).lt("published_at", before).order("published_at", { ascending: false }).order("id").range(from, from + 499);
    if (error) throw error;
    out.push(...(data as unknown as Special[]));
    if (data.length < 500) return out;
  }
}
// câte au ieșit dintre cele încheiate; cele anulate nu se pun
function tally(l: Special[]) {
  const done = l.filter((t) => ["won", "lost"].includes(outcome(t))), won = done.filter((t) => outcome(t) === "won").length;
  const priced = done.filter((t) => t.odds && !t.special_items.some((i) => isVoid(i.fixtures)));
  return { won, lost: done.length - won, done: done.length, priced: priced.length, gain: priced.reduce((s, t) => s + (outcome(t) === "won" ? Number(t.odds) - 1 : -1), 0) };
}

export default function Specials() {
  const { admin, specials } = useDrafts();
  const [rows, setRows] = useState<Special[] | null>(null);
  const [old, setOld] = useState<Special[]>([]);
  const [band, setBand] = useState<Band | null>(null);
  const [msg, setMsg] = useState("");
  const [fail, setFail] = useState(false);
  const [edge] = useState(() => new Date(Date.now() - RECENT * 864e5).toISOString());
  async function load() {
    const { data, error } = await tickets(COLS + ", pred").gte("published_at", edge).order("published_at", { ascending: false }).limit(1000);
    setFail(!!error);
    if (!error) setRows(data as unknown as Special[]);
  }
  useEffect(() => {
    const b = Number(new URLSearchParams(location.search).get("cota"));
    if (BANDS.includes(b as Band)) setBand(b as Band);
    load(); loadDrafts(); older(edge).then(setOld, () => setFail(true));
    const t = setInterval(() => document.visibilityState === "visible" && load(), 60000);
    return () => clearInterval(t);
  }, []);

  const all = [...(rows ?? []), ...old], now = month(Date.now());
  // până alege: prima rubrică în care e ceva în curs
  const at = band ?? BANDS.find((b) => all.some((t) => t.band === b && outcome(t) === "open")) ?? 2;
  const mine = all.filter((t) => t.band === at), open = mine.filter((t) => outcome(t) === "open"), done = mine.filter((t) => outcome(t) !== "open");
  const inMonth = (k: string) => done.filter((t) => month(t.published_at!) === k), cur = tally(inMonth(now));
  const before = [...new Set(done.map((t) => month(t.published_at!)))].filter((k) => k < now).sort().reverse();
  const card = (t: Special) => <Card key={t.id} t={t} admin={admin} reload={load} say={setMsg} />;
  const money = (x: ReturnType<typeof tally>) => x.priced > 0 && x.priced === x.done && `Cu 1 leu pe fiecare: ${x.gain > 0 ? "+" : ""}${x.gain.toFixed(2)} lei`;
  return (
    <div className="form">
      <h1 className="title">Bilete speciale</h1>
      <p style={{ margin: 0 }}>Alege cota care ți se potrivește. Cu cât e mai mare, cu atât <b>iese mai rar</b>, așa că pune doar cât îți permiți să pierzi. <Ask to="bilete-lungi" /></p>
      <div className="tabs bands" style={{ background: "var(--card)" }}>{BANDS.map((b) => {
        const n = all.filter((t) => t.band === b && outcome(t) === "open").length, draft = specials.some((t) => t.band === b);
        return <button key={b} aria-pressed={at === b} onClick={() => { setBand(b); setMsg(""); }}>{bandName(b)}<small>{draft ? "în lucru" : n ? `${n} în curs` : "–"}</small></button>;
      })}</div>
      {admin && <>
        {specials.filter((t) => t.band === at).map((t) => <Editor key={t.id} t={t} reload={load} say={setMsg} go={setBand} />)}
        {!specials.some((t) => t.band === at) && <p className="hint" style={{ margin: 0 }}>Ca să faci unul, deschide un meci, apasă + la un pronostic și alege „{bandName(at)}”.</p>}
      </>}
      {msg && <p role="status" style={{ margin: 0 }}>{msg}</p>}
      {!rows ? <p>{fail ? "Nu am putut încărca biletele. Încearcă din nou." : "Se încarcă..."}</p> : <>
        {open.length > 0 ? <><h2>În curs</h2>{open.map(card)}</> : <p style={{ margin: 0 }}>Niciun bilet de {bandName(at).toLowerCase()} în curs.</p>}
        <h2>{bandName(at)} · {periodName(now)}</h2>
        {cur.done > 0 ? <div className="tally" style={{ marginTop: 0 }}>
          <span><b>Au ieșit {cur.won} din {cur.done}</b><small>{money(cur)}</small></span>
          <em className="ok">✓ {cur.won}</em><em className="no">✕ {cur.lost}</em></div> : <p style={{ margin: 0 }}>Încă nu s-a încheiat niciun bilet luna asta.</p>}
        {inMonth(now).map(card)}
        {before.length > 0 && <><h2>Lunile trecute</h2>{before.map((k) => { const x = tally(inMonth(k)); return (
          <details className="mon" key={`${at}${k}`}>
            <summary><span><b style={{ textTransform: "capitalize" }}>{periodName(k)}</b><small>{money(x) || "Apasă ca să vezi biletele"}</small></span><em className="ok">✓ {x.won}</em><em className="no">✕ {x.lost}</em></summary>
            {inMonth(k).map(card)}
          </details>); })}</>}
        {fail && <p role="alert">Nu am putut încărca tot. Încearcă din nou.</p>}
      </>}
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
        <div className="top"><small>{day(t.published_at!)}, {hour(t.published_at!)}{t.kind === "joc" && " · Îl joc și eu"}</small>
          {r === "won" ? <em className="ok">✓ Ieșit</em> : r === "lost" ? <em className="no">✕ Pierdut</em> : r === "void" ? <em>Anulat</em> : <em>⏳ {hit} din {items.length}</em>}</div>
        <h2 style={{ fontSize: 19, color: "var(--ink)", margin: "8px 0 4px" }}>{t.title}</h2>
        {byMatch(items).map(({ id, legs: l }) => {
          const f = l[0].fixtures, more = l.length > 1, mark = (i: SpecialItem) => { const x = itemResult(i); return isVoid(f) ? "anulat" : isPostponed(f) ? "amânat" : x === null ? "⏳" : x ? "✅" : "❌"; };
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
function Editor({ t, reload, say, go }: { t: Special; reload: () => void; say: (s: string) => void; go: (b: Band) => void }) {
  const [f, setF] = useState({ title: t.title, odds: t.odds ? String(t.odds) : "", note: t.note ?? "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const items = [...t.special_items].sort((a, b) => (b.probability ?? 0) - (a.probability ?? 0)), all = chance(items) ?? 0, games = byMatch(items);
  // cât ar face la agenție; doar când e câte un pronostic pe meci
  const price = usePrices(items.map((i) => i.fixture_id), true), prices = games.map((g) => g.legs.length === 1 ? odd(price(g.id, g.legs[0].pick)?.odds ?? "") : null);
  const total = prices.length && prices.every(Boolean) ? prices.reduce((s: number, x) => s * x!, 1) : null;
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
      <div className="tabs" role="group" aria-label="Rubrica">{BANDS.map((b) => <button key={b} aria-pressed={t.band === b} onClick={async () => { await save({ band: b, ...(f.title.trim() === bandName(t.band) ? { title: bandName(b) } : {}) }); go(b); }}>{bandName(b)}</button>)}</div>
      <input aria-label="Numele biletului" maxLength={40} value={f.title} onChange={(e) => edit({ ...f, title: e.target.value })} onBlur={() => save()} />
      <label className="tick"><input type="checkbox" checked={t.kind === "joc"} onChange={(e) => save({ kind: e.target.checked ? "joc" : "cota" })} /><span>Îl joc și eu</span></label>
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
      {total && <span>Cota totală {HOUSE}: <b>{total.toFixed(2)}</b><br /><small className="hint" style={{ margin: 0 }}>O vezi doar tu.</small></span>}
      <input inputMode="decimal" aria-label="Cota biletului" placeholder="Cota totală (opțional, o văd toți)" value={f.odds} onChange={(e) => edit({ ...f, odds: e.target.value })} onBlur={() => save()} />
      <input aria-label="Observație" placeholder="Observație (opțional)" maxLength={300} value={f.note} onChange={(e) => edit({ ...f, note: e.target.value })} onBlur={() => save()} />
      <button className="main" disabled={busy || !items.length} onClick={publish}>{busy ? "Se publică…" : `Publică biletul (${games.length} ${games.length === 1 ? "meci" : "meciuri"})`}</button>
      <button onClick={async () => { if (!confirm(`Ștergi biletul în lucru „${t.title}”?`)) return; await sb.from("special_tickets").delete().eq("id", t.id); loadDrafts(); }}>Șterge biletul în lucru</button>
      {err && <span role="alert">{err}</span>}
    </div>
  );
}
