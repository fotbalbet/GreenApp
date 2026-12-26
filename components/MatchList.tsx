"use client";
import { useState } from "react";
import Link from "next/link";
import { useFav, Logo } from "@/components/fav";

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function MatchList({ matches }: { matches: any[] }) {
  const { fav, toggle } = useFav();
  const [q, setQ] = useState("");
  const [league, setLeague] = useState(0);
  const [onlyFav, setOnlyFav] = useState(false);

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
          <h2>
            <button onClick={() => toggle("leagues", id)} style={{ padding: "2px 8px", marginRight: 8 }}>
              {fav.leagues.includes(id) ? "★" : "☆"}
            </button>
            <Logo type="leagues" id={id} />{names.get(id)}
          </h2>
          <div className="box">
            {[...list].sort((a, b) => Number(isFav(b)) - Number(isFav(a))).map((m) => (
              <Link key={m.id} href={`/meci/${m.id}`} className="row">
                <span className="time">{m.home_goals === null ? m.time : "Final"}</span>
                <span className="teams">
                  <Logo type="teams" id={m.home_id} />{m.home_name}<br />
                  <Logo type="teams" id={m.away_id} />{m.away_name}
                </span>
                <b>{m.home_goals ?? ""}<br />{m.away_goals ?? ""}</b>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
