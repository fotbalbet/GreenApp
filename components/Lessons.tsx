"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { LESSONS, type Slug } from "@/lib/lessons";

const KEY = "lectii";
const read = (): string[] => { try { const x = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(x) ? x : []; } catch { return []; } };

// lista lecțiilor, cu cele citite bifate (doar pe acest telefon)
export function LessonList() {
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => setDone(read()), []);
  const n = LESSONS.filter((l) => done.includes(l.slug)).length;
  return (
    <>
      {n > 0 && <>
        <div className="meter" style={{ marginTop: 12 }}><i style={{ width: `${(n / LESSONS.length) * 100}%` }} /></div>
        <small className="hint">{n === LESSONS.length ? "Le-ai citit pe toate. Bravo! 👏" : `Ai citit ${n} din ${LESSONS.length}.`}</small>
      </>}
      <div className="lessons">
        {LESSONS.map((l, i) => (
          <Link key={l.slug} href={`/invata/${l.slug}`} className={done.includes(l.slug) ? "done" : ""}>
            <i>{done.includes(l.slug) ? "✓" : i + 1}</i><span><b>{l.title}</b><small>{l.lead}</small></span>
          </Link>
        ))}
      </div>
    </>
  );
}
export function MarkRead({ slug }: { slug: Slug }) {
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify([...new Set([...read(), slug])])); } catch {} }, [slug]);
  return null;
}

// 1: joacă 10 meciuri de 70%
export function Ten() {
  const [runs, setRuns] = useState<boolean[][]>([]);
  const last = runs[0];
  return (
    <div className="card form">
      <b>Încearcă: 10 meciuri de 70%</b>
      <div className="dots big" aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} className={last ? last[i] ? "yes" : "no" : ""} />)}</div>
      <span role="status">{last ? <>Au ieșit <b>{last.filter(Boolean).length} din 10</b>.</> : "Apasă și vezi câte ies."}</span>
      <button className="main" onClick={() => setRuns([Array.from({ length: 10 }, () => Math.random() < 0.7), ...runs].slice(0, 12))}>{last ? "Încă o dată" : "Joacă"}</button>
      {runs.length > 1 && <small className="hint" style={{ margin: 0 }}>Până acum: {[...runs].reverse().map((r) => r.filter(Boolean).length).join(", ")}</small>}
    </div>
  );
}
// 2: cota corectă pentru un procent
export function Fair() {
  const [p, setP] = useState(70), [o, setO] = useState("1.30");
  const odds = Number(o.replace(",", ".")), ok = odds > 1 && odds <= 1000, fair = 100 / p, back = p * odds;
  return (
    <div className="card form">
      <label>Șansa: {p}%<input type="range" min={5} max={95} step={5} value={p} onChange={(e) => setP(Number(e.target.value))} /></label>
      <label>Cota pe care o vezi<input inputMode="decimal" value={o} onChange={(e) => setO(e.target.value)} /></label>
      <div className="line2"><span>Cota corectă</span><b className="pct">{fair.toFixed(2)}</b></div>
      <span role="status">{!ok ? "Pune o cotă mai mare de 1." : <>La 100 de pariuri de 1 leu primești înapoi, în medie, <b>{back.toFixed(0)} lei</b>. {Math.round(back) === 100 ? "Nici câștig, nici pierdere."
        : back < 100 ? <>Pierzi cam <b>{(100 - back).toFixed(0)} lei</b>, deși ies {p} din 100.</> : <>Dacă procentul e corect, cota e de partea ta.</>}</>}</span>
    </div>
  );
}
// 6: biletul care crește
export function Long() {
  const [n, setN] = useState(5), [p, setP] = useState(70);
  const all = 100 * (p / 100) ** n;
  return (
    <div className="card form">
      <label>Meciuri pe bilet: {n}<input type="range" min={1} max={15} value={n} onChange={(e) => setN(Number(e.target.value))} /></label>
      <label>Șansa fiecăruia: {p}%<input type="range" min={50} max={90} step={5} value={p} onChange={(e) => setP(Number(e.target.value))} /></label>
      <div className="score" style={{ border: 0, padding: 0 }} role="status"><b>{all < 1 ? all.toFixed(1) : all.toFixed(0)}%</b><span>șansa să iasă tot<small>cam un bilet din {Math.max(1, 100 / all).toFixed(100 / all < 10 ? 1 : 0)}</small></span></div>
      <div className="meter"><i style={{ width: `${all}%` }} /></div>
    </div>
  );
}
