"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import PauseGate from "@/components/Pause";
import DayNav from "@/components/DayNav";
import { Logo } from "@/components/fav";
import AddPick, { readDraft, saveDraft, type Pick } from "@/components/AddPick";
import LiveOdds from "@/components/LiveOdds";
import MachetaDraft from "@/components/MachetaDraft";
import { sb } from "@/lib/client";
import { pickOutcome } from "@/lib/result";
import { livePct } from "@/lib/builder";
import { fairOdds } from "@/lib/maker";
import { pickLabel, CODES, PICK_LIST, pickPct } from "@/lib/calcul";
import { isLive, minute } from "@/lib/live";
import { dayKey } from "@/lib/db";
import { month } from "@/lib/bank";
import { periodName } from "@/components/BankStats";
import { longDay } from "@/lib/maker";

const when = (d: string) => new Date(d).toLocaleString("ro-RO",
  { timeZone: "Europe/Bucharest", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

// doar ce trebuie ca să știm dacă a ieșit un pronostic
const NOW_COLS = "id, home_name, away_name, kickoff, pred, status, elapsed, live_home, live_away, home_ht, away_ht";
const SCORES = ["status", "kickoff", "half_stats", ...["goals", "ht", "corners", "cards", "shots", "sot", "fouls"].flatMap((k) => [`home_${k}`, `away_${k}`])].join(", ");

// Machetele din lunile trecute (Supabase dă max. 1000 pe cerere)
async function older() {
  const out: any[] = [], now = month(Date.now());
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from("admin_picks").select(`id, pick, result, created_at, fixtures(${SCORES})`)
      .eq("section", "macheta").lt("created_at", now + "-02").order("created_at", { ascending: false }).order("id").range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out.filter((x) => month(x.created_at) < now);
  }
}

export default function Picks({ section }: { section: "macheta" | "live" }) {
  const live = section === "live";
  const [rows, setRows] = useState<any[]>([]);
  const [logged, setLogged] = useState<boolean | null>(null);
  const [admin, setAdmin] = useState(false);
  const [matches, setMatches] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [f, setF] = useState({ fixture: "", pick: "", odds: "", note: "", main: false });
  const [bank, setBank] = useState(0);
  const [msg, setMsg] = useState("");
  const [view, setView] = useState<any>(null);
  const [day, setDay] = useState("");
  const [past, setPast] = useState<any[]>([]);

  async function load() {
    const r = await sb.from("admin_picks").select("*, fixtures(*, leagues(name, country))")
      .eq("section", section).gt("created_at", new Date(Date.now() - (live ? 1 : 90) * 864e5).toISOString())
      .order("created_at", { ascending: false });
    if (r.error) setMsg(r.error.message); else setRows(r.data);
  }

  useEffect(() => {
    try { setBank(Number(localStorage.getItem("bank")) || 0); } catch {}
    load();
    if (!live) older().then(setPast, (e) => setMsg(e.message));
    sb.auth.getSession().then(async ({ data }) => {
      setLogged(!!data.session);
      if (!data.session) return;
      const a = await sb.from("admins").select("user_id").eq("user_id", data.session.user.id).maybeSingle();
      if (!a.data) return;
      setAdmin(true);
      const m = await sb.from("fixtures").select(NOW_COLS)
        .gt("kickoff", new Date(Date.now() - (live ? 3 : 0) * 36e5).toISOString())
        .lt("kickoff", new Date(Date.now() + (live ? 12 : 72) * 36e5).toISOString())
        .order("kickoff").limit(1000);
      setMatches(m.data ?? []);
    });
    const t = setInterval(() => document.visibilityState === "visible" && load(), 60000);
    return () => clearInterval(t);
  }, []);

  // meciul ales, cu scorul de acum; la unul început contează ce s-a jucat deja
  async function fresh(id: string) {
    const { data } = await sb.from("fixtures").select(NOW_COLS).eq("id", Number(id)).maybeSingle();
    if (data) setMatches((l) => l.map((x) => x.id === data.id ? data : x));
    return data;
  }
  const chanceOf = (m: any, pick: string) => !m || !pick ? null : isLive(m) ? livePct(m, pick) : pickPct(m.pred, pick);
  const chosen = matches.find((m) => m.id === Number(f.fixture)), chance = chanceOf(chosen, f.pick);

  async function run(p: PromiseLike<{ error: any }>) {
    const { error } = await p;
    setMsg(error ? error.message : "");
    load();
  }

  if (live && logged === false) return <p><Link href="/login"><b>Intră în cont ca să vezi recomandările live</b></Link></p>;

  // ce se poate pune pe biletul fiecăruia: meci neînceput, pronostic din listă, cu procent
  const toPick = (x: any): Pick | null => {
    const m = x.fixtures, p = x.probability ?? pickPct(m.pred, x.pick);
    return !live && m.status === "NS" && Date.parse(m.kickoff) > Date.now() && CODES.includes(x.pick) && x.result !== "void" && p != null
      ? { fixture_id: m.id, pick: x.pick, probability: Number(p), name: `${m.home_name} – ${m.away_name}`, kickoff: m.kickoff } : null;
  };
  const card = (x: any) => {
    const m = x.fixtures;
    const coded = CODES.includes(x.pick);
    // la pronosticurile din listă rezultatul vine din scor; manual se poate doar anula
    const r = pickOutcome(x), on = isLive(m), p = x.probability != null ? Number(x.probability) : live ? undefined : (pickPct(m.pred, x.pick) ?? undefined), mine = toPick(x);
    const side = (id: number, name: string) => <span><Logo type="teams" id={id} size={46} />{name}</span>;
    return (
      <div className="box pcard" key={x.id}>
        <Link href={`/meci/${m.id}`}>
          <div className="top"><small>{m.leagues?.country}: {m.leagues?.name}</small>
            {r === "won" ? <em className="ok">✓ Ieșit</em> : r === "lost" ? <em className="no">✕ Pierdut</em> : r === "void" ? <em>Anulat</em>
              : on ? <em className="no">{minute(m)}</em> : <em>⏳ {m.home_goals !== null ? "Se verifică" : "Urmează"}</em>}</div>
          <div className="duo">{side(m.home_id, m.home_name)}
            <b>{on ? `${m.live_home} - ${m.live_away}` : m.home_goals !== null ? `${m.home_goals} - ${m.away_goals}` : <>{when(m.kickoff).split(", ")[1]}<small>{when(m.kickoff).split(", ")[0]}</small></>}</b>
            {side(m.away_id, m.away_name)}</div>
          <div className="foot"><span><small>Pronostic</small><b>{pickLabel(x.pick)}</b></span>
            {typeof p === "number" && <span><small>Procent</small><b className="pct">{Math.round(p)}%</b></span>}
            {x.odds && <span><small>Cotă</small><b>{Number(x.odds).toFixed(2)}</b></span>}</div>
          {x.note && <p>{x.note}</p>}
        </Link>
        {mine && <div className="row"><AddPick pick={mine} label="+ Pune pe biletul meu" /></div>}
        {live && on && <div style={{ padding: "0 12px 10px" }}>
          {m.live_stats && Object.entries(m.live_stats).map(([k, v]: any) => <small key={k} style={{ display: "block" }}>{k}: {v[0]} – {v[1]}</small>)}
          <LiveOdds m={m} />
        </div>}
        {admin && !live && Date.parse(m.kickoff) > Date.now() && <form className="row" key={`c${x.odds}`} onSubmit={(e) => {
          e.preventDefault();
          const s = String(new FormData(e.currentTarget).get("odds")).trim(), n = Number(s.replace(",", "."));
          if (s && !(n > 1 && n < 1000)) return setMsg("Scrie o cotă corectă.");
          run(sb.from("admin_picks").update({ odds: s ? n : null }).eq("id", x.id));
        }}>
          <input name="odds" inputMode="decimal" aria-label="Cota" placeholder="Pune cota" defaultValue={x.odds ?? ""} style={{ flex: 1, minWidth: 0 }} />
          <button>Salvează cota</button>
          <button type="button" onClick={() => run(sb.from("admin_picks").update({ main: !x.main }).eq("id", x.id))}>{x.main ? "La rest" : "La cota 2+"}</button>
        </form>}
        {admin && <div className="row">
          <select value={x.result ?? ""} onChange={(e) =>
            run(sb.from("admin_picks").update({ result: e.target.value || null }).eq("id", x.id))}>
            <option value="">{coded ? "Automat" : "În așteptare"}</option>
            {!coded && <><option value="won">Câștigat</option><option value="lost">Pierdut</option></>}<option value="void">Anulat</option>
          </select>
          <button onClick={() => confirm("Ștergi?") && run(sb.from("admin_picks").delete().eq("id", x.id))}>Șterge</button>
        </div>}
      </div>
    );
  };

  const days = [...new Set(rows.map((x) => dayKey(x.created_at)))].sort().reverse();
  const current = days.includes(day) ? day : days[0];
  const shown = live ? rows : rows.filter((x) => dayKey(x.created_at) === current);
  // o singură selecție pe meci
  const addable = shown.map(toPick).filter((p, i, l): p is Pick => !!p && l.findIndex((y) => y?.fixture_id === p.fixture_id) === i);
  const tally = (l: any[]) => {
    const done = l.filter((x) => ["won", "lost"].includes(pickOutcome(x))), won = done.filter((x) => pickOutcome(x) === "won");
    return { won: won.length, lost: done.length - won.length, done: done.length, open: l.filter((x) => pickOutcome(x) === "open").length };
  };
  const t = tally(shown);
  // pe luni; o zi se pune la „Machete întregi” după ce s-au terminat toate meciurile ei, iar cele anulate nu contează
  const now = month(Date.now());
  const stats = (list: any[]) => {
    const ended = [...new Set(list.map((x) => dayKey(x.created_at)))].map((d) => tally(list.filter((x) => dayKey(x.created_at) === d))).filter((x) => !x.open && x.done);
    const all = tally(list);
    return { ...all, full: ended.filter((x) => !x.lost).length, days: ended.length, pct: all.done ? Math.round(all.won / all.done * 100) : 0 };
  };
  const cur = stats(live ? [] : rows.filter((x) => month(x.created_at) === now));
  const before = [...new Set(past.map((x) => month(x.created_at)))].sort().reverse()
    .map((k) => ({ k, ...stats(past.filter((x) => month(x.created_at) === k)) })).filter((x) => x.done);

  const group = (title: string, list: any[], pct: number) => list.length > 0 && (
    <>
      <h2>{title} · {pct}% din bancă{bank > 0 ? ` = ${(bank * pct / 100).toFixed(2)} lei` : ""}
        {list.every((x) => x.odds) ? ` · cotă ${list.reduce((s, x) => pickOutcome(x) === "void" ? s : s * x.odds, 1).toFixed(2)}` : ""}</h2>
      {list.map(card)}
    </>
  );

  return (
    <div className="form">
      <h2 className="mch">{live ? "🔴 Recomandări live" : `Macheta zilei${current ? ` · ${longDay(current)}` : ""}`}</h2>
      {live ? <p><small>Cotele live se schimbă repede. Datele pot întârzia 1–2 minute.</small></p>
        : <p>Fă cota 2+ cu <b>2%</b> din bancă, iar restul cu <b>1%</b>.</p>}
      {live ? rows.map(card) : <>
        <MachetaDraft reload={load} />
        {current && <DayNav day={current} list={days} go={setDay} />}
        {shown.length > 0 && <div className="tally" style={{ marginTop: 0 }}>
          <span><b>{shown.length} {shown.length === 1 ? "meci" : "meciuri"}</b>{t.open > 0 && <small>{t.open} în așteptare</small>}</span>
          <em className="ok">✓ {t.won}</em><em className="no">✕ {t.lost}</em></div>}
        {addable.length > 1 && <AddAll picks={addable} />}
        {group("Biletul cota 2+", shown.filter((x) => x.main), 2)}
        {group(shown.some((x) => x.main) ? "Restul meciurilor" : "Meciurile", shown.filter((x) => !x.main), 1)}
        {(cur.done > 0 || before.length > 0) && <>
          <h2>Cum a mers Macheta · {periodName(now)}</h2>
          <div className="sums">
            {cur.done > 0 ? <>
              <div><span>Machete întregi<small>zilele în care au ieșit toate</small></span><b className="big">{cur.full} din {cur.days}</b></div>
              <div><span>Meciuri ieșite<small>de la începutul lunii</small></span><b className="big">{cur.won} din {cur.done} <span className="pct">· {cur.pct}%</span></b></div>
            </> : <div><span>Încă nu s-a terminat niciun meci luna asta.</span></div>}
          </div>
          {cur.done > 0 && cur.done < 30 && <small className="hint">Încă puține meciuri, norocul contează mult.</small>}
          {before.length > 0 && <>
            <h2>Lunile trecute</h2>
            <div className="sums">{before.map((x) => (
              <div key={x.k}><span style={{ textTransform: "capitalize" }}>{periodName(x.k)}<small style={{ textTransform: "none" }}>Machete întregi: {x.full} din {x.days}</small></span>
                <b className="big">{x.won} din {x.done} <span className="pct">· {x.pct}%</span></b></div>
            ))}</div>
          </>}
        </>}
      </>}
      {!rows.length && <p>Nimic postat momentan.</p>}

      {admin && <>
        <h2>Adaugă (administrator)</h2>
        <input placeholder="Caută echipa" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={f.fixture} onChange={(e) => { setF({ ...f, fixture: e.target.value }); setView(null); if (e.target.value) fresh(e.target.value); }}>
          <option value="">Alege meciul</option>
          {matches.filter((m) => `${m.home_name} ${m.away_name}`.toLowerCase().includes(q.toLowerCase())).slice(0, 100)
            .map((m) => <option key={m.id} value={m.id}>{when(m.kickoff)} {m.home_name} – {m.away_name}</option>)}
        </select>
        {live && f.fixture && <button onClick={async () => {
          setMsg("Se încarcă...");
          const { data } = await sb.auth.getSession();
          const r = await fetch(`/api/preview?id=${f.fixture}`, {
            headers: { authorization: `Bearer ${data.session?.access_token}` } });
          const j = await r.json().catch(() => ({ error: "Eroare" }));
          setView(r.ok ? j : null); setMsg(r.ok ? "" : j.error);
        }}>👁 Vezi datele live</button>}
        {live && view && <div className="box" style={{ padding: 12 }}>
          <b>{view.live_home === null ? "Meciul nu a început" : `${view.status === "HT" ? "Pauză" : `${view.elapsed ?? ""}'`} · ${view.live_home}-${view.live_away}`}</b>
          {Object.entries(view.live_stats).map(([k, v]: any) =>
            <small key={k} style={{ display: "block" }}>{k}: {v[0]} – {v[1]}</small>)}
          {!Object.keys(view.live_stats).length && <small style={{ display: "block" }}>API-ul nu are statistici pentru acest meci momentan.</small>}
          <LiveOdds m={view} />
        </div>}
        <select value={f.pick} onChange={(e) => { setF({ ...f, pick: e.target.value }); if (f.fixture) fresh(f.fixture); }}>
          <option value="">Alege pronosticul</option>
          {PICK_LIST.map((c) => <option key={c} value={c}>{pickLabel(c)}</option>)}
        </select>
        {chance !== null && <p>{chosen && isLive(chosen) ? `Șansa acum (${minute(chosen)}, ${chosen.live_home}-${chosen.live_away})` : "Șansa"}: <b className="pct">{chance}%</b>
          {chance > 0 && <> · merită de la cota <b>{fairOdds(chance).toFixed(2)}</b></>}</p>}
        <input inputMode="decimal" placeholder="Cota (opțional)" value={f.odds} onChange={(e) => setF({ ...f, odds: e.target.value })} />
        <input placeholder="Observație (opțional)" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        {!live && <label><input type="checkbox" checked={f.main} onChange={(e) => setF({ ...f, main: e.target.checked })} /> Pe biletul cota 2+</label>}
        <button onClick={async () => {
          if (!f.fixture || !f.pick.trim()) return setMsg("Alege meciul și pronosticul.");
          await run(sb.from("admin_picks").insert({ section, fixture_id: Number(f.fixture), pick: f.pick.trim(),
            odds: Number(f.odds.replace(",", ".")) || null, probability: chanceOf(await fresh(f.fixture), f.pick), note: f.note || null, main: f.main }));
          setF({ fixture: "", pick: "", odds: "", note: "", main: false });
        }}>Publică</button>
      </>}
      <p>{msg}</p>
    </div>
  );
}

function AddAll({ picks }: { picks: Pick[] }) {
  const [done, setDone] = useState(false);
  const add = () => {
    const rest = readDraft().filter((x) => !picks.some((p) => p.fixture_id === x.fixture_id));
    if (rest.length && !confirm(`Mai ai ${rest.length} ${rest.length === 1 ? "meci" : "meciuri"} pe bilet. Le adaugi și pe acestea lângă?`)) return;
    saveDraft([...rest, ...picks]); setDone(true);
  };
  return <PauseGate>{done ? <Link href="/bilete" className="card"><b>✓ Sunt pe biletul tău. Vezi biletul ›</b></Link>
    : <button onClick={add}>+ Pune toate cele {picks.length} pe biletul meu</button>}</PauseGate>;
}
