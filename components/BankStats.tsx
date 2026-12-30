"use client";
import { lei, month, period, type Move, type Period } from "@/lib/bank";
import { itemResult } from "@/lib/result";

const kind = (p: string) => p.includes("corners") ? "Cornere" : p.includes("cards") ? "Cartonașe" : /shots|sot/.test(p) ? "Șuturi" : p.includes("fouls") ? "Faulturi"
  : ["home", "draw", "away", "dc1x", "dcx2", "dc12", "dc1xo", "dcx2o"].includes(p) ? "1X2" : "Goluri";
const KINDS = ["Goluri", "1X2", "Cornere", "Cartonașe", "Șuturi", "Faulturi"];
export const periodName = (k: string, short = false) => k.length !== 7 ? k || "tot" : new Date(k + "-15T12:00:00Z").toLocaleDateString("ro-RO",
  { timeZone: "UTC", month: short ? "short" : "long", ...(short ? {} : { year: "numeric" }) });
const sign = (x: number) => (x > 0 ? "+" : "") + lei(x);
const Row = ({ a, b }: { a: string; b: React.ReactNode }) => <div className="row"><span>{a}</span><b style={{ textAlign: "right" }}>{b}</b></div>;

// Statistici pe o lună, pe un an sau pe tot
export default function BankStats({ start, tickets, moves, pick, setPick }:
  { start: number; tickets: any[]; moves: Move[]; pick: string; setPick: (k: string) => void }) {
  const now = month(Date.now());
  const months = [...new Set([now, ...tickets.map((t) => month(t.created_at)), ...moves.map((m) => month(m.created_at))])].sort().reverse();
  const years = [...new Set(months.map((m) => m.slice(0, 4)))];
  const of = (k: string) => period(start, tickets, moves, k);
  const p = of(pick), live = pick === "" || now.startsWith(pick);
  // ce comparăm: lunile anului ales, sau anii
  const group = (pick === "" ? [...years].reverse() : months.filter((m) => m.startsWith(pick.slice(0, 4))).reverse()).map(of).filter((x) => x.done);
  const max = Math.max(1, ...group.map((x) => Math.abs(x.gain)));
  const best = group.length > 1 ? group.reduce((a, b) => b.gain > a.gain ? b : a) : null;
  const sub = (l: any[]) => period(0, l, [], "");
  const line = (name: string, l: any[]) => { const x = sub(l); return <Row key={name} a={`${name} (${x.done} ${x.done === 1 ? "bilet" : "bilete"})`} b={x.done ? `${x.roi.toFixed(1)}% · ${lei(x.gain)}` : "–"} />; };
  const type = (t: any) => { const s = [...new Set(t.ticket_items.map((i: any) => kind(i.pick)))]; return !s.length ? "Din afara site-ului" : s.length > 1 ? "Combinat" : s[0]; };
  const mode = pick === "" ? "all" : pick.length === 4 ? "year" : "month";

  return (
    <>
      <h2>Statistici</h2>
      <div className="tabs" style={{ background: "var(--card)" }} role="group" aria-label="Perioada">
        {([["month", "Pe lună", pick.length === 7 ? pick : months.find((m) => m.startsWith(pick || now.slice(0, 4))) ?? now], ["year", "Pe an", (pick || now).slice(0, 4)], ["all", "Tot", ""]] as const).map(([k, n, to]) =>
          <button key={k} aria-pressed={mode === k} onClick={() => setPick(to)}>{n}</button>)}
      </div>
      {mode !== "all" && <div className="days">
        {(mode === "year" ? years : months).map((k) => <button key={k} className={k === pick ? "main" : ""} aria-pressed={k === pick} onClick={() => setPick(k)}>
          {mode === "year" || k.startsWith(now.slice(0, 4)) ? periodName(k, true) : `${periodName(k, true)} ${k.slice(0, 4)}`}</button>)}
      </div>}

      <div className="box">
        <div className="score">
          <b style={{ fontSize: 30, color: p.gain < 0 ? "var(--red)" : undefined }}>{sign(p.gain)}</b>
          <span>{pick ? periodName(pick) : "De la început"}<small>{p.done ? `ROI ${p.roi.toFixed(1)}% din ${lei(p.staked)} jucați` : "niciun bilet terminat"}</small></span>
        </div>
        <Row a="Ai pornit cu" b={lei(p.opening)} />
        {p.added > 0 && <Row a="Ai adăugat" b={sign(p.added)} />}
        {p.out > 0 && <Row a="Ai retras" b={"-" + lei(p.out)} />}
        {p.fixed !== 0 && <Row a="Corectări" b={sign(p.fixed)} />}
        <Row a={live ? "Acum ai" : "Ai terminat cu"} b={lei(p.closing)} />
      </div>

      <h2>Cât de bine citești cifrele</h2>
      <div className="box">
        <Row a="Bilete câștigate" b={p.done ? `${p.won} din ${p.done}` : "–"} />
        {p.done > 0 && <>
          <Row a="După cote, de așteptat" b={`cam ${p.fair.toFixed(1)}`} />
          <Row a="Cota medie" b={p.odds.toFixed(2)} />
        </>}
        <Row a="Selecții ieșite" b={p.items ? <>{p.hit.toFixed(0)}%<br /><small>estimat {p.said.toFixed(0)}%, din {p.items}</small></> : "–"} />
      </div>
      <small className="hint" style={{ margin: 0 }}>{p.done > 0 && p.done < 30 && `Doar ${p.done} ${p.done === 1 ? "bilet terminat" : "bilete terminate"}: la așa puține, norocul contează mult. `}
        Dacă ies mai multe bilete decât era de așteptat după cote, le citești bine. Un bilet intră la luna în care l-ai pus.</small>

      {group.length > 0 && <>
        <h2>{pick === "" ? "An de an" : `Lună de lună, ${pick.slice(0, 4)}`}</h2>
        <div className="box">{group.map((x) => <Compare key={x.key} x={x} max={max} best={x === best} on={x.key === pick} go={() => setPick(x.key)} />)}</div>
      </>}

      {p.done + p.items > 0 && <details className="fold" style={{ margin: 0 }}>
        <summary><b>Pe cote și tipuri de pariu</b></summary>
        <h3>După cotă</h3>
        {([["Sub 2", 0, 2], ["2–5", 2, 5], ["5–10", 5, 10], ["10+", 10, Infinity]] as const).map(([n, a, b]) => line(n, p.list.filter((t) => t.odds >= a && t.odds < b)))}
        <h3>După tipul biletului</h3>
        {[...KINDS, "Combinat", "Din afara site-ului"].map((k) => line(k, p.list.filter((t) => type(t) === k)))}
        <h3>Selecții ieșite</h3>
        {KINDS.map((k) => {
          const l = p.list.flatMap((t) => t.ticket_items).filter((i: any) => kind(i.pick) === k && itemResult(i) !== null);
          return <Row key={k} a={`${k} (${l.length})`} b={l.length ? `${(l.filter(itemResult).length / l.length * 100).toFixed(0)}% · estimat ${(l.reduce((s: number, i: any) => s + Number(i.probability), 0) / l.length).toFixed(0)}%` : "–"} />;
        })}
      </details>}
    </>
  );
}

function Compare({ x, max, best, on, go }: { x: Period; max: number; best: boolean; on: boolean; go: () => void }) {
  return (
    <button className={"plain cmp" + (on ? " on" : "")} onClick={go}>
      <span><b>{x.key.length === 7 ? periodName(x.key, true) : x.key}{best && x.gain > 0 && " 🏆"}</b><b style={{ color: x.gain < 0 ? "var(--red)" : "var(--top)" }}>{sign(x.gain)}</b></span>
      <i><em style={{ width: `${Math.max(1, (Math.abs(x.gain) / max) * 100)}%`, background: x.gain < 0 ? "var(--red)" : undefined }} /></i>
      <small>ROI {x.roi.toFixed(1)}% · {x.won} din {x.done} bilete{x.items > 0 && ` · selecții ${x.hit.toFixed(0)}% (estimat ${x.said.toFixed(0)}%)`}</small>
    </button>
  );
}
