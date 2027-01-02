"use client";
import { useState } from "react";
import Link from "next/link";
import Slide from "@/components/Slide";

type Pair = [number, number]; // ea, adversara
export type Game = { id: number; home: boolean; rival: string; score: string; date: string; goals: Pair; ht: Pair | null; corners: Pair | null; half: Pair | null; cards: Pair | null; shots: Pair | null; sot: Pair | null };
type Kind = "goals" | "corners" | "cards" | "shots";

const SIDES = [["all", "Toate"], ["home", "Acasă"], ["away", "Deplasare"]] as const;
const KINDS: [Kind, string][] = [["goals", "Goluri"], ["corners", "Cornere"], ["cards", "Cartonașe"], ["shots", "Șuturi"]];
const LINES: Record<Kind, { both: number[]; own: number[]; does: string; gets: string }> = {
  goals: { both: [0.5, 1.5, 2.5, 3.5], own: [0.5, 1.5, 2.5], does: "marcate", gets: "primite" },
  corners: { both: [7.5, 8.5, 9.5, 10.5], own: [3.5, 4.5, 5.5], does: "ale ei", gets: "ale adversarilor" },
  cards: { both: [2.5, 3.5, 4.5], own: [0.5, 1.5, 2.5], does: "ale ei", gets: "ale adversarilor" },
  shots: { both: [19.5, 23.5, 27.5], own: [9.5, 11.5, 13.5], does: "ale ei", gets: "ale adversarilor" },
};

export default function TeamForm({ name, games }: { name: string; games: Game[] }) {
  const [side, setSide] = useState<(typeof SIDES)[number][0]>("all");
  const [kind, setKind] = useState<Kind>("goals");
  const list = games.filter((g) => side === "all" || g.home === (side === "home")).slice(0, 10);
  const result = (g: Game) => g.goals[0] > g.goals[1] ? "V" : g.goals[0] === g.goals[1] ? "E" : "I";
  const total = (r: string) => list.filter((g) => result(g) === r).length;

  const known = list.filter((g) => g[kind]), L = LINES[kind];
  const mean = (i: 0 | 1, k: keyof Pick<Game, "goals" | "corners" | "cards" | "shots" | "sot"> = kind) => {
    const l = list.filter((g) => g[k]);
    return l.length ? (l.reduce((s, g) => s + g[k]![i], 0) / l.length).toFixed(1) : "–";
  };
  const row = (label: string, hit: (g: Game) => boolean, from = known) => {
    const n = from.filter(hit).length;
    return (
      <div className="freq" key={label}><span>{label}</span><b>{n} din {from.length}</b>
        <i><u style={{ width: `${from.length ? n / from.length * 100 : 0}%` }} /></i></div>
    );
  };
  return (
    <>
      <div className="tabs" role="group" aria-label="Ce meciuri" style={{ background: "var(--card)" }}>{SIDES.map(([k, label]) =>
        <button key={k} aria-pressed={side === k} onClick={() => setSide(k)}>{label}</button>)}</div>
      <h2>{list.length === 1 ? "Ultimul meci" : `Ultimele ${list.length} meciuri`}<small className="sum">{total("V")} V · {total("E")} E · {total("I")} Î</small></h2>
      {!list.length ? <p>Niciun meci terminat aici.</p> : <>
        <Slide label="Ultimele meciuri" className="results" on={side}>{list.map((g) => (
          <Link key={g.id} href={`/meci/${g.id}`} className={`res${result(g)}`}>
            <b>{g.score}</b><span>{g.rival}</span><small>{g.home ? "acasă" : "deplasare"}<br />{g.date}</small>
          </Link>))}</Slide>
        <div className="tabs" role="group" aria-label="Ce statistici" style={{ background: "var(--card)", margin: "16px 0 10px" }}>{KINDS.map(([k, label]) =>
          <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{label}</button>)}</div>
        {!known.length ? <p>Nu avem aceste cifre pentru meciurile echipei.</p> : <>
          <div className="two">
            <div><b>{mean(0)}</b><small>{L.does}, pe meci</small></div>
            <div><b>{mean(1)}</b><small>{L.gets}, pe meci</small></div>
            {kind === "shots" && <><div><b>{mean(0, "sot")}</b><small>pe poartă, ale ei</small></div><div><b>{mean(1, "sot")}</b><small>pe poartă, ale adversarilor</small></div></>}
          </div>
          <h2>În tot meciul, ambele echipe</h2>
          <div className="box">
            {L.both.map((x) => row(`Peste ${x}`, (g) => g[kind]![0] + g[kind]![1] > x))}
            {kind === "goals" && <>
              {row("Ambele au marcat", (g) => g.goals[0] > 0 && g.goals[1] > 0)}
              {list.some((g) => g.ht) && row("Gol în prima repriză", (g) => g.ht![0] + g.ht![1] > 0, list.filter((g) => g.ht))}</>}
          </div>
          {kind === "corners" && list.filter((g) => g.half).length >= 3 && <>
            <h2>Cornere în prima repriză, ambele echipe</h2>
            <div className="box">{[3.5, 4.5, 5.5].map((x) => row(`Peste ${x}`, (g) => g.half![0] + g.half![1] > x, list.filter((g) => g.half)))}</div></>}
          <h2>Doar {name}</h2>
          <div className="box">
            {L.own.map((x) => row(`Peste ${x}`, (g) => g[kind]![0] > x))}
            {kind === "goals" && row("Fără gol primit", (g) => g.goals[1] === 0)}
          </div>
          <small className="hint">Arată ce s-a întâmplat deja, nu ce urmează. Estimarea noastră, care ține cont și de adversar, e pe pagina meciului.</small>
        </>}
      </>}
    </>
  );
}
