"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Avatar from "@/components/Avatar";
import GameTable, { Groups } from "@/components/GameTable";
import { sb } from "@/lib/client";
import { dayKey, hour, TZ } from "@/lib/db";
import { addDays, finalScore, likelyScores, monday, PER_DAY, playable, points } from "@/lib/game";
import { isLive, minute } from "@/lib/live";
import { useUser } from "@/lib/useUser";

type Score = [number | null, number | null];
type Match = { id: number; f: any; app: [number, number] | null };
const TABS = [["", "Meciuri"], ["clasament", "Clasament"], ["grupuri", "Grupuri"]] as const;
const pts = (n: number) => `+${n} ${n === 1 ? "punct" : "puncte"}`;

export default function Game() {
  const user = useUser(), q = useSearchParams(), router = useRouter(), path = usePathname();
  const tab = TABS.find(([k]) => k === q.get("t"))?.[0] ?? "";
  const code = q.get("cod");
  // linkul de invitație: ținem codul până intră în cont
  useEffect(() => {
    if (!code) return;
    try { localStorage.setItem("cod", code.slice(0, 12)); } catch {}
    router.replace(path + "?t=grupuri");
  }, [code, path, router]);

  return (
    <>
      <h1 className="title">Pronosticuri</h1>
      <p style={{ margin: "2px 0 12px" }}>Ghicește scorul la {PER_DAY} meciuri pe zi și bate GreenApp. Fără bani, fără premii.</p>
      <div className="tabs" style={{ background: "var(--card)" }}>
        {TABS.map(([k, n]) => <button key={k} aria-pressed={tab === k} onClick={() => router.replace(k ? `${path}?t=${k}` : path, { scroll: false })}>{n}</button>)}
      </div>
      {user === undefined ? <p>Se încarcă...</p>
        : tab === "clasament" ? <GameTable me={user?.id} />
        : tab === "grupuri" ? <Groups me={user?.id} />
        : <Matches me={user?.id} />}
    </>
  );
}

