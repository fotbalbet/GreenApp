"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import LiveOdds from "@/components/LiveOdds";
import { sb } from "@/lib/client";
import { itemResult } from "@/lib/result";
import { pickLabel, LABELS } from "@/lib/calcul";
import { isLive, minute } from "@/lib/live";

const CODES = [...Object.keys(LABELS), "corners_7.5", "corners_8.5", "corners_9.5", "corners_10.5", "cards_3.5", "cards_4.5", "cards_5.5", "hcards_1.5", "acards_1.5"];
const when = (d: string) => new Date(d).toLocaleString("ro-RO",
  { timeZone: "Europe/Bucharest", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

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

  async function load() {
    const r = await sb.from("admin_picks").select("*, fixtures(*, leagues(name, country))")
      .eq("section", section).gt("created_at", new Date(Date.now() - (live ? 1 : 30) * 864e5).toISOString())
      .order("created_at", { ascending: false });
    if (r.error) setMsg(r.error.message); else setRows(r.data);
  }

  useEffect(() => {
    try { setBank(Number(localStorage.getItem("bank")) || 0); } catch {}
    load();
    sb.auth.getSession().then(async ({ data }) => {
      setLogged(!!data.session);
      if (!data.session) return;
      const a = await sb.from("admins").select("user_id").eq("user_id", data.session.user.id).maybeSingle();
      if (!a.data) return;
      setAdmin(true);
      const m = await sb.from("fixtures").select("id, home_name, away_name, kickoff")
        .gt("kickoff", new Date(Date.now() - (live ? 3 : 0) * 36e5).toISOString())
        .lt("kickoff", new Date(Date.now() + (live ? 12 : 72) * 36e5).toISOString())
        .order("kickoff").limit(1000);
      setMatches(m.data ?? []);
    });
    const t = setInterval(() => document.visibilityState === "visible" && load(), 60000);
    return () => clearInterval(t);
  }, []);

  async function run(p: PromiseLike<{ error: any }>) {
    const { error } = await p;
    setMsg(error ? error.message : "");
    load();
  }

  if (live && logged === false) return <p><Link href="/login"><b>Intră în cont ca să vezi recomandările live</b></Link></p>;

  const card = (x: any) => {
    const m = x.fixtures;
    const r = x.result ?? (live ? null : itemResult({ pick: x.pick, fixtures: m }) === null ? null
      : itemResult({ pick: x.pick, fixtures: m }) ? "won" : "lost");
    return (
      <div className="box" key={x.id} style={{ marginBottom: 8 }}>
        <div className="row">
          <span className="teams">
            <small>{m.leagues?.country}: {m.leagues?.name} · {when(m.kickoff)}</small><br />
            <Link href={`/meci/${m.id}`}>{m.home_name} – {m.away_name}</Link><br />
            <b>{live ? x.pick : pickLabel(x.pick)}{x.odds ? ` @ ${x.odds}` : ""}</b>
            {x.note && <><br /><small>{x.note}</small></>}
            {isLive(m) && <><br /><b style={{ color: "#d64545" }}>{minute(m)} · {m.live_home}-{m.live_away}</b></>}
            {live && isLive(m) && m.live_stats && Object.entries(m.live_stats).map(([k, v]: any) =>
              <small key={k} style={{ display: "block" }}>{k}: {v[0]} – {v[1]}</small>)}
            {live && isLive(m) && <LiveOdds m={m} />}
          </span>
          <span>{r === "won" ? "✅" : r === "lost" ? "❌" : r === "void" ? "anulat" : "⏳"}</span>
        </div>
        {admin && <div className="row">
          <select value={x.result ?? ""} onChange={(e) =>
            run(sb.from("admin_picks").update({ result: e.target.value || null }).eq("id", x.id))}>
            <option value="">{live ? "În așteptare" : "Automat"}</option>
            <option value="won">Câștigat</option><option value="lost">Pierdut</option><option value="void">Anulat</option>
          </select>
          <button onClick={() => confirm("Ștergi?") && run(sb.from("admin_picks").delete().eq("id", x.id))}>Șterge</button>
        </div>}
      </div>
    );
  };

  const dayOf = (x: any) => new Date(x.created_at).toLocaleDateString("ro-RO", { timeZone: "Europe/Bucharest" });
  const days = [...new Set(rows.map(dayOf))];
  const current = day || days[0];
  const shown = live ? rows : rows.filter((x) => dayOf(x) === current);
  const outcome = (x: any) => {
    if (x.result) return x.result;
    const r = itemResult({ pick: x.pick, fixtures: x.fixtures });
    return r === null ? "open" : r ? "won" : "lost";
  };
  const count = (r: string) => shown.filter((x) => outcome(x) === r).length;
  const won = count("won"), lost = count("lost");

  const group = (title: string, list: any[], pct: number) => list.length > 0 && (
    <>
      <h2>{title} · {pct}% din bancă{bank > 0 ? ` = ${(bank * pct / 100).toFixed(2)} lei` : ""}
        {list.every((x) => x.odds) ? ` · cotă ${list.reduce((s, x) => s * x.odds, 1).toFixed(2)}` : ""}</h2>
      {list.map(card)}
    </>
  );

  return (
    <div className="form">
      <h2>{live ? "🔴 Recomandări live" : "Macheta zilei"}</h2>
      {live ? <p><small>Cotele live se schimbă repede. Datele pot întârzia 1–2 minute.</small></p>
        : <p>Fă cota 2+ cu <b>2%</b> din bancă, iar restul cu <b>1%</b>.</p>}
      {live ? rows.map(card) : <>
        {days.length > 0 && <select value={current} onChange={(e) => setDay(e.target.value)}>
          {days.map((d) => <option key={d}>{d}</option>)}
        </select>}
        {shown.length > 0 && <div className="box">
          <div className="row"><span>✅ Corecte</span><b>{won}</b></div>
          <div className="row"><span>❌ Greșite</span><b>{lost}</b></div>
          <div className="row"><span>⏳ În așteptare</span><b>{count("open")}</b></div>
          <div className="row"><span>Rată de reușită</span><b>{won + lost ? Math.round(won / (won + lost) * 100) + "%" : "–"}</b></div>
        </div>}
        {group("Biletul cota 2+", shown.filter((x) => x.main), 2)}
        {group("Restul meciurilor", shown.filter((x) => !x.main), 1)}
      </>}
      {!rows.length && <p>Nimic postat momentan.</p>}

      {admin && <>
        <h2>Adaugă (administrator)</h2>
        <input placeholder="Caută echipa" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={f.fixture} onChange={(e) => { setF({ ...f, fixture: e.target.value }); setView(null); }}>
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
        {live ? <input placeholder="Pronostic (ex: peste 0.5 goluri repriza 2)" value={f.pick}
            onChange={(e) => setF({ ...f, pick: e.target.value })} />
          : <select value={f.pick} onChange={(e) => setF({ ...f, pick: e.target.value })}>
              <option value="">Alege pronosticul</option>
              {CODES.map((c) => <option key={c} value={c}>{pickLabel(c)}</option>)}
            </select>}
        <input inputMode="decimal" placeholder="Cota (opțional)" value={f.odds} onChange={(e) => setF({ ...f, odds: e.target.value })} />
        <input placeholder="Observație (opțional)" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        {!live && <label><input type="checkbox" checked={f.main} onChange={(e) => setF({ ...f, main: e.target.checked })} /> Pe biletul cota 2+</label>}
        <button onClick={async () => {
          if (!f.fixture || !f.pick.trim()) return setMsg("Alege meciul și pronosticul.");
          await run(sb.from("admin_picks").insert({ section, fixture_id: Number(f.fixture), pick: f.pick.trim(),
            odds: Number(f.odds.replace(",", ".")) || null, note: f.note || null, main: f.main }));
          setF({ fixture: "", pick: "", odds: "", note: "", main: false });
        }}>Publică</button>
      </>}
      <p>{msg}</p>
    </div>
  );
}
