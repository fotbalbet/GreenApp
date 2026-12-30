"use client";
import { useState } from "react";
import AddPick from "@/components/AddPick";
import Ask from "@/components/Ask";
import { RANGES, rangeMean, rangePct } from "@/lib/calcul";
import { itemResult } from "@/lib/result";

const WHO = [["", "Total"], ["h", "Gazde"], ["a", "Oaspeți"]] as const;
const WHEN = [["goals", "Tot meciul"], ["ht", "Repriza 1"], ["h2", "Repriza 2"]] as const;

// Intervale de goluri: alegi cine marchează și când
export default function GoalRanges({ m, p }: { m: any; p: { lh: number; la: number } }) {
  const [who, setWho] = useState<string>("");
  const [when, setWhen] = useState<string>("goals");
  const kind = who + when, mean = rangeMean(p, kind);
  const tabs = (list: readonly (readonly [string, string])[], on: string, set: (k: string) => void) => (
    <div className="tabs">{list.map(([k, name]) => <button key={k} aria-pressed={on === k} onClick={() => set(k)}>{name}</button>)}</div>
  );
  return (
    <details className="fold">
      <summary><span><b>Intervale de goluri</b><small>Total, gazde sau oaspeți, pe meci și pe reprize</small></span></summary>
      <div style={{ display: "grid", gap: 8, padding: "0 12px 8px" }}>
        {tabs(WHO, who, setWho)}
        {tabs(WHEN, when, setWhen)}
        <small className="hint" style={{ margin: 0 }}>{who === "h" ? m.home_name : who === "a" ? m.away_name : "Ambele echipe"}: ne așteptăm la cam {mean.toFixed(1)} goluri.
          Capetele intră și ele: „1-3” iese la 1, 2 sau 3. <Ask to={when === "goals" ? "intervale-goluri" : "prima-repriza"} /></small>
      </div>
      {RANGES[kind].map((r) => {
        const pick = `${kind}_${r}`, v = rangePct(p, pick)!, res = itemResult({ pick, fixtures: m });
        return (
          <div className="row" key={pick}>
            <span className="teams">{r} goluri</span>
            <b>{v}%{res === null ? "" : res ? " ✅" : " ❌"}</b>
            {m.status === "NS" && <AddPick pick={{ fixture_id: m.id, pick, probability: v, name: `${m.home_name} – ${m.away_name}`, kickoff: m.kickoff }} />}
          </div>
        );
      })}
    </details>
  );
}
