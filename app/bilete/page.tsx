"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { sb } from "@/lib/client";
import PauseGate from "@/components/Pause";
import BetTabs from "@/components/BetTabs";
import Ask from "@/components/Ask";
import { checkStake, lei, loadBank } from "@/lib/bank";
import { Pick, readDraft, saveDraft } from "@/components/AddPick";
import { pickLabel as label } from "@/lib/calcul";
import { pct, together, useDrafts } from "@/lib/drafts";
import { fairOdds, odd } from "@/lib/maker";
import { isLive, minute } from "@/lib/live";
import { itemResult, isVoid, needsOdds, result } from "@/lib/result";

const chance = (d: Pick[]) => (d.reduce((s, x) => s * (x.probability / 100), 1) * 100).toFixed(1);
const when = (d: string) => new Date(d).toLocaleString("ro-RO", { timeZone: "Europe/Bucharest", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const mark = (i: any) => {
  if (isVoid(i.fixtures)) return "anulat";
  const r = itemResult(i);
  return r === null ? "⏳" : r ? "✅" : "❌";
};

// doar pentru admin: e bună cota de la agenție față de procentul nostru?
const Fair = ({ have, fair }: { have: number; fair: number }) => (
  <small style={{ display: "block", color: have >= fair ? "var(--top)" : "var(--red)" }}>{have >= fair ? "✓ Cotă bună" : "Cotă mică"}, merită de la {fair.toFixed(2)}</small>
);

async function copy(lines: string[]) {
  try { await navigator.clipboard.writeText(["Bilet GreenApp", ...lines].join("\n")); alert("Bilet copiat."); }
  catch { alert("Nu am putut copia."); }
}

export default function Page() {
  return <PauseGate message><BetTabs /><Tickets /></PauseGate>;
}

function Tickets() {
  const { admin } = useDrafts();
  const [draft, setDraft] = useState<Pick[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [logged, setLogged] = useState(false);
  const [auto, setAuto] = useState(false);
  const [hours, setHours] = useState(0); // 0 = doar azi
  const [msg, setMsg] = useState("");
  const [tab, setTab] = useState("open");
  const [date, setDate] = useState("");
  const [odds, setOdds] = useState("");
  const [stake, setStake] = useState("");
  const [warn, setWarn] = useState<ReturnType<typeof checkStake>>(null);

  const set = (d: Pick[], isAuto = false) => { setDraft(d); setAuto(isAuto); saveDraft(d); };

  async function load() {
    const { data } = await sb.auth.getSession();
    setLogged(!!data.session);
    if (!data.session) return;
    const r = await sb.from("tickets").select("*, ticket_items(*, fixtures(*, leagues(name, country)))")
      .order("created_at", { ascending: false }).limit(500);
    setTickets(r.data ?? []);
  }
  useEffect(() => {
    setDraft(readDraft()); load();
    const timer = setInterval(() => document.visibilityState === "visible" && load(), 60000);
    return () => clearInterval(timer);
  }, []);

  async function generate(n: number) {
    setMsg("Se generează...");
    try {
      const list: Pick[] = await (await fetch(`/api/auto?h=${hours}`)).json();
      // cele mai mari procente, amestecate, apoi n dintre ele
      const pool = list.filter((x) => Date.parse(x.kickoff) > Date.now()).slice(0, Math.max(15, n + 5));
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const free = pool.slice(0, n);
      set(free, true);
      const more = hours < 168 ? " Alege o perioadă mai lungă." : "";
      setMsg(free.length >= n ? "" : free.length ? `Am găsit doar ${free.length} ${free.length === 1 ? "meci" : "meciuri"} în perioada aleasă.${more}` : `Nu sunt meciuri în perioada aleasă.${more}`);
    } catch { setMsg("Nu am putut genera biletul. Încearcă din nou."); }
  }

  async function save(sure = false) {
    if (draft.some((x) => Date.parse(x.kickoff) <= Date.now()))
      return setMsg("Scoate meciurile care au început deja.");
    const o = Number(odds.replace(",", ".")), m = Number(stake.replace(",", "."));
    if ((odds || stake) && !(o > 1 && m > 0)) return setMsg("Completează corect și cota, și miza.");
    setWarn(null); setMsg("");
    if (m > 0) try {
      const w = checkStake((await loadBank()).bank, m);
      if (w && (w.block || !sure)) return setWarn(w);
    } catch { return setMsg("Nu am putut verifica regulile tale. Încearcă din nou."); }
    const t = await sb.from("tickets").insert({ auto, odds: o || null, stake: m || null }).select().single();
    if (t.error) return setMsg(t.error.message);
    const r = await sb.from("ticket_items").insert(draft.map((x) => ({
      ticket_id: t.data.id, fixture_id: x.fixture_id, pick: x.pick, probability: x.probability,
    })));
    if (r.error) { await sb.from("tickets").delete().eq("id", t.data.id); return setMsg(r.error.message); }
    set([]); setOdds(""); setStake(""); setMsg("Bilet salvat."); load();
  }

  const fair = draft.length ? fairOdds(together(draft)) : 0, all = odd(odds);
  // cotele de la fiecare meci, înmulțite, după ce sunt scrise toate
  const product = draft.length > 1 && draft.every((x) => odd(x.odds ?? "")) ? draft.reduce((s, x) => s * odd(x.odds!)!, 1).toFixed(2) : "";

  const dayOf = (t: any) => new Date(t.created_at).toLocaleDateString("ro-RO", { timeZone: "Europe/Bucharest" });
  const inTab = tickets.filter((t) => result(t) === tab);
  const dates = [...new Set(inTab.map(dayOf))];
  const shown = tab === "open" || !date ? inTab : inTab.filter((t) => dayOf(t) === date);

  return (
    <>
      <h2>Generează automat</h2>
      <div className="tabs" style={{ background: "var(--card)", marginBottom: 8 }}>
        {([[0, "Azi"], [48, "48h"], [72, "72h"], [168, "7 zile"]] as const).map(([h, n]) => <button key={h} aria-pressed={hours === h} onClick={() => setHours(h)}>{n}</button>)}
      </div>
      <div className="days">
        {[3, 5, 8, 10, 12, 15].map((n) => <button key={n} onClick={() => generate(n)}>{n} meciuri</button>)}
      </div>

      <h2>Biletul în lucru</h2>
      <div className="box">
        {[...draft].sort((a, b) => b.probability - a.probability).map((x) => (
          <div className="row" key={x.fixture_id} style={{ flexWrap: "wrap" }}>
            <span className="teams" style={{ flex: 1, minWidth: 0 }}>{x.name}<br /><small>{when(x.kickoff)} · {label(x.pick)}</small> <b className="pct">{x.probability}%</b>
              {draft.length > 1 && <><br /><small className="hint">Fără el, ies toate: {pct(together(draft.filter((y) => y !== x)))}</small></>}</span>
            <button onClick={() => set(draft.filter((y) => y !== x), auto)}>✕</button>
            {admin && <div className="form" style={{ flex: "1 0 100%", margin: 0 }}>
              <input inputMode="decimal" aria-label={`Cota la ${x.name}`} placeholder={`Cota (merită de la ${fairOdds(x.probability).toFixed(2)})`} value={x.odds ?? ""}
                onChange={(e) => set(draft.map((y) => y === x ? { ...y, odds: e.target.value } : y), auto)} />
              {odd(x.odds ?? "") && <Fair have={odd(x.odds!)!} fair={fairOdds(x.probability)} />}
            </div>}
          </div>
        ))}
        {!draft.length && <div className="row">Deschide un meci și apasă + sau generează automat.</div>}
      </div>
      {draft.length > 0 && <p>Șansa estimată să iasă tot biletul: <b>{chance(draft)}%</b> <Ask to="bilete-lungi" />
        {admin && <><br />Tot biletul merită de la cota <b>{fair.toFixed(2)}</b></>}</p>}
      {draft.length > 0 && (logged
        ? <div className="form">
            {admin && product && product !== odds && <button onClick={() => setOdds(product)}>Cotele tale înmulțite: {product}. Pune-o la bilet</button>}
            <input inputMode="decimal" placeholder="Cota de la agenție" value={odds} onChange={(e) => setOdds(e.target.value)} />
            {admin && all && <Fair have={all} fair={fair} />}
            <input inputMode="decimal" placeholder="Miza (lei)" value={stake} onChange={(e) => { setStake(e.target.value); setWarn(null); }} />
            {warn ? <div className="card form" role="alert">
              <span>{warn.text}</span>
              {warn.suggest && <button className="main" onClick={() => { setStake(String(warn.suggest!.toFixed(2))); setWarn(null); }}>Pune {lei(warn.suggest)}</button>}
              {!warn.block && <button onClick={() => save(true)}>Continuă cu {lei(Number(stake.replace(",", ".")))}</button>}
              <button onClick={() => { setStake(""); setOdds(""); setWarn(null); }}>Renunță la miză</button>
            </div> : <button onClick={() => save()}>Salvează biletul</button>}
          </div>
        : <Link href="/login"><b>Intră în cont ca să îl salvezi</b></Link>)}
      {draft.length > 0 && <button onClick={() => copy(draft.map((x) => `${x.name}: ${label(x.pick)}`))}>📋 Copiază biletul</button>}
      <p>{msg}</p>

      <h2>Biletele mele {logged && <Link href="/login">(cont)</Link>}</h2>
      {!logged && <p><Link href="/login">Intră în cont</Link> ca să vezi biletele salvate.</p>}
      {logged && <>
        <div className="days">
          {[["open", "În curs"], ["won", "Câștigate"], ["lost", "Pierdute"], ["void", "Anulate"]].map(([k, n]) => (
            <button key={k} onClick={() => { setTab(k); setDate(""); }}
              style={tab === k ? { background: "var(--top)", color: "var(--on)" } : undefined}>
              {n} ({tickets.filter((t) => result(t) === k).length})</button>
          ))}
        </div>
        {tab !== "open" && dates.length > 0 && <div className="form" style={{ margin: "8px 0" }}>
          <select value={date} onChange={(e) => setDate(e.target.value)} style={{ font: "inherit", padding: 10, borderRadius: 8 }}>
            <option value="">Toate datele</option>
            {dates.map((d) => <option key={d}>{d}</option>)}
          </select>
        </div>}
        {!shown.length && <p>Niciun bilet aici.</p>}
      </>}
      {shown.map((t) => (
        <div className="box" key={t.id} style={{ marginBottom: 10 }}>
          <div className="row">
            <b>{new Date(t.created_at).toLocaleDateString("ro-RO")}{t.auto ? " · automat" : ""}{t.odds ? ` · cota ${t.odds} · ${t.stake} lei` : ""}</b>
            <button onClick={async () => { await sb.from("tickets").delete().eq("id", t.id); load(); }}>Șterge</button>
          </div>
          <div className="row">{result(t) === "open" && t.ticket_items.length > 1 && t.ticket_items.every((i: any) => i.probability != null) && <small className="hint">Șansa să iasă tot, la salvare: {pct(together(t.ticket_items))}</small>}<button onClick={() => copy(t.ticket_items.map((i: any) =>
            `${i.fixtures.home_name} – ${i.fixtures.away_name}: ${label(i.pick)}`))}>📋 Copiază biletul</button></div>
          {needsOdds(t) && <div className="row"><Link href="/banca">
            <b>Un meci a fost anulat, restul au ieșit. Pune cota recalculată în Banca mea →</b></Link></div>}
          {t.ticket_items.map((i: any) => (
            <div className="row" key={i.id}>
              <span className="teams">
                <small>{i.fixtures.leagues?.country}: {i.fixtures.leagues?.name} · {new Date(i.fixtures.kickoff).toLocaleString("ro-RO",
                  { timeZone: "Europe/Bucharest", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</small><br />
                {i.fixtures.home_name} – {i.fixtures.away_name}<br /><small>{label(i.pick)}</small>{i.probability != null && <> <b className="pct">{i.probability}%</b></>}
                {isLive(i.fixtures) && <><br /><b style={{ color: "var(--red)" }}>
                  {minute(i.fixtures)} · {i.fixtures.live_home}-{i.fixtures.live_away}</b></>}</span>
              <span>{mark(i)}</span>
            </div>
          ))}
        </div>
      ))}
    </>
  );
}
