"use client";
import { useState } from "react";
import AddPick from "@/components/AddPick";
import { COMBO, comboCode, comboLabel, comboLines, pickPct } from "@/lib/calcul";
import { itemResult } from "@/lib/result";

const GROUPS = [["o", "Peste"], ["u", "Sub"], ["-", "Interval"]] as const;

// Rezultat și goluri pe același pronostic: „1X și sub 4.5 goluri”
export default function Combos({ m, p }: { m: any; p: { lh: number; la: number } }) {
  const [kind, setKind] = useState("dc1x");
  const [group, setGroup] = useState<string>("o");
  return (
    <details className="fold">
      <summary><span><b>Rezultat și goluri</b><small>1X, X2, 12, 1 sau 2, împreună cu numărul de goluri</small></span></summary>
      <div style={{ display: "grid", gap: 8, padding: "0 12px 8px" }}>
        <div className="tabs">{Object.entries(COMBO).map(([k, n]) => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{n}</button>)}</div>
        <div className="tabs">{GROUPS.map(([k, n]) => <button key={k} aria-pressed={group === k} onClick={() => setGroup(k)}>{n}</button>)}</div>
        <small className="hint" style={{ margin: 0 }}>Trebuie să iasă amândouă. „Sub 4.5” e același lucru cu 0-4 goluri.</small>
      </div>
      {comboLines(kind).filter((l) => l.includes(group)).map((l) => {
        const pick = comboCode(kind, l), v = pickPct(p, pick) ?? pickPct(p, `${kind}_${l}`)!, res = itemResult({ pick, fixtures: m });
        return (
          <div className="row" key={pick}>
            <span className="teams">{COMBO[kind]} și {comboLabel(l)}</span>
            <b>{v}%{res === null ? "" : res ? " ✅" : " ❌"}</b>
            {m.status === "NS" && <AddPick pick={{ fixture_id: m.id, pick, probability: v, name: `${m.home_name} – ${m.away_name}`, kickoff: m.kickoff }} />}
          </div>
        );
      })}
    </details>
  );
}
