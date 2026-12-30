import AddPick from "@/components/AddPick";
import Ask from "@/components/Ask";
import { pickLabel } from "@/lib/calcul";
import { itemResult } from "@/lib/result";

export default function BestPick({ m, past, pick, p }: { m: any; past: any[]; pick: string; p: number }) {
  const kind = pick.split("_")[0], out = itemResult({ pick, fixtures: m });
  const stat = kind === "corners" ? "corners" : kind.includes("cards") ? "cards" : kind === "ht" ? "ht" : "goals";
  const word = { corners: "cornere", cards: "cartonașe", goals: "goluri", ht: "goluri în prima repriză" }[stat];

  const lines = [[m.home_id, m.home_name, true], [m.away_id, m.away_name, false]].map(([id, name, isHome]: any) => {
    const list = past.filter((x) => (x.home_id === id || x.away_id === id) && x["home_" + stat] != null).slice(0, 5);
    if (!list.length) return null;
    let own = 0, other = 0, hits = 0;
    for (const x of list) {
      const atHome = x.home_id === id;
      const mine = atHome ? "home_" : "away_", theirs = atHome ? "away_" : "home_";
      own += x[mine + stat];
      other += x[theirs + stat];
      // așază echipa pe poziția pe care o are în meciul de acum
      const f: any = {};
      for (const s of ["goals", "corners", "cards", "ht"]) {
        f[(isHome ? "home_" : "away_") + s] = x[mine + s];
        f[(isHome ? "away_" : "home_") + s] = x[theirs + s];
      }
      if (itemResult({ pick, fixtures: f })) hits++;
    }
    const verb = stat === "goals" || stat === "ht" ? ["au marcat", "au primit"] : stat === "corners" ? ["au obținut", "au cedat"] : ["au luat", "adversarii au luat"];
    return (
      <p key={id}>
        <b>{name}</b> ({isHome ? "gazde" : "oaspeți"}): în ultimele {list.length} meciuri {verb[0]} <b>{own}</b> {word} și {verb[1]} <b>{other}</b>
        {" "}(medie {(own / list.length).toFixed(1)} / {(other / list.length).toFixed(1)}). Meciurile lor indică acest pronostic în <b>{hits} din {list.length}</b>.
      </p>
    );
  });

  return (
    <>
      <h2>⭐ Cel mai mare procentaj <Ask to="procent-si-cota" /></h2>
      <div className="box" style={{ border: "2px solid var(--top)" }}>
        <div className="row">
          <span className="teams"><b>{pickLabel(pick)}</b></span>
          <b className="pct" style={{ fontSize: 22 }}>{p}%{out === null ? "" : out ? " ✅" : " ❌"}</b>
          {m.status === "NS" && <AddPick pick={{ fixture_id: m.id, pick, probability: p,
            name: `${m.home_name} – ${m.away_name}`, kickoff: m.kickoff }} />}
        </div>
        <div style={{ padding: "0 12px" }}>
          {lines}
          <p><small>Procentul vine din model, care folosește mai multe meciuri{stat === "goals" || stat === "ht" ? " și forța adversarilor" : ""},
            nu doar ultimele 5. Un procent mare înseamnă de obicei și o cotă mică.</small></p>
        </div>
      </div>
    </>
  );
}
