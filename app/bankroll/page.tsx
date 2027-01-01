"use client";
import { useEffect, useState } from "react";
import { readDraft, type Pick } from "@/components/AddPick";
import { jointPct } from "@/lib/builder";
import { byMatch, useMeans } from "@/lib/ticket";
import PauseGate from "@/components/Pause";
import BetTabs from "@/components/BetTabs";
import { sb } from "@/lib/client";

const num = (s: string) => Number(s.replace(",", "."));

export default function Page() {
  return <PauseGate message><BetTabs /><Bankroll /></PauseGate>;
}

function Bankroll() {
  const [bank, setBank] = useState("");
  const [odds, setOdds] = useState("");
  const [probs, setProbs] = useState<string[]>(["", "", ""]);
  const [rule, setRule] = useState(2);
  const [draft, setDraft] = useState<Pick[]>([]);

  useEffect(() => {
    try { setBank(localStorage.getItem("bank") || ""); } catch {}
    const d = readDraft();
    if (d.length) setDraft(d);
    sb.from("bank_rules").select("stake_pct").maybeSingle().then(({ data }) => data && setRule(Number(data.stake_pct)));
  }, []);

  // pronosticurile de pe același meci intră cu șansa lor împreună
  const means = useMeans(draft), games = byMatch(draft).map((g) => jointPct(g.legs, means(g.id)));
  const ready0 = games.every((p) => p !== null) ? games.join() : "";
  useEffect(() => { if (ready0) setProbs(ready0.split(",")); }, [ready0]);

  const b = num(bank), o = num(odds), ps = probs.map(num);
  const ready = b > 0 && o > 1 && ps.every((p) => p > 0 && p < 100);
  const chance = ps.reduce((s, p) => s * (p / 100), 1);
  const edge = chance * o - 1;
  // un sfert din formula Kelly, cu plafon: 2% până la 3 evenimente, 1% peste
  const cap = Math.min(probs.length <= 3 ? 0.02 : 0.01, rule / 100); // niciodată peste regula din Banca mea
  const share = ready && edge > 0 ? Math.min(edge / (o - 1) / 4, cap) : 0;

  return (
    <div className="form">
      <h2>Cât să pun?</h2>
      <input inputMode="decimal" placeholder="Bankroll (lei)" value={bank}
        onChange={(e) => { setBank(e.target.value); try { localStorage.setItem("bank", e.target.value); } catch {} }} />
      <input inputMode="decimal" placeholder="Cota totală (ex: 3.00)" value={odds} onChange={(e) => setOdds(e.target.value)} />
      <h2>Procentul fiecărui eveniment</h2>
      {probs.map((p, i) => (
        <input key={i} inputMode="decimal" placeholder={`Evenimentul ${i + 1} (%)`} value={p}
          onChange={(e) => setProbs(probs.map((x, j) => (j === i ? e.target.value : x)))} />
      ))}
      <div className="days">
        <button onClick={() => setProbs([...probs, ""])}>+ eveniment</button>
        <button onClick={() => probs.length > 1 && setProbs(probs.slice(0, -1))}>− eveniment</button>
      </div>

      {ready && (
        <div className="box">
          <div className="row"><span>Șansa biletului</span><b>{(chance * 100).toFixed(1)}%</b></div>
          <div className="row"><span>Cota corectă</span><b>{(1 / chance).toFixed(2)}</b></div>
          <div className="row"><span>Miză recomandată</span>
            <b>{(share * 100).toFixed(2)}% = {(b * share).toFixed(2)} lei</b></div>
          {edge <= 0 && <div className="row">Cota e prea mică pentru șansa estimată. Recomandarea este să nu joci acest bilet.</div>}
        </div>
      )}
      <p><small>Calculul presupune că procentele sunt corecte și nu garantează câștig. Pune doar bani pe care îți permiți să îi pierzi și nu mări miza ca să recuperezi.</small></p>
    </div>
  );
}
