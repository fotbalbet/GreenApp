"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import PauseGate from "@/components/Pause";
import { pickLabel } from "@/lib/calcul";
import { sb } from "@/lib/client";
import { loadDrafts, useDrafts, type Special } from "@/lib/drafts";

export type Pick = { fixture_id: number; pick: string; probability: number; name: string; kickoff: string; odds?: string };
export const readDraft = (): Pick[] => {
  try { return JSON.parse(localStorage.getItem("draft") || "[]"); } catch { return []; }
};
export const saveDraft = (d: Pick[]) => {
  try { localStorage.setItem("draft", JSON.stringify(d)); } catch {}
  window.dispatchEvent(new Event("draft"));
};

// + pune pronosticul pe bilet; adminul alege între bilet și Macheta
// cu label: buton cu text, direct pe bilet; a doua apăsare îl scoate
export default function AddPick({ pick, label }: { pick: Pick; label?: string }) {
  const { admin, list, specials } = useDrafts();
  const [ticket, setTicket] = useState(false);
  const [open, setOpen] = useState(false);
  const same = (x: { fixture_id: number; pick: string }) => x.fixture_id === pick.fixture_id && x.pick === pick.pick;
  useEffect(() => {
    const look = () => setTicket(readDraft().some(same));
    look();
    window.addEventListener("draft", look);
    return () => window.removeEventListener("draft", look);
  }, [pick.fixture_id, pick.pick]);
  // pe același meci pot fi mai multe; cota scrisă pentru meci nu mai e bună după ce se schimbă ceva la el
  const put = (on: boolean) => saveDraft([...readDraft().filter((x) => !same(x)).map((x) => x.fixture_id === pick.fixture_id ? { ...x, odds: undefined } : x), ...(on ? [pick] : [])]);
  const on = ticket || list.some(same) || specials.some((s) => s.special_items.some(same));
  if (label) return (
    <PauseGate>
      <button className={ticket ? "main" : ""} aria-pressed={ticket} style={{ flex: 1 }}
        onClick={() => put(!ticket)}>{ticket ? "✓ E pe biletul tău" : label}</button>
    </PauseGate>
  );
  return (
    <PauseGate>
      <button aria-label={on ? "Ales" : "Adaugă"} aria-pressed={on} className={on ? "main" : ""} onClick={() => admin ? setOpen(true) : put(!ticket)}>{on ? "✓" : "+"}</button>
      {open && <Sheet pick={pick} ticket={ticket} put={put} count={list.length} specials={specials} close={() => setOpen(false)} />}
    </PauseGate>
  );
}

function Sheet({ pick, ticket, put, count, specials, close }: { pick: Pick; ticket: boolean; put: (on: boolean) => void; count: number; specials: Special[]; close: () => void }) {
  const same = readDraft().filter((x) => x.fixture_id === pick.fixture_id).length;
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState<"" | "bilet" | "macheta" | "special">("")
  const [name, setName] = useState<string | null>(null); // null = nu facem bilet nou
  const [where, setWhere] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(close, 3500);
    return () => clearTimeout(t);
  }, [done]);

  async function toMacheta() {
    setBusy(true); setMsg("");
    const old = await sb.from("admin_picks").select("id").eq("section", "macheta").eq("fixture_id", pick.fixture_id).eq("pick", pick.pick).limit(1);
    if (old.data?.length) { setBusy(false); return setMsg("Pronosticul ăsta e deja publicat la Macheta."); }
    const { error } = await sb.from("admin_drafts").upsert({ fixture_id: pick.fixture_id, pick: pick.pick, probability: pick.probability }, { onConflict: "fixture_id" });
    if (error) { setBusy(false); return setMsg("Nu am putut adăuga. Încearcă din nou."); }
    await loadDrafts();
    setBusy(false); setDone("macheta");
  }
  async function toSpecial(t: { id: number; title: string } | null) {
    setBusy(true); setMsg("");
    const fail = (m: string) => { setBusy(false); setMsg(m); };
    if (!t) {
      const r = await sb.from("special_tickets").insert({ title: name!.trim() }).select("id, title").single();
      if (r.error) return fail("Nu am putut face biletul. Încearcă din nou.");
      t = r.data;
    }
    const { error } = await sb.from("special_items").insert({ ticket_id: t!.id, fixture_id: pick.fixture_id, pick: pick.pick, probability: pick.probability });
    await loadDrafts();
    if (error) return fail("Nu am putut adăuga. Încearcă din nou.");
    setBusy(false); setWhere(t!.title); setDone("special");
  }
  return (
    <div className="shade" onClick={close}>
      <div className="sheet form" role="dialog" aria-modal="true" aria-label="Unde îl pun?" onClick={(e) => e.stopPropagation()}>
        <span><b>{pickLabel(pick.pick)}</b> · <b className="pct">{pick.probability}%</b><br /><small>{pick.name}</small></span>
        {done ? <>
          <span role="status">✓ {done === "bilet" ? same > 1 ? `Pus pe bilet. Ai ${same} de la meciul ăsta.` : `Pus pe bilet. Ai ${readDraft().length} în lucru.` : done === "special" ? `Pus pe „${where}”.` : `Pus la Macheta. Ai ${count} în lucru.`}</span>
          <Link className="btn main" href={done === "bilet" ? "/bilete" : done === "special" ? "/speciale" : "/macheta"}>{done === "bilet" ? "Vezi biletul" : done === "special" ? "Vezi biletul special" : "Vezi Macheta în lucru"}</Link>
          <button onClick={close}>Mai aleg</button>
        </> : <>
          {ticket ? <button className="main" autoFocus onClick={() => { put(false); close(); }}>✕ Scoate de pe biletul meu</button>
            : <button className="main" autoFocus onClick={() => { put(true); setDone("bilet"); }}>🎟 Pe biletul meu{same ? `, lângă ${same === 1 ? "celălalt" : `celelalte ${same}`} de la meci` : ""}</button>}
          <button disabled={busy} onClick={toMacheta}>⭐ La Macheta</button>
          {specials.map((s) => {
            const mine = s.special_items.filter((x) => x.fixture_id === pick.fixture_id), has = mine.some((x) => x.pick === pick.pick);
            return <button key={s.id} disabled={busy || has} onClick={() => toSpecial(s)}>💎 {s.title}{has ? " ✓ e deja acolo" : mine.length ? `, lângă ${mine.length === 1 ? "celălalt" : `celelalte ${mine.length}`} de la meci` : ` (${s.special_items.length})`}</button>;
          })}
          {name === null ? <button disabled={busy} onClick={() => setName("")}>💎 Bilet special nou</button>
            : <form className="line" onSubmit={(e) => { e.preventDefault(); toSpecial(null); }}>
                <input autoFocus aria-label="Numele biletului" placeholder="Nume, de ex. Cota mare de azi" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
                <button disabled={busy || name.trim().length < 3}>Pune</button></form>}
          {msg && <span role="alert">{msg}</span>}
          <button onClick={close}>Renunță</button>
        </>}
      </div>
    </div>
  );
}
