"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { pickLabel } from "@/lib/calcul";
import { sb } from "@/lib/client";
import { dayKey } from "@/lib/db";
import { HOUSE, loadPrices, usePrices } from "@/lib/prices";
import { loadDrafts, pct, together, useDrafts, type Draft } from "@/lib/drafts";
import { capOf, choose, fairOdds, fits, FLOOR, longDay, odd, options, type Cand, type Market } from "@/lib/maker";

const started = (d: Draft) => Date.parse(d.fixtures.kickoff) <= Date.now();
// alegerile din generator, ținute minte pe dispozitiv; meciurile scoase se uită a doua zi
type Mem = { day: string; skip: number[]; n: number; mix: boolean; next: boolean; least: number; extra: boolean };
const KEY = "macheta-gen";

// Doar adminul: generatorul și meciurile alese, înainte să le vadă ceilalți
export default function MachetaDraft({ reload }: { reload: () => void }) {
  const { admin, list } = useDrafts();
  const today = dayKey(Date.now());
  const [mem, setMem] = useState<Mem>({ day: today, skip: [], n: 10, mix: true, next: true, least: 1.15, extra: true });
  const [odds, setOdds] = useState<Record<number, string>>({});
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const price = usePrices(list.map((d) => d.fixture_id), admin);
  useEffect(() => {
    loadDrafts();
    try {
      const old = JSON.parse(localStorage.getItem(KEY) ?? "null");
      if (old) setMem((m) => ({ ...m, ...old, day: m.day, skip: old.day === m.day ? old.skip : [] }));
    } catch {}
  }, []);
  if (!admin) return null;

  const keep = (v: Partial<Mem>) => {
    const now = { ...mem, ...(mem.day === today ? {} : { day: today, skip: [] }), ...v };
    setMem(now);
    try { localStorage.setItem(KEY, JSON.stringify(now)); } catch {}
    return now;
  };
  const auto = (d: Draft) => odds[d.fixture_id] === undefined && !d.odds ? price(d.fixture_id, d.pick) : null;
  const typed = (d: Draft) => odds[d.fixture_id] ?? (d.odds ? String(d.odds) : auto(d)?.odds ?? "");

  // meciurile de azi, neîncepute, care nu sunt deja publicate la Macheta
  async function todays(): Promise<Cand[]> {
    const now = new Date(), [f, p] = await Promise.all([
      sb.from("fixtures").select("id, home_name, away_name, kickoff, pred, pred_extra").in("status", ["NS", "TBD"]).not("pred", "is", null)
        .gt("kickoff", now.toISOString()).lt("kickoff", new Date(+now + 25 * 36e5).toISOString()).order("kickoff").limit(1000),
      sb.from("admin_picks").select("fixture_id").eq("section", "macheta").gt("created_at", new Date(+now - 3 * 864e5).toISOString())]);
    if (f.error || p.error) throw new Error("Nu am putut lua meciurile. Încearcă din nou.");
    const done = new Set(p.data.map((x) => x.fixture_id));
    return (f.data as Cand[]).filter((m) => dayKey(m.kickoff) === today && !done.has(m.id));
  }
  async function market(ids: number[]): Promise<Market | undefined> {
    if (!mem.least) return undefined;
    const got = await loadPrices(ids).catch(() => { throw new Error("Nu am putut lua cotele. Încearcă din nou."); });
    return { least: mem.least, extra: mem.extra, at: (id, pick) => got.get(id)?.data[pick]?.[HOUSE] };
  }
  const limit = `peste ${FLOOR}%${mem.least ? ` cu cota de la ${mem.least.toFixed(2)}` : ""}`;
  // o singură acțiune odată, ca două apăsări rapide să nu aducă de două ori același meci
  async function work(f: () => Promise<string>) {
    if (busy) return;
    setBusy(true); setMsg("");
    try { setMsg(await f()); } catch (e) { setMsg((e as Error).message); }
    await loadDrafts(); setBusy(false);
  }
  const save = (r: { error: unknown }) => { if (r.error) throw new Error("Nu am putut salva. Încearcă din nou."); };

  const fill = () => work(async () => {
    const need = mem.n - list.length, all = await todays(), got = choose(all, list, keep({}).skip, need, mem.mix, await market(all.map((m) => m.id)));
    if (got.length) save(await sb.from("admin_drafts").insert(got));
    return got.length === need ? "" : `${got.length ? `Am găsit doar ${got.length}` : "Nu mai găsesc meciuri"} ${limit} azi.${mem.mix ? " Încearcă fără „Pronosticuri variate”." : ""}`;
  });
  const drop = (d: Draft) => work(async () => {
    save(await sb.from("admin_drafts").delete().eq("fixture_id", d.fixture_id));
    const skip = keep({ skip: [...new Set([...mem.skip, d.fixture_id])] }).skip;
    if (!mem.next) return "";
    const rest = list.filter((x) => x !== d), all = await todays(), [one] = choose(all, rest, skip, 1, mem.mix, await market(all.map((m) => m.id)));
    if (!one) return `Scos. Nu mai e alt meci ${limit} azi.`;
    save(await sb.from("admin_drafts").insert(one));
    return "";
  });
  // următorul pronostic de la același meci; după ultimul bun revine la primul
  const other = (d: Draft) => work(async () => {
    const { data } = await sb.from("fixtures").select("id, home_name, away_name, kickoff, pred, pred_extra").eq("id", d.fixture_id).maybeSingle();
    const m = await market([d.fixture_id]), l = !data ? [] : m ? fits(data as Cand, m) : options(data as Cand).filter((o, i) => o.p >= FLOOR || i < 3);
    const to = l[(l.findIndex((o) => o.pick === d.pick) + 1) % (l.length || 1)];
    if (!to || to.pick === d.pick) return `Nu are alt pronostic ${limit} la meciul ăsta.`;
    save(await sb.from("admin_drafts").update({ pick: to.pick, probability: to.p, odds: null }).eq("fixture_id", d.fixture_id));
    setOdds(({ [d.fixture_id]: _, ...rest }) => rest);
    return "";
  });
  const clear = () => confirm("Golești Macheta în lucru și o iei de la capăt?") && work(async () => {
    save(await sb.from("admin_drafts").delete().in("fixture_id", list.map((d) => d.fixture_id)));
    keep({ skip: [] }); setOdds({});
    return "";
  });
  async function change(d: Draft, values: object) {
    const { error } = await sb.from("admin_drafts").update(values).eq("fixture_id", d.fixture_id);
    setMsg(error ? "Nu am putut salva. Încearcă din nou." : "");
    await loadDrafts();
  }
  async function publish() {
    if (list.some(started)) return setMsg("Scoate meciurile care au început deja.");
    const wrong = list.find((d) => typed(d).trim() && !odd(typed(d)));
    if (wrong) return setMsg(`Cota de la ${wrong.fixtures.home_name} nu e bună.`);
    if (!confirm(`Publici Macheta zilei cu ${list.length} ${list.length === 1 ? "meci" : "meciuri"}? ${show ? "Se văd și cotele." : "Cotele nu se văd."}`)) return;
    setBusy(true);
    const { error } = await sb.from("admin_picks").insert(list.map((d) => ({ section: "macheta", fixture_id: d.fixture_id, pick: d.pick,
      probability: d.probability, odds: show ? odd(typed(d)) : null, main: d.main })));
    if (error) { setBusy(false); return setMsg(error.message); }
    const del = await sb.from("admin_drafts").delete().in("fixture_id", list.map((d) => d.fixture_id));
    setMsg(del.error ? "Macheta e publicată, dar lista în lucru nu s-a golit. Scoate tu meciurile din ea." : "Macheta e publicată. Notificarea pleacă în câteva minute.");
    setOdds({}); setBusy(false); await loadDrafts(); reload();
  }

  const groups = [["Biletul cota 2+", list.filter((d) => d.main)], [list.some((d) => d.main) ? "Restul meciurilor" : "Meciurile alese", list.filter((d) => !d.main)]] as const;
  return (
    <div className="card form" style={{ border: "2px solid var(--top)" }}>
      <span><b>Macheta în lucru · {longDay(today)}</b><br /><small className="hint">O vezi doar tu. Ceilalți o văd după ce o publici.</small></span>
      <div className="line">
        <select aria-label="Câte meciuri" value={mem.n} onChange={(e) => keep({ n: Number(e.target.value) })} style={{ flex: 1, minWidth: 0 }}>
          {[3, 5, 8, 10, 12, 15].map((n) => <option key={n} value={n}>{n} meciuri</option>)}</select>
        {list.length < mem.n && <button className="main" disabled={busy} onClick={fill} style={{ flex: 1 }}>{busy ? "Caut…" : list.length ? `Completează (+${mem.n - list.length})` : "Generează"}</button>}
        {list.length > 0 && <button disabled={busy} onClick={clear}>Golește</button>}
      </div>
      <label><span>Cota minimă <small className="hint">la {HOUSE}; întâi le ia pe cele cu cotă bună</small></span>
        <select value={mem.least} onChange={(e) => keep({ least: Number(e.target.value) })}>
          <option value={0}>Orice cotă</option>{[1.1, 1.15, 1.18, 1.2, 1.25, 1.3, 1.4, 1.5].map((n) => <option key={n} value={n}>de la {n.toFixed(2)}</option>)}</select></label>
      <label className="tick"><input type="checkbox" checked={mem.extra && mem.least > 0} disabled={!mem.least} onChange={(e) => keep({ extra: e.target.checked })} />
        <span>Și cornere, cartonașe<small className="hint">{mem.least ? `doar cele cu cotă la ${HOUSE}` : "alege întâi o cotă minimă"}</small></span></label>
      <label className="tick"><input type="checkbox" checked={mem.mix} onChange={(e) => keep({ mix: e.target.checked })} />
        <span>Pronosticuri variate<small className="hint">cel mult {capOf(mem.n)} de același fel; fără bifă, strict cele mai mari procente</small></span></label>
      <label className="tick"><input type="checkbox" checked={mem.next} onChange={(e) => keep({ next: e.target.checked })} />
        <span>La ✕ pune următorul meci<small className="hint">cel scos nu mai apare azi</small></span></label>
      {msg && <span role="alert">{msg}</span>}
      {groups.map(([title, l]) => {
        const all = together(l), product = l.every((d) => odd(typed(d))) ? l.reduce((s, d) => s * odd(typed(d))!, 1) : null;
        return l.length > 0 && <div key={title}>
          <div className="line2" style={{ marginBottom: 4 }}><b style={{ fontSize: 15 }}>{title} ({l.length})</b><small className="hint">ies toate: {pct(all)}{product && ` · cotă ${product.toFixed(2)}`}</small></div>
          {[...l].sort((a, b) => (b.probability ?? 0) - (a.probability ?? 0)).map((d) => {
            const fair = d.probability ? fairOdds(d.probability) : null, have = odd(typed(d));
            return (
              <div className="drow" key={d.fixture_id}>
                <div className="line2"><Link href={`/meci/${d.fixture_id}`}>{d.fixtures.home_name} – {d.fixtures.away_name}</Link>
                  <button disabled={busy} aria-label={`Scoate ${d.fixtures.home_name}`} onClick={() => drop(d)}>✕</button></div>
                <div className="line2"><span>{pickLabel(d.pick)}{d.probability !== null && <> · <b className="pct" style={{ fontSize: "inherit" }}>{d.probability}%</b></>}</span>
                  <button className="mini" disabled={busy} aria-label={`Alt pronostic la ${d.fixtures.home_name}`} onClick={() => other(d)}>↻ Altul</button></div>
                {started(d) && <small style={{ color: "var(--red)" }}>Meciul a început, scoate-l.</small>}
                <div className="line">
                  <input inputMode="decimal" aria-label={`Cota la ${d.fixtures.home_name}`} placeholder={fair ? `Cota (merită de la ${fair.toFixed(2)})` : "Cota"} value={typed(d)} onChange={(e) => setOdds({ ...odds, [d.fixture_id]: e.target.value })}
                    onBlur={() => odds[d.fixture_id] !== undefined && have !== (d.odds === null ? null : Number(d.odds)) && change(d, { odds: have })} />
                  <button aria-pressed={d.main} onClick={() => change(d, { main: !d.main })}>{d.main ? "La rest" : "Pe cota 2+"}</button>
                </div>
                {auto(d) && <small className="hint">{HOUSE}, la {auto(d)!.at}</small>}
                {have && fair && <small style={{ color: have >= fair ? "var(--top)" : "var(--red)" }}>{have >= fair ? `✓ Cotă bună, merită de la ${fair.toFixed(2)}` : `Cotă mică, merită de la ${fair.toFixed(2)}`}</small>}
              </div>
            );
          })}
        </div>;
      })}
      {list.length > 0 && <>
        <label className="tick"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /><span>Arată și cotele când public</span></label>
        <button className="main" disabled={busy} onClick={publish}>{`Publică Macheta (${list.length})`}</button>
      </>}
    </div>
  );
}
