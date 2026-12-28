import { db, dayKey } from "@/lib/db";

const COLORS = { V: "#187a43", E: "#5f6b64", "Î": "#c23b3b" };

export default async function TeamStats({ m, past }: { m: any; past: any[] }) {
  const teams: [number, string][] = [[m.home_id, m.home_name], [m.away_id, m.away_name]];
  const games = (id: number) => past.filter((x) => x.home_id === id || x.away_id === id);
  const goals = (x: any, id: number) =>
    x.home_id === id ? [x.home_goals, x.away_goals] : [x.away_goals, x.home_goals];

  // medii pe ultimele 15 meciuri din listă
  const averages = (list: any[], id: number) => {
    const l = list.slice(0, 15);
    if (!l.length) return "–";
    const sum = [0, 0];
    for (const x of l) goals(x, id).forEach((g, i) => (sum[i] += g));
    return `${(sum[0] / l.length).toFixed(2)} / ${(sum[1] / l.length).toFixed(2)}`;
  };

  const shots = (list: any[], id: number, kind: "shots" | "sot") => {
    const l = list.filter((x) => x["home_" + kind] != null && x.home_shots + x.away_shots > 0).slice(0, 15);
    if (!l.length) return "–";
    const mean = (own: boolean) => (l.reduce((s, x) => s + x[((x.home_id === id) === own ? "home_" : "away_") + kind], 0) / l.length).toFixed(1);
    return `${mean(true)} / ${mean(false)}`;
  };

  // meciuri directe, din toate competițiile
  const { data: h2h } = await db().from("fixtures").select("*")
    .or(`and(home_id.eq.${m.home_id},away_id.eq.${m.away_id}),and(home_id.eq.${m.away_id},away_id.eq.${m.home_id})`)
    .not("home_goals", "is", null).lt("kickoff", m.kickoff)
    .order("kickoff", { ascending: false }).limit(6);

  return (
    <>
      <h2>Forma (ultimele 5, cel mai recent primul)</h2>
      <div className="box">
        {teams.map(([id, name]) => (
          <div className="row" key={id}>
            <span className="teams">{name}</span>
            <span>
              {games(id).slice(0, 5).map((x) => {
                const [f, a] = goals(x, id);
                const r = f > a ? "V" : f === a ? "E" : "Î";
                return <b key={x.id} style={{ display: "inline-block", width: 22, marginLeft: 3, textAlign: "center",
                  borderRadius: 4, color: "#fff", background: COLORS[r] }}>{r}</b>;
              })}
            </span>
          </div>
        ))}
      </div>

      <h2>Goluri marcate / primite pe meci</h2>
      {teams.map(([id, name]) => (
        <div className="box" key={id} style={{ marginBottom: 8 }}>
          <div className="row"><b>{name}</b></div>
          <div className="row"><span>Total</span><b>{averages(games(id), id)}</b></div>
          <div className="row"><span>Acasă</span><b>{averages(past.filter((x) => x.home_id === id), id)}</b></div>
          <div className="row"><span>Deplasare</span><b>{averages(past.filter((x) => x.away_id === id), id)}</b></div>
        </div>
      ))}

      <h2>Șuturi pe meci (ale ei / ale adversarilor)</h2>
      {teams.map(([id, name]) => (
        <div className="box" key={id} style={{ marginBottom: 8 }}>
          <table className="table shots">
            <thead><tr><th className="team">{name}</th><th>Șuturi</th><th>Pe poartă</th></tr></thead>
            <tbody>{([["Total", games(id)], ["Acasă", past.filter((x) => x.home_id === id)], ["Deplasare", past.filter((x) => x.away_id === id)]] as const).map(([label, list]) => (
              <tr key={label}><td className="team">{label}</td><td>{shots(list, id, "shots")}</td><td>{shots(list, id, "sot")}</td></tr>
            ))}</tbody>
          </table>
        </div>
      ))}
      <small className="hint">Medii pe ultimele 15 meciuri cu date.</small>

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
