import { admin } from "@/lib/server";
import { api } from "@/lib/api-football";
import { Logo } from "@/components/fav";

export default async function Standings({ m }: { m: any }) {
  const db = admin();
  const { data: league } = await db.from("leagues").select("season, standings, standings_at").eq("id", m.league_id).maybeSingle();
  if (!league) return null;
  let groups: any[] = league.standings ?? [];
  // o cerere la API cel mult o dată la 3 ore pentru fiecare ligă
  if (Date.now() - Date.parse(league.standings_at ?? "1970-01-01") > 3 * 36e5) {
    try {
      const [r] = await api(`/standings?league=${m.league_id}&season=${league.season}`);
      const fresh = (r?.league.standings ?? []).map((g: any[]) => ({
        name: g[0]?.group ?? "",
        rows: g.map((x) => ({ rank: x.rank, id: x.team.id, name: x.team.name, p: x.all.played, w: x.all.win,
          d: x.all.draw, l: x.all.lose, gd: x.goalsDiff, pts: x.points })),
      }));
      if (fresh.length) groups = fresh;
      await db.from("leagues").update({ standings: groups, standings_at: new Date().toISOString() }).eq("id", m.league_id);
    } catch {} // limită atinsă: rămâne ultimul clasament salvat
  }
  const ours = (id: number) => id === m.home_id || id === m.away_id;
  const shown = groups.filter((g) => g.rows.some((x: any) => ours(x.id)));
  if (!shown.length) return null;
  const place = (id: number) => shown.flatMap((g) => g.rows).find((x: any) => x.id === id)?.rank;
  const places = [[m.home_name, place(m.home_id)], [m.away_name, place(m.away_id)]].filter(([, r]) => r);

  return (
    <details className="fold">
      <summary>
        <span><b>Clasament</b><small>{places.map(([n, r]) => `${n}: locul ${r}`).join(" · ")}</small></span>
      </summary>
      {shown.map((g) => (
        <div key={g.name}>
          {shown.length > 1 && <h3>{g.name}</h3>}
          <table className="table">
            <thead><tr><th>#</th><th className="team">Echipa</th><th title="Meciuri">M</th><th title="Victorii">V</th>
              <th title="Egaluri">E</th><th title="Înfrângeri">Î</th><th title="Golaveraj">+/-</th><th title="Puncte">P</th></tr></thead>
            <tbody>
              {g.rows.map((x: any) => (
                <tr key={x.id} className={ours(x.id) ? "on" : undefined}>
                  <td>{x.rank}</td><td className="team"><span><Logo type="teams" id={x.id} />{x.name}</span></td><td>{x.p}</td>
                  <td>{x.w}</td><td>{x.d}</td><td>{x.l}</td><td>{x.gd > 0 ? `+${x.gd}` : x.gd}</td><td><b>{x.pts}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </details>
  );
}