function Matches({ me }: { me?: string }) {
  const today = dayKey(Date.now());
  const [days, setDays] = useState<string[]>([]);
  const [day, setDay] = useState(today);
  const [list, setList] = useState<Match[] | null>(null);
  const [mine, setMine] = useState<Record<number, Score>>({});
  const [err, setErr] = useState("");
  const [nick, setNick] = useState(true);
  const [admin, setAdmin] = useState(false);
  const shown = useRef(day);

  const load = useCallback(async () => {
    const d = day, first = shown.current !== d;
    shown.current = d;
    if (first) { setList(null); setMine({}); }
    const from = addDays(monday(dayKey(Date.now())), -7);
    const [g, app] = await Promise.all([
      sb.from("game_matches").select("fixture_id, day").gte("day", from).order("day").limit(200),
      sb.rpc("game_app", { p_day: d })]);
    if (g.error || app.error) return setErr("Nu am putut încărca meciurile. Trage în jos sau încearcă din nou.");
    const ids = g.data.filter((x) => x.day === d).map((x) => x.fixture_id as number);
    const [fx, p] = await Promise.all([
      ids.length ? sb.from("fixtures").select("id, kickoff, status, elapsed, home_name, away_name, home_goals, away_goals, live_home, live_away, pred, leagues(name, country)").in("id", ids).order("kickoff").order("id") : { data: [], error: null },
      me && ids.length ? sb.from("game_picks").select("fixture_id, home, away").eq("user_id", me).in("fixture_id", ids) : { data: [], error: null }]);
    if (shown.current !== d) return; // între timp a ales altă zi
    if (fx.error || p.error) return setErr("Nu am putut încărca meciurile. Încearcă din nou.");
    setErr("");
    setDays([...new Set(g.data.map((x) => x.day as string))]);
    setList((fx.data as any[]).map((f) => {
      const a = (app.data as any[]).find((x) => x.fixture_id === f.id);
      return { id: f.id, f, app: a ? [a.home, a.away] : null };
    }));
    // ce scrie acum pe ecran rămâne; de pe server vin doar meciurile neatinse
    setMine((old) => ({ ...Object.fromEntries((p.data as any[]).map((x) => [x.fixture_id, [x.home, x.away]])), ...(first ? {} : old) }));
  }, [day, me]);
  useEffect(() => {
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 60000);
    const back = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", back);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", back); };
  }, [load]);
  useEffect(() => {
    setNick(true); setAdmin(false);
    if (!me) return;
    sb.from("profiles").select("nickname").eq("id", me).maybeSingle().then(({ data, error }) => { if (!error) setNick(!!data?.nickname); });
    sb.from("admins").select("user_id").eq("user_id", me).maybeSingle().then(({ data }) => setAdmin(!!data));
  }, [me]);

  const chips = [...new Set([...days, today])].sort();
  const name = (d: string) => d === today ? "Azi" : d === addDays(today, 1) ? "Mâine" : d === addDays(today, -1) ? "Ieri"
    : new Date(d + "T12:00:00Z").toLocaleDateString("ro-RO", { timeZone: TZ, weekday: "short", day: "numeric" });
  const placed = (list ?? []).filter((m) => mine[m.id]?.every((x) => x !== null)).length;
  const open = (list ?? []).filter((m) => canPlay(m.f)).length;
  const sum = (who: (m: Match) => Score | null | undefined) => (list ?? []).reduce((s, m) => {
    const r = finalScore(m.f, day), p = who(m);
    return s + (r && p && p[0] !== null && p[1] !== null ? points(p[0], p[1], ...r) : 0);
  }, 0);
  // completează meciurile fără scor cu cel mai probabil
  const empty = (list ?? []).filter((m) => canPlay(m.f) && !mine[m.id]?.every((x) => x !== null) && likelyScores(m.f.pred).length);
  const [filling, setFilling] = useState(false);
  async function fill() {
    setFilling(true); setErr("");
    for (const m of empty) {
      const { s } = likelyScores(m.f.pred)[0];
      const { error } = await sb.rpc("save_pick", { p_fixture: m.id, p_home: s[0], p_away: s[1] });
      if (error) { setErr("Nu am putut completa tot. Încearcă din nou."); break; }
      setMine((x) => ({ ...x, [m.id]: s }));
    }
    setFilling(false);
  }
  const done = (list ?? []).some((m) => finalScore(m.f, day));

  return (
    <>
      <div className="days" style={{ marginTop: 12 }}>
        {chips.map((d) => <button key={d} className={d === day ? "main" : ""} aria-pressed={d === day} onClick={() => setDay(d)}>{name(d)}</button>)}
      </div>
      {err && <p role="alert">{err}</p>}
      {!me && <p><Link href="/login"><b><u>Intră în cont</u></b></Link> ca să joci. E gratuit.</p>}
      {!nick && <p><Link href="/setari"><b><u>Alege o poreclă în Setări</u></b></Link> ca să apari în clasament.</p>}
      {!list && !err && <p>Se încarcă...</p>}
      {list?.length === 0 && <p>Meciurile zilei nu sunt alese încă. Apar de obicei cu o zi înainte.</p>}
      {me && done && <div className="duel" style={{ marginTop: 10 }}>
        <span><small>Tu</small><b>{sum((m) => mine[m.id])}</b></span><i>puncte</i><span><small>GreenApp</small><b>{sum((m) => m.app)}</b></span></div>}
      {me && nick && !!list?.length && open > 0 && <p className="hint" role="status">Ai pus {placed} din {list.length}. Se salvează singure și le poți schimba până la fluierul de start.</p>}
      {me && nick && empty.length > 0 && <button style={{ width: "100%" }} disabled={filling} onClick={fill}>
        {filling ? "Se completează…" : empty.length === list!.length ? "Completează cu cele mai probabile" : `Completează și ${empty.length === 1 ? "ultimul meci" : `celelalte ${empty.length}`}`}</button>}
      {list?.map((m) => (
        <Card key={m.id} m={m} day={day} me={me} can={!!me && nick} score={mine[m.id] ?? [null, null]}
          change={(s) => setMine((x) => ({ ...x, [m.id]: s }))} />
      ))}
      {admin && day >= today && list && <Swap day={day} list={list} reload={load} />}
      <details className="fold"><summary><b>Cum se joacă</b></summary>
        <div className="rules">
          <p><b>3 puncte</b> dacă nimerești scorul exact.</p>
          <p><b>1 punct</b> dacă nimerești doar cine câștigă sau că e egal.</p>
          <p>Contează scorul după 90 de minute. Un meci amânat sau anulat nu dă puncte nimănui.</p>
          <p>„Cele mai probabile” sunt o sugestie din statistici. Chiar și primul scor iese doar cam o dată din 8–10, așa că poți merge pe mâna ta.</p>
          <p>Fiecare meci se închide la fluierul de start. Abia atunci se vede ce au pus ceilalți și GreenApp.</p>
          <p>GreenApp joacă și el, cu scorul care iese cel mai bine după procentele lui.</p>
          <p>Clasamentul pornește de la zero în fiecare luni.</p>
        </div>
      </details>
    </>
  );
}

