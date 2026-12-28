"use client";
import { useMemo, useState } from "react";

const BETS = 100, RUNS = 2000, STAKES = [1, 2, 5, 10];
const num = (s: string) => Number(s.replace(",", "."));

// 2000 de vieți paralele: 100 de pariuri, mereu același procent din banca rămasă
function simulate(p: number, odds: number, pct: number, seed: number) {
  let s = seed;
  const random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const at: number[][] = Array.from({ length: BETS + 1 }, () => []);
  const streaks: number[] = []; let half = 0;
  for (let r = 0; r < RUNS; r++) {
    let bank = 100, run = 0, worst = 0, low = 100;
    at[0].push(100);
    for (let i = 1; i <= BETS; i++) {
      const stake = bank * pct / 100, win = random() < p;
      bank += win ? stake * (odds - 1) : -stake;
      run = win ? 0 : run + 1; worst = Math.max(worst, run); low = Math.min(low, bank);
      at[i].push(bank);
    }
    streaks.push(worst); if (low <= 50) half++;
  }
  const q = (l: number[], x: number) => l[Math.floor(x * (l.length - 1))];
  const lines = at.map((l) => { l.sort((a, b) => a - b); return [q(l, 0.1), q(l, 0.5), q(l, 0.9)]; });
  streaks.sort((a, b) => a - b);
  return { lines, end: lines[BETS], half: half / RUNS * 100, streak: q(streaks, 0.5) };
}

export default function Simulator() {
  const [chance, setChance] = useState("70"), [odds, setOdds] = useState("1.35");
  const [pct, setPct] = useState(1), [seed, setSeed] = useState(1);
  const p = num(chance) / 100, o = num(odds), ok = p > 0 && p < 1 && o > 1 && o <= 100;
  const all = useMemo(() => ok ? STAKES.map((s) => simulate(p, o, s, seed)) : null, [ok, p, o, seed]);
  const sim = all?.[STAKES.indexOf(pct)], edge = (p * o - 1) * 100;

  const W = 340, H = 180, top = sim ? Math.max(120, ...sim.lines.map((l) => l[2])) * 1.05 : 1;
  const xy = (i: number, v: number) => `${(i / BETS * W).toFixed(1)},${(H - v / top * H).toFixed(1)}`;
  const path = (k: number) => sim!.lines.map((l, i) => xy(i, l[k])).join(" ");
  const f = (v: number) => Math.round(v);

  return (
    <div className="form">
      <h1 className="title">Ce se poate întâmpla?</h1>
      <span>Pornești cu 100 de lei și pui 100 de pariuri la fel. Le jucăm de {RUNS} de ori și vedem cum iese.</span>
      <div className="card form">
        <div className="line">
          <label style={{ flex: 1, minWidth: 0 }}>Șansa (%)<input style={{ width: "100%" }} inputMode="decimal" value={chance} onChange={(e) => setChance(e.target.value)} /></label>
          <label style={{ flex: 1, minWidth: 0 }}>Cota<input style={{ width: "100%" }} inputMode="decimal" value={odds} onChange={(e) => setOdds(e.target.value)} /></label>
        </div>
        <b>Miza la fiecare pariu</b>
        <div className="tabs" role="group" aria-label="Miza">
          {STAKES.map((s) => <button key={s} aria-pressed={s === pct} onClick={() => setPct(s)}>{s}%</button>)}
        </div>
      </div>
      {!sim ? <p>Pune o șansă între 1 și 99 și o cotă mai mare de 1.</p> : <>
        <div className="card">
          <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`După 100 de pariuri: rău ${f(sim.end[0])} lei, la mijloc ${f(sim.end[1])} lei, bine ${f(sim.end[2])} lei`} style={{ display: "block", width: "100%" }}>
            <polygon points={`${path(2)} ${sim.lines.map((l, i) => xy(i, l[0])).reverse().join(" ")}`} fill="#25e06b22" />
            <line x1="0" x2={W} y1={H - 100 / top * H} y2={H - 100 / top * H} stroke="var(--mut)" strokeDasharray="4 5" />
            <polyline points={path(0)} fill="none" stroke="var(--red)" strokeWidth="2" />
            <polyline points={path(2)} fill="none" stroke="#7fd9a3" strokeWidth="2" />
            <polyline points={path(1)} fill="none" stroke="var(--top)" strokeWidth="3" />
          </svg>
          <small className="hint">Linia punctată: cei 100 de lei de la început.</small>
        </div>
        <div className="box">
          <div className="row"><span>Dacă ai ghinion <small className="hint" style={{ margin: 0 }}>1 din 10 termină sub</small></span><b style={{ color: "var(--red)" }}>{f(sim.end[0])} lei</b></div>
          <div className="row"><span>La mijloc <small className="hint" style={{ margin: 0 }}>jumătate termină sub, jumătate peste</small></span><b>{f(sim.end[1])} lei</b></div>
          <div className="row"><span>Dacă ai noroc <small className="hint" style={{ margin: 0 }}>1 din 10 termină peste</small></span><b className="pct">{f(sim.end[2])} lei</b></div>
          <div className="row"><span>Cea mai lungă serie pierdută, de obicei</span><b>{sim.streak} la rând</b></div>
        </div>
        <p className="means" style={{ margin: 0 }}>{Math.abs(edge) < 0.05 ? "La cota și șansa asta, în medie nu câștigi și nu pierzi."
          : edge < 0 ? <>La cota și șansa asta, în medie <b>pierzi {(-edge).toFixed(1)} lei la fiecare 100 pariați</b>. Nicio miză nu schimbă asta, doar cât de repede se întâmplă.</>
          : <>La cota și șansa asta, în medie ai câștiga {edge.toFixed(1)} lei la fiecare 100 pariați. Dar numai dacă șansa e chiar atât de mare: e o estimare, nu o certitudine.</>}</p>
        <h2 style={{ margin: "6px 0 -4px" }}>Aceleași pariuri, altă miză</h2>
        <div className="box">
          <table className="table sim"><thead><tr><th>Miza</th><th>Ghinion</th><th>La mijloc</th><th>Banca înjumătățită</th></tr></thead>
            <tbody>{STAKES.map((s, i) => <tr key={s} className={s === pct ? "on" : undefined}><td>{s}%</td><td>{f(all![i].end[0])} lei</td><td>{f(all![i].end[1])} lei</td>
              <td>{all![i].half < 0.5 ? "aproape niciodată" : `în ${f(all![i].half)}% din cazuri`}</td></tr>)}</tbody></table>
        </div>
        <button onClick={() => setSeed(seed + 1)}>Joacă din nou</button>
      </>}
    </div>
  );
}
