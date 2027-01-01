import Link from "next/link";
import Ask from "@/components/Ask";
import { Logo } from "@/components/fav";
import { db, dayKey } from "@/lib/db";

const COLORS = { V: "#187a43", E: "#5f6b64", "Î": "#c23b3b" };

export default async function TeamStats({ m, past }: { m: any; past: any[] }) {
  const teams: [number, string][] = [[m.home_id, m.home_name], [m.away_id, m.away_name]];
  const games = (id: number) => past.filter((x) => x.home_id === id || x.away_id === id);
  const goals = (x: any, id: number) =>
    x.home_id === id ? [x.home_goals, x.away_goals] : [x.away_goals, x.home_goals];

  // meciuri directe, din toate competițiile
  const { data: h2h } = await db().from("fixtures").select("*")
    .or(`and(home_id.eq.${m.home_id},away_id.eq.${m.away_id}),and(home_id.eq.${m.away_id},away_id.eq.${m.home_id})`)
    .not("home_goals", "is", null).lt("kickoff", m.kickoff)
    .order("kickoff", { ascending: false }).limit(6);

  return (
    <>
      <h2>Echipele <Ask to="forma-5-meciuri" /></h2>
      <div className="box">
        {teams.map(([id, name]) => (
          <Link className="row" key={id} href={`/echipa/${id}?liga=${m.league_id}`}>
            <span className="teams"><Logo type="teams" id={id} />{name}<br /><small>Vezi pagina echipei</small></span>
            <span style={{ whiteSpace: "nowrap" }}>
              {games(id).slice(0, 5).map((x) => {
                const [f, a] = goals(x, id);
                const r = f > a ? "V" : f === a ? "E" : "Î";
                return <b key={x.id} style={{ display: "inline-block", width: 22, marginLeft: 3, textAlign: "center",
                  borderRadius: 4, color: "#fff", background: COLORS[r] }}>{r}</b>;
              })} ›
            </span>
          </Link>
        ))}
      </div>
      <small className="hint">Ultimele 5 meciuri, cel mai recent primul. Apasă pe o echipă pentru goluri, cornere, cartonașe și șuturi.</small>

      <h2>Meciuri directe</h2>
      <div className="box">
        {(h2h ?? []).map((x) => (
          <div className="row" key={x.id}>
            <span className="teams">{x.home_name} – {x.away_name}<br />
              <small>{dayKey(x.kickoff).split("-").reverse().join(".")}</small></span>
            <b>{x.home_goals}-{x.away_goals}</b>
          </div>
        ))}
        {!h2h?.length && <div className="row">Nu există meciuri directe în date.</div>}
      </div>
    </>
  );
}
