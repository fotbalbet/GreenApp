"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { isLive, minute, offLabel } from "@/lib/live";
import { pickLabel } from "@/lib/calcul";
import { itemResult } from "@/lib/result";
import { topPick } from "@/lib/summary";
import { useFav, Logo } from "@/components/fav";

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function MatchList({ matches, news }: { matches: any[]; news?: React.ReactNode }) {
  const { fav, toggle } = useFav();
  const [q, setQ] = useState("");
  const [league, setLeague] = useState(0);
  const [onlyFav, setOnlyFav] = useState(false);
  // „Live” rămâne apăsat și după ce intri pe un meci și te întorci; dacă nu se joacă nimic, lista e cea obișnuită
  const [wantLive, setWantLive] = useState(false);
  useEffect(() => { try { setWantLive(sessionStorage.getItem("only-live") === "1"); } catch {} }, []);
  const playing = matches.filter(isLive).length, onlyLive = wantLive && playing > 0;
  const flipLive = () => {
    setWantLive(!onlyLive);
    try { sessionStorage.setItem("only-live", onlyLive ? "0" : "1"); } catch {}
  };
  // ligile închise se țin minte pe dispozitiv
  const [closed, setClosed] = useState<number[]>([]);
  useEffect(() => {
    try { setClosed(JSON.parse(localStorage.getItem("closed") || "[]")); } catch {}
  }, []);
  const flip = (id: number) => {
    const next = closed.includes(id) ? closed.filter((x) => x !== id) : [...closed, id];
    setClosed(next);
    try { localStorage.setItem("closed", JSON.stringify(next)); } catch {}
  };

  const [market, setMarket] = useState("best");
  const [min, setMin] = useState(0);
  const [byPct, setByPct] = useState(false);
  const [open, setOpen] = useState(false);
  const active = [league, market !== "best", min, byPct].filter(Boolean).length;
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  const value = (m: any): number => !m.pred || offLabel(m) ? 0 : market === "best"
    ? Math.max(m.pred.home, m.pred.away, m.pred.over25, m.pred.gg) : m.pred[market] ?? 0;

  const isFav = (m: any) =>
    fav.leagues.includes(m.league_id) || fav.teams.includes(m.home_id) || fav.teams.includes(m.away_id);
  const names = new Map<number, string>(matches.map((m) => [m.league_id, m.title]));
  const shown = matches.filter((m) =>
    (!league || m.league_id === league) && (!min || value(m) >= min) && (!onlyFav || isFav(m)) && (!onlyLive || isLive(m)) &&
    plain(`${m.home_name} ${m.away_name}`).includes(plain(q.trim())));

  const groups = new Map<number, any[]>();
  for (const m of shown) groups.set(m.league_id, [...(groups.get(m.league_id) ?? []), m]);
  // favoritele primele
  const top = (l: any[]) => Math.max(...l.map(value));
  const sorted = [...groups].sort((a, b) => byPct ? top(b[1]) - top(a[1])
    : Number(b[1].some(isFav)) - Number(a[1].some(isFav)));

  // contorul zilei: ce a ieșit din pronosticul ales, la meciurile de pe ecran
  const pickOf = (m: any) => market === "best" ? topPick(m.pred) : market;
  const over = shown.filter((m) => m.home_goals !== null && !isLive(m) && m.pred && !m.pred.lowData && itemResult({ pick: pickOf(m), fixtures: m }) !== null);
  const on = shown.filter((m) => !offLabel(m)).length;
  const won = over.filter((m) => itemResult({ pick: pickOf(m), fixtures: m })).length;

  return (
    <>
      <div className="find">
        <input type="search" placeholder="Caută echipă" aria-label="Caută echipă" value={q} onChange={(e) => setQ(e.target.value)} />
        {playing > 0 && <button aria-label={`Doar meciurile live: ${playing}`} aria-pressed={onlyLive} className={onlyLive ? "lv on" : "lv"} onClick={flipLive}><i aria-hidden />Live {playing}</button>}
        <button aria-label="Doar favorite" title="Doar favorite" aria-pressed={onlyFav} className={onlyFav ? "on" : ""} onClick={() => setOnlyFav(!onlyFav)}>{onlyFav ? "★" : "☆"}</button>
        <button className={active ? "on" : ""} onClick={() => setOpen(true)}>Filtre{active > 0 && ` · ${active}`}</button>
      </div>
      {open && (
        <div className="shade" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Filtre">
            <div className="form">
              <b style={{ fontSize: 18 }}>Filtre</b>
              <select aria-label="Liga" value={league} onChange={(e) => setLeague(Number(e.target.value))}>
                <option value={0}>Toate ligile</option>
                {[...names].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
              <select aria-label="Pronosticul" value={market} onChange={(e) => setMarket(e.target.value)}>
                {[["best", "Cel mai mare procent"], ["home", "1"], ["away", "2"], ["dc1x", "1X"], ["dcx2", "X2"],
                  ["over15", "Peste 1.5"], ["over25", "Peste 2.5"], ["gg", "GG"], ["homescores", "Gazdele marchează"],
                  ["awayscores", "Oaspeții marchează"]].map(([k, n]) => <option key={k} value={k}>{n}</option>)}
              </select>
              <label>Probabilitate minimă: <b>{min}%</b>
                <input type="range" min={0} max={90} step={5} value={min} style={{ width: "100%" }}
                  onChange={(e) => setMin(Number(e.target.value))} /></label>
              <div className="tabs" role="group" aria-label="Ordinea ligilor">
                <button aria-pressed={!byPct} onClick={() => setByPct(false)}>Favorite întâi</button>
                <button aria-pressed={byPct} onClick={() => setByPct(true)}>După procent</button>
              </div>
              <div className="line">
                <button style={{ flex: 1 }} disabled={!active} onClick={() => { setLeague(0); setMarket("best"); setMin(0); setByPct(false); }}>Șterge filtrele</button>
                <button className="main" style={{ flex: 1 }} onClick={() => setOpen(false)}>Arată {shown.length} {shown.length === 1 ? "meci" : "meciuri"}</button>
              </div>
            </div>
          </div>
        </div>
      )}
      {over.length > 0 && <div className="thin">
        <b>{on} {on === 1 ? "meci" : "meciuri"}</b>
        <span>{market !== "best" && `${pickLabel(market)}: `}estimat {Math.round(over.reduce((s, m) => s + m.pred[pickOf(m)], 0) / over.length)}%, ieșit {Math.round(won / over.length * 100)}%</span>
        <em className="ok">✓ {won}</em><em className="no">✕ {over.length - won}</em></div>}
      {!q.trim() && !active && !onlyFav && !onlyLive && news /* știrea, deasupra primei ligi; dispare cât timp cauți sau filtrezi */}
      {!shown.length && <p>Niciun meci pentru filtrele alese.</p>}
      {sorted.map(([id, list]) => (
        <section key={id}>
          <h2 style={{ display: "flex", alignItems: "center" }}>
            <button onClick={() => toggle("leagues", id)} style={{ padding: "2px 8px", marginRight: 8 }}>
              {fav.leagues.includes(id) ? "★" : "☆"}
            </button>
            <span onClick={() => flip(id)} style={{ flex: 1, cursor: "pointer" }}>
              <Logo type="leagues" id={id} />{names.get(id)} ({list.filter((m) => !offLabel(m)).length})
            </span>
            <button onClick={() => flip(id)} aria-expanded={!closed.includes(id)} aria-label="Deschide sau închide liga"
              style={{ padding: "2px 12px" }}>{closed.includes(id) && !q.trim() && !onlyLive ? "▸" : "▾"}</button>
          </h2>
          {(!closed.includes(id) || q.trim() !== "" || onlyLive) && <div className="box">
            {[...list].sort((a, b) => Number(!!offLabel(a)) - Number(!!offLabel(b)) || (byPct ? value(b) - value(a) : Number(isFav(b)) - Number(isFav(a)))).map((m) => (
              <Link key={m.id} href={`/meci/${m.id}`} className={offLabel(m) ? "row off" : "row"}>
                <span className="time" style={isLive(m) ? { color: "var(--red)", fontWeight: 700 } : undefined}>
                  {isLive(m) ? minute(m) : offLabel(m) || (m.home_goals === null ? m.time : "Final")}</span>
                <span className="teams">
                  <Logo type="teams" id={m.home_id} />{m.home_name}<br />
                  <Logo type="teams" id={m.away_id} />{m.away_name}
                  {m.home_goals !== null && !isLive(m) && m.pred && !m.pred.lowData && <After m={m} pick={market === "best" ? topPick(m.pred) : market} />}
                  {offLabel(m) && <small style={{ display: "block", color: "var(--mut)" }}>{m.status === "PST" ? "Se rejoacă la o dată nouă" : m.status === "CANC" ? "Nu se mai joacă" : "Meciul a fost întrerupt"}</small>}
                  {m.home_goals === null && !offLabel(m) && m.pred && <small style={{ display: "block", color: "var(--mut)" }}>
                    1: {Math.round(m.pred.home)}% · X: {Math.round(m.pred.draw)}% · 2: {Math.round(m.pred.away)}%
                    {m.pred.lowData ? " · puține date" : ""}</small>}
                </span>
                <b style={isLive(m) ? { color: "var(--red)" } : undefined}>
                  {isLive(m) ? m.live_home : m.home_goals ?? ""}<br />{isLive(m) ? m.live_away : m.away_goals ?? ""}</b>
              </Link>
            ))}
          </div>}
        </section>
      ))}
    </>
  );
}

// după meci: pronosticul de dinainte și dacă a ieșit
function After({ m, pick }: { m: any; pick: string }) {
  const r = itemResult({ pick, fixtures: m });
  if (r === null || m.pred[pick] == null) return null;
  return <small style={{ display: "block", color: "var(--mut)" }}>{pickLabel(pick)} · {Math.round(m.pred[pick])}% {r ? "✅" : "❌"}</small>;
}
