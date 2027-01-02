"use client";
import { useState } from "react";
import Link from "next/link";
import { HT_SHARE, LABELS, pickLabel, poisson, type predict } from "@/lib/calcul";

type Goals = { p: NonNullable<ReturnType<typeof predict>>; muH: number; muA: number;
  attH: number; defH: number; attA: number; defA: number; n: number };
type Line = { line: number; p: number; own: number; league: number; avg: number; mean?: number };
type Key = keyof typeof LABELS;

const nr = (x: number, d = 1) => x.toFixed(d);
const than = (x: number, more: string, less: string) => {
  const d = Math.round((x - 1) * 100);
  return Math.abs(d) < 3 ? "cam cât media ligii" : `cu ${Math.abs(d)}% ${d > 0 ? more : less} decât media ligii`;
};
const Bar = ({ name, v, on }: { name: string; v: number; on: boolean }) => (
  <div className={on ? "bar-row on" : "bar-row"}>
    <span>{name}</span><i><em style={{ width: `${Math.max(v, 0.5)}%` }} /></i><b>{nr(v)}%</b>
  </div>
);

// Explică un procent folosind exact numerele din care a fost calculat
export default function Why({ first, home, away, goals, lines }:
  { first?: string; home: string; away: string; goals: Goals | null; lines: Record<string, Line> }) {
  const keys = [...(goals ? Object.keys(LABELS) : []), ...Object.keys(lines)];
  const [pick, setPick] = useState(first ?? keys[0]);
  if (!keys.length) return null;
  const x = lines[pick], p = x ? x.p : goals!.p[pick as Key];

  function goalSteps(g: Goals) {
    const { lh, la } = g.p, d = (l: number) => poisson(l, 12).map((v) => v * 100);
    // șansa pentru 0, 1, 2, 3 și 4+ goluri; from = de la câte goluri iese pronosticul
    const count = (l: number, from: number) => {
      const a = d(l), all = [...a.slice(0, 4), 100 - a.slice(0, 4).reduce((s, v) => s + v, 0)];
      return all.map((v, i) => <Bar key={i} name={i === 4 ? "4+ goluri" : i === 1 ? "1 gol" : `${i} goluri`} v={v} on={i >= from} />);
    };
    const total: Record<string, number> = { over15: 2, over25: 3, over35: 4 };
    const half: Record<string, number> = { "ht_0.5": 1, "ht_1.5": 2, "ht_2.5": 3 };
    const one: Record<string, [string, number, number]> = {
      homescores: [home, lh, 1], home2: [home, lh, 2], awayscores: [away, la, 1], away2: [away, la, 2] };
    const wins: Record<string, string> = { home: "1", draw: "X", away: "2", dc1x: "1X", dcx2: "X2", dc12: "12", dc1xo: "1X", dcx2o: "X2" };
    return (
      <>
        <li><b>De la ce pornim.</b> În ultima vreme, în liga asta gazdele marchează în medie {nr(g.muH, 2)} goluri, iar oaspeții {nr(g.muA, 2)}.</li>
        <li><b>Cât de puternice sunt echipele</b>, ținând cont și de adversarii pe care i-au avut:
          <ul>
            <li><b>{home}</b> marchează {than(g.attH, "mai mult", "mai puțin")} și primește {than(g.defH, "mai mult", "mai puțin")}.</li>
            <li><b>{away}</b> marchează {than(g.attA, "mai mult", "mai puțin")} și primește {than(g.defA, "mai mult", "mai puțin")}.</li>
          </ul></li>
        <li><b>La ce ne așteptăm:</b> în medie {nr(lh)} goluri pentru {home} și {nr(la)} pentru {away}. Nu e un scor, ci o medie.</li>
        <li><b>Cum iese procentul.</b>{" "}
          {pick in half ? `Cam ${Math.round(HT_SHARE * 100)}% din goluri se dau până la pauză, deci ne așteptăm la ${nr((lh + la) * HT_SHARE)} în prima repriză. Adunăm șansele potrivite (verde):`
            : pick in total ? "Adunăm șansele pentru numărul de goluri potrivit (verde):"
            : pick in one ? `Adunăm șansele pentru golurile marcate de ${one[pick][0]} (verde):`
            : pick === "gg" ? "Trebuie să marcheze amândouă, așa că înmulțim cele două șanse:"
            : pick === "ggor25" ? "Iese la peste 2.5 goluri, dar și la 1-1. Adunăm cele două șanse:"
            : pick === "ggand25" ? "Pornim de la „ambele marchează” și scădem scorul 1-1, care are doar 2 goluri:"
            : "Adunăm rezultatele potrivite (verde):"}
          {pick in half ? count((lh + la) * HT_SHARE, half[pick])
            : pick in total ? count(lh + la, total[pick])
            : pick in one ? count(one[pick][1], one[pick][2])
            : pick === "gg" ? <><Bar name="Marchează gazdele" v={g.p.homescores} on /><Bar name="Marchează oaspeții" v={g.p.awayscores} on /></>
            : pick === "ggor25" ? <><Bar name="Peste 2.5 goluri" v={g.p.over25} on /><Bar name="Scor 1-1" v={(d(lh)[1] * d(la)[1]) / 100} on /></>
            : pick === "ggand25" ? <><Bar name="Ambele marchează" v={g.p.gg} on /><Bar name="Scor 1-1" v={(d(lh)[1] * d(la)[1]) / 100} on={false} /></>
            : <><Bar name="1 (gazde)" v={g.p.home} on={wins[pick].includes("1")} /><Bar name="X (egal)" v={g.p.draw} on={wins[pick].includes("X")} />
                <Bar name="2 (oaspeți)" v={g.p.away} on={wins[pick].includes("2")} /></>}
          {pick === "dc1xo" && <p>Apoi scădem scorurile 0-0 și 1-0, pentru că au mai puțin de 2 goluri.</p>}
          {pick === "dcx2o" && <p>Apoi scădem scorurile 0-0 și 0-1, pentru că au mai puțin de 2 goluri.</p>}
        </li>
      </>
    );
  }
  function lineSteps(l: Line) {
    const what = pick.includes("fouls") ? "faulturi" : pick.includes("sot") ? "șuturi pe poartă" : pick.includes("shots") ? "șuturi" : pick.includes("corners") ? "cornere" : "cartonașe";
    const when = pick.includes("htcorners") ? " în prima repriză" : pick.includes("h2corners") ? " în a doua repriză" : "";
    const team = /^h(ht|h2)?(corners|cards|shots|sot|fouls)/.test(pick) ? home : /^a(ht|h2)?(corners|cards|shots|sot|fouls)/.test(pick) ? away : null;
    return (
      <>
        <li><b>Ce spun echipele.</b> După ultimele lor meciuri (cel mult 15 fiecare), ne așteptăm în medie la {nr(l.avg)} {what}{when}
          {team ? ` pentru ${team}` : when ? "" : " în total"}.{when && ` Cam ${when.includes("prima") ? 47 : 53}% din cornere se dau atunci.`}</li>
        <li><b>Ce spune liga.</b> {l.mean !== undefined ? <>Media{when} în această competiție e de {nr(l.mean)}{team && (team === home ? " la gazde" : " la oaspeți")}, deci două echipe obișnuite ar trece de {nr(l.line)} cam în {nr(l.league)}% din meciuri.</>
          : <>Pragul de {nr(l.line)} e depășit în {nr(l.league)}% din meciurile din această competiție.</>}</li>
        <li><b>Cum iese procentul.</b> 15 meciuri pot păcăli, așa că apropiem cifra echipelor de cea a ligii:
          <Bar name="Doar echipele" v={l.own} on={false} /><Bar name="Doar liga" v={l.league} on={false} /><Bar name="Procentul nostru" v={l.p} on />
        </li>
      </>
    );
  }

  const yes = Math.round(p);
  return (
    <details className="fold why">
      <summary><span><b>De ce {nr(p)}%?</b><small>{pickLabel(pick)}</small></span></summary>
      <div>
        <select aria-label="Alege procentul explicat" value={pick} onChange={(e) => setPick(e.target.value)}>
          {keys.map((k) => <option key={k} value={k}>{pickLabel(k)}: {nr(lines[k]?.p ?? goals!.p[k as Key])}%</option>)}
        </select>
        <ol>{x ? lineSteps(x) : goalSteps(goals!)}</ol>
        <p className="means">Din 100 de meciuri ca acesta, cam <b>{yes}</b> ar ieși așa și <b>{100 - yes}</b> nu.</p>
        <p><small>{!x && goals!.n < 8 && "Una dintre echipe are puține meciuri, deci cifra e doar orientativă. "}
          {!x && "Meciurile recente contează mai mult: unul de acum 6 luni are jumătate din greutate. "}Calculul nu știe de accidentări, echipa de start,
          motivație sau vreme. <Link href="/acuratete"><u>Vezi cât de des au ieșit procentele</u></Link></small></p>
      </div>
    </details>
  );
}
