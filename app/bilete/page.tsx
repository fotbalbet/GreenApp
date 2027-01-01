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
import { jointPct } from "@/lib/builder";
import { pct, useDrafts } from "@/lib/drafts";
import { badMix, byMatch, ticketPct, useMeans } from "@/lib/ticket";
import { fairOdds, odd } from "@/lib/maker";
import { isLive, minute } from "@/lib/live";
import { itemResult, isVoid, needsOdds, result } from "@/lib/result";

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

// șansa unui bilet salvat; la pronosticurile de pe același meci contează și legătura dintre ele
function Chance({ t }: { t: any }) {
  const l = t.ticket_items;
  if (l.some((i: any) => i.probability == null)) return null;
  const v = ticketPct(l, (id) => l.find((i: any) => i.fixture_id === id).fixtures.pred);
  return v === null ? null : <small className="hint">Șansa estimată să iasă tot: {pct(v)}</small>;
}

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
    if (chance === 0) return setMsg("Ai la același meci pronosticuri care nu pot ieși împreună. Scoate unul.");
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

  const means = useMeans(draft), games = byMatch(draft).map((g) => ({ ...g, p: jointPct(g.legs, means(g.id)) })).sort((a, b) => (b.p ?? 0) - (a.p ?? 0));
  const chance = ticketPct(draft, means), fair = chance ? fairOdds(chance) : 0, all = odd(odds);
  // cotele de la fiecare meci, înmulțite, după ce sunt scrise toate
  const product = games.length > 1 && games.every((g) => odd(g.legs[0].odds ?? "")) ? games.reduce((s, g) => s * odd(g.legs[0].odds!)!, 1).toFixed(2) : "";
  const without = (f: (y: Pick) => boolean) => { const v = ticketPct(draft.filter(f), means); return v === null ? "…" : pct(v); };
  const drop = (x: Pick) => set(draft.filter((y) => y !== x).map((y) => y.fixture_id === x.fixture_id ? { ...y, odds: undefined } : y), auto);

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
        {games.map(({ id, legs, p }) => {
          const x = legs[0], more = legs.length > 1, bad = badMix(legs, means(id));
          return (
            <div className="legs" key={id}>
              {more && <span><Link href={`/meci/${id}`}><b>{x.name}</b></Link><br /><small>{when(x.kickoff)}</small></span>}
              {legs.map((l) => (
                <div className="leg" key={l.pick}>
                  {more ? <span>{label(l.pick)} <b className="pct">{l.probability}%</b></span>
                    : <span>{x.name}<br /><small>{when(x.kickoff)} · {label(x.pick)}</small> <b className="pct">{x.probability}%</b></span>}
                  <button aria-label={`Scoate ${label(l.pick)}`} onClick={() => drop(l)}>✕</button>
                </div>
              ))}
              {more && <span className="both">{legs.length === 2 ? "Ies amândouă" : `Ies toate ${legs.length}`}: <b className="pct">{p === null ? "…" : `${p}%`}</b>{bad && <small style={{ display: "block", color: "var(--red)" }}>{bad}</small>}</span>}
              {games.length > 1 && <small className="hint" style={{ margin: 0 }}>Fără {more ? "meciul ăsta" : "el"}, ies toate: {without((y) => y.fixture_id !== id)}</small>}
              {admin && !!p && <div className="form" style={{ margin: 0 }}>
                <input inputMode="decimal" aria-label={`Cota la ${x.name}`} placeholder={`Cota${more ? " împreună" : ""} (merită de la ${fairOdds(p).toFixed(2)})`} value={x.odds ?? ""}
                  onChange={(e) => set(draft.map((y) => y.fixture_id === id ? { ...y, odds: e.target.value } : y), auto)} />
                {odd(x.odds ?? "") && <Fair have={odd(x.odds!)!} fair={fairOdds(p)} />}
              </div>}
            </div>
          );
        })}
        {!draft.length && <div className="row">Deschide un meci și apasă + sau generează automat.</div>}
      </div>
      {draft.length > 0 && <p>Șansa estimată să iasă tot biletul: <b>{chance === null ? "…" : `${chance.toFixed(1)}%`}</b> <Ask to="bilete-lungi" />
        {admin && fair > 0 && <><br />Tot biletul merită de la cota <b>{fair.toFixed(2)}</b></>}</p>}
      {draft.length > 0 && (logged
        ? <div className="form">
            {admin && product && product !== odds && <button onClick={() => setOdds(product)}>Cotele tale înmulțite: {product}. Pune-o la bilet</button>}
            <input inputMode="decimal" placeholder="Cota de la agenție" value={odds} onChange={(e) => setOdds(e.target.value)} />
            {admin && all && fair > 0 && <Fair have={all} fair={fair} />}
            <input inputMode="decimal" placeholder="Miza (lei)" value={stake} onChange={(e) => { setStake(e.target.value); setWarn(null); }} />
            {warn ? <div className="card form" role="alert">
              <span>{warn.text}</span>
              {warn.suggest && <button className="main" onClick={() => { setStake(String(warn.suggest!.toFixed(2))); setWarn(null); }}>Pune {lei(warn.suggest)}</button>}
              {!warn.block && <button onClick={() => save(true)}>Continuă cu {lei(Number(stake.replace(",", ".")))}</button>}
              <button onClick={() => { setStake(""); setOdds(""); setWarn(null); }}>Renunță la miză</button>
            </div> : <button onClick={() => save()}>Salvează biletul</button>}
          </div>
        : <Link href="/login"><b>Intră în cont ca să îl salvezi</b></Link>)}
      {draft.length > 0 && <button onClick={() => copy(games.map(({ legs }) => `${legs[0].name}: ${legs.map((x) => label(x.pick)).join(" + ")}`))}>📋 Copiază biletul</button>}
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
          <div className="row">{result(t) === "open" && t.ticket_items.length > 1 && <Chance t={t} />}<button onClick={() => copy(byMatch<any>(t.ticket_items).map(({ legs }) =>
            `${legs[0].fixtures.home_name} – ${legs[0].fixtures.away_name}: ${legs.map((i) => label(i.pick)).join(" + ")}`))}>📋 Copiază biletul</button></div>
          {needsOdds(t) && <div className="row"><Link href="/banca">
            <b>Un meci a fost anulat, restul au ieșit. Pune cota recalculată în Banca mea →</b></Link></div>}
          {byMatch<any>(t.ticket_items).map(({ id, legs }) => {
            const f = legs[0].fixtures;
            return (
              <div className="legs" key={id}>
                <span><small>{f.leagues?.country}: {f.leagues?.name} · {when(f.kickoff)}</small><br />
                  {f.home_name} – {f.away_name}
                  {isLive(f) && <b style={{ color: "var(--red)" }}> {minute(f)} · {f.live_home}-{f.live_away}</b>}</span>
                {legs.map((i) => (
                  <div className="leg" key={i.id}><span><small>{label(i.pick)}</small>{i.probability != null && <> <b className="pct">{i.probability}%</b></>}</span><span style={{ flex: "none" }}>{mark(i)}</span></div>
                ))}
              </div>
            );
          })}
        </div>
      ))}
    </>
  );
}