const canPlay = (f: any) => ["NS", "TBD"].includes(f.status) && Date.parse(f.kickoff) > Date.now();

function Card({ m, day, me, can, score, change }: { m: Match; day: string; me?: string; can: boolean; score: Score; change: (s: Score) => void }) {
  const { f } = m, open = canPlay(f), r = finalScore(f, day), live = isLive(f);
  const started = Date.parse(f.kickoff) <= Date.now(), off = !open && !r && !live && !["NS", "TBD", "FT", "AET", "PEN"].includes(f.status);
  const tips = open ? likelyScores(f.pred) : [];
  const [state, setState] = useState("");
  const wait = useRef<{ t: ReturnType<typeof setTimeout>; go: () => void } | null>(null);
  const turn = useRef(0);
  useEffect(() => {
    const now = () => { const w = wait.current; if (w) { clearTimeout(w.t); w.go(); } };
    const hide = () => document.visibilityState === "hidden" && now();
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); now(); }; // pleacă de pe pagină: salvăm imediat
  }, []);

  function press(side: 0 | 1, by: 1 | -1) {
    const s: Score = [score[0] ?? 0, score[1] ?? 0];
    s[side] = score[side] === null ? (by > 0 ? 1 : 0) : Math.min(20, Math.max(0, s[side]! + by));
    put(s);
  }
  function put(s: Score) {
    change(s); setState("Se salvează…");
    if (wait.current) clearTimeout(wait.current.t);
    const n = ++turn.current;
    const go = async () => {
      wait.current = null;
      const { error } = await sb.rpc("save_pick", { p_fixture: m.id, p_home: s[0], p_away: s[1] });
      if (n === turn.current) setState(error ? (/fetch|network/i.test(error.message) ? "Nu s-a salvat. Verifică internetul și apasă din nou." : error.message) : "Salvat ✓");
    };
    wait.current = { t: setTimeout(go, 500), go };
  }
  const line = (side: 0 | 1, name: string) => (
    <div className="side">
      <span>{name}</span>
      {open && can ? <>
        <button aria-label={`${name}: un gol mai puțin`} disabled={score[side] === 0} onClick={() => press(side, -1)}>−</button>
        <b aria-label={`Goluri ${name}`}>{score[side] ?? "–"}</b>
        <button aria-label={`${name}: un gol mai mult`} onClick={() => press(side, 1)}>+</button>
      </> : (r || live) && <b>{r ? r[side] : side ? f.live_away : f.live_home}</b>}
    </div>
  );
  const verdict = (p: Score | null) => {
    if (!p || p[0] === null || p[1] === null) return <b>–</b>;
    const n = r ? points(p[0], p[1], ...r) : null;
    return <b>{p[0]}-{p[1]}{n !== null && <em className={n ? "pct" : ""}> {n ? pts(n) : "0 puncte"}</em>}</b>;
  };
  return (
    <section className="game">
      <small className="top"><span>{f.leagues?.country}: {f.leagues?.name}</span>
        <span>{live ? <b style={{ color: "var(--red)" }}>{minute(f)}</b> : r ? "Final" : off ? "Amânat sau anulat" : hour(f.kickoff)}</span></small>
      {line(0, f.home_name)}{line(1, f.away_name)}
      {open && can && tips.length > 0 && <div className="tips"><small>Cele mai probabile</small>{tips.map((t) => {
        const on = score[0] === t.s[0] && score[1] === t.s[1];
        return <button key={t.s.join("-")} aria-pressed={on} className={on ? "on" : ""} onClick={() => !on && put(t.s)}>{t.s.join("-")}<small>{t.p}%</small></button>;
      })}</div>}
      {open && state && <small role="status" className="state">{state}</small>}
      {!open && <div className="picks">
        {me && <div><span>Tu</span>{verdict(score[0] === null ? null : score)}</div>}
        {m.app && <div><span>GreenApp</span>{verdict(m.app)}</div>}
      </div>}
      {started && me && <Others id={m.id} me={me} r={r} />}
      <Link href={`/meci/${m.id}`} className="more-link">Vezi procentele meciului ›</Link>
    </section>
  );
}

