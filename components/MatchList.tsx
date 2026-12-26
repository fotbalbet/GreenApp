"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { isLive, minute } from "@/lib/live";
import { useFav, Logo } from "@/components/fav";

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function MatchList({ matches }: { matches: any[] }) {
  const { fav, toggle } = useFav();
  const [q, setQ] = useState("");
  const [league, setLeague] = useState(0);
  const [onlyFav, setOnlyFav] = useState(false);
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

  const isFav = (m: any) =>
    fav.leagues.includes(m.league_id) || fav.teams.includes(m.home_id) || fav.teams.includes(m.away_id);
  const names = new Map<number, string>(matches.map((m) => [m.league_id, m.title]));
  const shown = matches.filter((m) =>
    (!league || m.league_id === league) && (!onlyFav || isFav(m)) &&
    plain(`${m.home_name} ${m.away_name}`).includes(plain(q.trim())));

  const groups = new Map<number, any[]>();
  for (const m of shown) groups.set(m.league_id, [...(groups.get(m.league_id) ?? []), m]);
  // favoritele primele
  const sorted = [...groups].sort((a, b) => Number(b[1].some(isFav)) - Number(a[1].some(isFav)));

  return (
    <>
      <div className="form" style={{ marginTop: 8 }}>
        <input placeholder="Caută echipă" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={league} onChange={(e) => setLeague(Number(e.target.value))}
          style={{ font: "inherit", fontSize: 16, padding: 10, borderRadius: 8 }}>
          <option value={0}>Toate ligile</option>
          {[...names].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
        <button onClick={() => setOnlyFav(!onlyFav)}>{onlyFav ? "★ Doar favorite" : "☆ Arată doar favorite"}</button>
      </div>
      {!shown.length && <p>Niciun meci pentru filtrele alese.</p>}
      {sorted.map(([id, list]) => (
        <section key={id}>
          <h2 style={{ display: "flex", alignItems: "center" }}>
            <button onClick={() => toggle("leagues", id)} style={{ padding: "2px 8px", marginRight: 8 }}>
              {fav.leagues.includes(id) ? "★" : "☆"}
            </button>
            <span onClick={() => flip(id)} style={{ flex: 1, cursor: "pointer" }}>
              <Logo type="leagues" id={id} />{names.get(id)} ({list.length})
            </span>
            <button onClick={() => flip(id)} aria-expanded={!closed.includes(id)} aria-label="Deschide sau închide liga"
              style={{ padding: "2px 12px" }}>{closed.includes(id) && !q.trim() ? "▸" : "▾"}</button>
          </h2>
          {(!closed.includes(id) || q.trim() !== "") && <div className="box">
            {[...list].sort((a, b) => Number(isFav(b)) - Number(isFav(a))).map((m) => (
              <Link key={m.id} href={`/meci/${m.id}`} className="row">
                <span className="time" style={isLive(m) ? { color: "#d64545", fontWeight: 700 } : undefined}>
                  {isLive(m) ? minute(m) : m.home_goals === null ? m.time : "Final"}</span>
                <span className="teams">
                  <Logo type="teams" id={m.home_id} />{m.home_name}<br />
                  <Logo type="teams" id={m.away_id} />{m.away_name}
                </span>
                <b style={isLive(m) ? { color: "#d64545" } : undefined}>
                  {isLive(m) ? m.live_home : m.home_goals ?? ""}<br />{isLive(m) ? m.live_away : m.away_goals ?? ""}</b>
              </Link>
            ))}
          </div>}
        </section>
      ))}
    </>
  );
}
