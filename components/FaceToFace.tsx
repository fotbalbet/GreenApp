const ROWS: [string, string, boolean][] = [["Goluri marcate", "goals", true], ["Goluri primite", "goals", false], ["Cornere", "corners", true],
  ["Cartonașe", "cards", true], ["Șuturi", "shots", true], ["Șuturi pe poartă", "sot", true]];

// Gazdele cu meciurile lor de acasă, oaspeții cu cele din deplasare: exact situația din meciul ăsta
export default function FaceToFace({ m, past }: { m: any; past: any[] }) {
  const home = past.filter((x) => x.home_id === m.home_id).slice(0, 10), away = past.filter((x) => x.away_id === m.away_id).slice(0, 10);
  if (home.length < 3 || away.length < 3) return null;
  const mean = (list: any[], side: "home_" | "away_", k: string) => {
    const l = list.filter((x) => x[side + k] != null && (!/shots|sot/.test(k) || x.home_shots + x.away_shots > 0));
    return l.length < 3 ? null : l.reduce((s, x) => s + x[side + k], 0) / l.length;
  };
  const rows = ROWS.map(([label, k, own]) => ({ label, h: mean(home, own ? "home_" : "away_", k), a: mean(away, own ? "away_" : "home_", k) }))
    .filter((r): r is { label: string; h: number; a: number } => r.h !== null && r.a !== null);
  const wins = [home.filter((x) => x.home_goals > x.away_goals).length, away.filter((x) => x.away_goals > x.home_goals).length];
  const bar = (v: number, top: number) => <i><u style={{ width: `${top ? v / top * 100 : 0}%` }} /></i>;
  return (
    <details className="fold" id="fata">
      <summary><span><b>Față în față</b><small>{rows.filter((r) => /marcate|Cornere/.test(r.label)).map((r) => `${r.label}: ${r.h.toFixed(1)} – ${r.a.toFixed(1)}`).join(" · ")}</small></span></summary>
      <div className="vs2teams"><span><b>{m.home_name}</b><small>acasă, {home.length} meciuri</small></span>
        <span><b>{m.away_name}</b><small>deplasare, {away.length} meciuri</small></span></div>
      <div className="vs2"><b>{wins[0]} din {home.length}</b><span>Victorii</span><b>{wins[1]} din {away.length}</b>{bar(wins[0] / home.length, 1)}{bar(wins[1] / away.length, 1)}</div>
      {rows.map(({ label, h, a }) => (
        <div className="vs2" key={label}><b>{h.toFixed(1)}</b><span>{label}</span><b>{a.toFixed(1)}</b>{bar(h, Math.max(h, a))}{bar(a, Math.max(h, a))}</div>
      ))}
      <small className="hint" style={{ padding: "4px 12px 12px" }}>Medii pe meci. Gazdele doar cu meciurile de acasă, oaspeții doar cu cele din deplasare.</small>
    </details>
  );
}