// ce au pus ceilalți, doar după start (baza de date nu le dă mai devreme)
function Others({ id, me, r }: { id: number; me: string; r: [number, number] | null }) {
  const [list, setList] = useState<any[] | null>(null);
  const [err, setErr] = useState(false);
  async function get() {
    if (list) return;
    const { data, error } = await sb.from("game_picks").select("user_id, home, away, profiles(nickname, avatar)").eq("fixture_id", id).neq("user_id", me).limit(100);
    setErr(!!error); if (data) setList(data);
  }
  const val = (p: any) => r ? points(p.home, p.away, ...r) : 0;
  return (
    <details onToggle={(e) => e.currentTarget.open && get()}>
      <summary>Ce au pus ceilalți</summary>
      {err && <p>Nu am putut încărca. Închide și deschide din nou.</p>}
      {list?.length === 0 && <p>Nimeni altcineva nu a pus la acest meci.</p>}
      {list && [...list].sort((a, b) => val(b) - val(a)).map((p) => (
        <div className="player" key={p.user_id}><Avatar id={p.user_id} name={p.profiles?.nickname} path={p.profiles?.avatar} size={26} />
          <span>{p.profiles?.nickname}</span><b>{p.home}-{p.away}{r && <em className={val(p) ? "pct" : ""}> +{val(p)}</em>}</b></div>
      ))}
    </details>
  );
}

// doar adminul: schimbă un meci din joc
function Swap({ day, list, reload }: { day: string; list: Match[]; reload: () => void }) {
  const [all, setAll] = useState<any[]>([]);
  const [out, setOut] = useState("");
  const [add, setAdd] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const full = list.length >= PER_DAY;
  useEffect(() => { setOut(""); setAdd(""); setMsg(""); setAll([]); }, [day]);
  async function get() {
    const start = Date.parse(day + "T00:00:00Z");
    const { data } = await sb.from("fixtures").select("id, kickoff, status, home_name, away_name, pred, leagues(name, country)")
      .gte("kickoff", new Date(start - 4 * 36e5).toISOString()).lt("kickoff", new Date(start + 864e5).toISOString())
      .not("pred", "is", null).order("league_id").order("kickoff").limit(1000);
    setAll((data ?? []).filter((m) => dayKey(m.kickoff) === day && playable(m)));
  }
  async function send(body: object) {
    setBusy(true); setMsg("");
    try {
      const s = (await sb.auth.getSession()).data.session;
      const r = await fetch("/api/joc", { method: "POST", body: JSON.stringify(body), headers: { authorization: `Bearer ${s?.access_token}` } });
      const j = await r.json();
      setMsg(r.ok ? "Gata." : j.error);
      if (r.ok) { setOut(""); setAdd(""); reload(); }
    } catch { setMsg("Nu a mers. Încearcă din nou."); }
    setBusy(false);
  }
  const change = () => {
    if (out && !confirm("Schimbi meciul? Scorurile puse deja la el se șterg.")) return;
    send({ add: Number(add), remove: out ? Number(out) : undefined });
  };
  return (
    <details className="fold edit" onToggle={(e) => e.currentTarget.open && get()}>
      <summary><b>Schimbă meciurile <small>Vezi doar tu, ca admin</small></b></summary>
      <div className="form">
        {!list.length && <button className="main" disabled={busy} onClick={() => send({ auto: true })}>Alege automat acum</button>}
        <select aria-label="Meciul scos" value={out} onChange={(e) => setOut(e.target.value)}>
          <option value="">{full ? "Ce meci scoatem?" : "Nu scoate nimic, doar adaugă"}</option>
          {list.filter((m) => canPlay(m.f)).map((m) => <option key={m.id} value={m.id}>{m.f.home_name} – {m.f.away_name}</option>)}
        </select>
        <select aria-label="Meciul pus" value={add} onChange={(e) => setAdd(e.target.value)}>
          <option value="">Ce meci punem?</option>
          {all.filter((m) => !list.some((x) => x.id === m.id)).map((m) =>
            <option key={m.id} value={m.id}>{m.leagues?.country}: {m.home_name} – {m.away_name}, {hour(m.kickoff)}</option>)}
        </select>
        <button disabled={busy || !add || (full && !out)} onClick={change}>{out ? "Schimbă" : "Adaugă"}</button>
        {msg && <p role="status" style={{ margin: 0 }}>{msg}</p>}
      </div>
    </details>
  );
}
