import AddPick from "@/components/AddPick";
import Ask from "@/components/Ask";
import { pickLabel } from "@/lib/calcul";
import { itemResult } from "@/lib/result";

type P = { pick: string; p: number };
const RESULT = ["home", "draw", "away", "dc1x", "dcx2", "dc12"], SCORES = ["homescores", "awayscores", "home2", "away2", "gg", "ggor25", "ggand25"];
const kindOf = (pick: string) => pick.startsWith("corners") ? "corners" : pick.includes("cards") ? "cards" : RESULT.includes(pick) ? "result" : "goals";

// Cel mai mare procent din fiecare categorie (rezultat, goluri, cornere, cartonașe), ca să nu fie trei variante ale aceluiași pronostic
export function bestThree(all: P[]) {
  const sorted = [...all].sort((a, b) => b.p - a.p);
  const out = sorted.filter((x, i) => sorted.findIndex((y) => kindOf(y.pick) === kindOf(x.pick)) === i);
  // fără cornere și cartonașe la liga asta: mai punem un pronostic de goluri, de alt fel
  const goals = out.find((x) => kindOf(x.pick) === "goals");
  if (out.length < 3 && goals) {
    const more = sorted.find((x) => kindOf(x.pick) === "goals" && SCORES.includes(x.pick) !== SCORES.includes(goals.pick));
    if (more) out.push(more);
  }
  return out.slice(0, 3).sort((a, b) => b.p - a.p);
}

export default function BestPick({ m, past, picks }: { m: any; past: any[]; picks: P[] }) {
  // de câte ori a ieșit pronosticul în ultimele 5 meciuri ale fiecărei echipe
  const recent = (pick: string) => {
    const kind = kindOf(pick), stat = kind === "corners" || kind === "cards" ? kind : pick.startsWith("ht") ? "ht" : "goals";
    return [[m.home_id, m.home_name, true], [m.away_id, m.away_name, false]].flatMap(([id, name, isHome]: any) => {
      const list = past.filter((x) => (x.home_id === id || x.away_id === id) && x["home_" + stat] != null).slice(0, 5);
      // așază echipa pe poziția pe care o are în meciul de acum
      const hits = list.filter((x) => {
        const atHome = x.home_id === id, f: any = {};
        for (const s of ["goals", "corners", "cards", "ht"]) {
          f[(isHome ? "home_" : "away_") + s] = x[(atHome ? "home_" : "away_") + s];
          f[(isHome ? "away_" : "home_") + s] = x[(atHome ? "away_" : "home_") + s];
        }
        return itemResult({ pick, fixtures: f });
      }).length;
      return list.length ? [`${name} ${hits} din ${list.length}`] : [];
    }).join(" · ");
  };
  return (
    <>
      <h2>⭐ {picks.length > 1 ? `Cele mai bune ${picks.length} pentru meciul ăsta` : "Cel mai mare procentaj"} <Ask to="procent-si-cota" /></h2>
      <div className="box" style={{ border: "2px solid var(--top)" }}>
        {picks.map(({ pick, p }) => {
          const out = itemResult({ pick, fixtures: m });
          return (
            <div className="row" key={pick}>
              <span className="teams"><b>{pickLabel(pick)}</b><small className="hint" style={{ margin: 0 }}>{recent(pick)}</small></span>
              <b className="pct" style={{ fontSize: 20, whiteSpace: "nowrap" }}>{p}%{out === null ? "" : out ? " ✅" : " ❌"}</b>
              {m.status === "NS" && <AddPick pick={{ fixture_id: m.id, pick, probability: p,
                name: `${m.home_name} – ${m.away_name}`, kickoff: m.kickoff }} />}
            </div>
          );
        })}
      </div>
      <small className="hint">Cel mai mare procent din fiecare categorie. Sub fiecare: de câte ori ar fi ieșit în ultimele meciuri ale echipelor. Un procent mare înseamnă de obicei și o cotă mică.</small>
    </>
  );
}
