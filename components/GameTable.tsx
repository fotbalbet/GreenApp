"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Avatar from "@/components/Avatar";
import Mark from "@/components/Mark";
import { sb } from "@/lib/client";
import { dayKey, TZ } from "@/lib/db";
import { addDays, monday, type Table } from "@/lib/game";

type Group = { id: string; name: string; code: string; members: number };
const short = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("ro-RO", { timeZone: TZ, day: "numeric", month: "short" });
const word = (n: number) => n === 1 ? "punct" : "puncte";

export default function GameTable({ me, group }: { me?: string; group?: string }) {
  const [last, setLast] = useState(false);
  const [rows, setRows] = useState<Table[] | null>(null);
  const [err, setErr] = useState(false);
  const week = addDays(monday(dayKey(Date.now())), last ? -7 : 0);
  useEffect(() => {
    let on = true;
    setRows(null); setErr(false);
    const load = async () => {
      const { data, error } = await sb.rpc("game_table", { p_week: week, p_group: group ?? null });
      if (on) { setErr(!!error); if (data) setRows(data); }
    };
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 60000);
    return () => { on = false; clearInterval(t); };
  }, [week, group]);

  const mine = rows?.find((x) => me && x.user_id === me), app = rows?.find((x) => !x.user_id);
  const diff = mine && app ? mine.points - app.points : 0;
  return (
    <>
      <div className="days" style={{ marginTop: 12 }}>
        <button className={last ? "" : "main"} aria-pressed={!last} onClick={() => setLast(false)}>Săptămâna asta</button>
        <button className={last ? "main" : ""} aria-pressed={last} onClick={() => setLast(true)}>Trecută</button>
      </div>
      <small className="hint">Luni {short(week)} – duminică {short(addDays(week, 6))}</small>
      {err && <p role="alert">Nu am putut încărca clasamentul. Încearcă din nou.</p>}
      {!rows && !err && <p>Se încarcă...</p>}
      {mine && app && <>
        <div className="duel" style={{ marginTop: 10 }}><span><small>Tu</small><b>{mine.points}</b></span><i>puncte</i><span><small>GreenApp</small><b>{app.points}</b></span></div>
        {app.played > 0 && <p style={{ textAlign: "center", margin: "8px 0" }}>{diff > 0 ? `${last ? "Ai bătut GreenApp" : "Bați GreenApp"} cu ${diff} ${word(diff)}! 💪` : diff < 0 ? `${last ? "Te-a bătut GreenApp" : "GreenApp te bate"} cu ${-diff} ${word(-diff)}.` : "Egal cu GreenApp."}</p>}
      </>}
      {rows && !rows.length && <p>Niciun meci în săptămâna asta.</p>}
      {!!rows?.length && <div className="box" style={{ marginTop: 10 }}>
        {rows.map((x) => (
          <div key={x.user_id ?? "app"} className={"player line" + (x.user_id && x.user_id === me ? " me" : "")}>
            <i>{x.place}</i>
            {x.user_id ? <Avatar id={x.user_id} name={x.nickname ?? ""} path={x.avatar} size={30} /> : <Mark size={30} />}
            <span>{x.user_id ? x.nickname : "GreenApp"}<small>{x.exact} {x.exact === 1 ? "scor exact" : "scoruri exacte"} · {x.played} {x.played === 1 ? "meci" : "meciuri"}</small></span>
            <b className="pct">{x.points}</b>
          </div>
        ))}
      </div>}
      {rows && rows.every((x) => !x.user_id) && !last && <p>Încă nu a pus nimeni un scor. Fii primul! 🎯</p>}
    </>
  );
}

export function Groups({ me }: { me?: string }) {
  const [list, setList] = useState<Group[] | null>(null);
  const [open, setOpen] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!me) return;
    const { data, error } = await sb.rpc("my_groups");
    if (error) return setMsg("Nu am putut încărca grupurile. Încearcă din nou.");
    setList(data);
  }, [me]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    // linkul de invitație pune codul înainte sau după ce apare pagina
    const t = setTimeout(() => { try { setCode((c) => c || localStorage.getItem("cod") || ""); } catch {} }, 0);
    return () => clearTimeout(t);
  }, []);

  async function run(fn: string, args: object, ok: string) {
    setBusy(true); setMsg("");
    const { data, error } = await sb.rpc(fn, args);
    setBusy(false);
    if (error) return setMsg(error.message);
    setMsg(ok); setName(""); setCode("");
    try { localStorage.removeItem("cod"); } catch {}
    setOpen(typeof data === "string" ? data : "");
    load();
  }
  const invite = (g: Group) => `Hai în grupul meu „${g.name}” pe GreenApp! Ghicim scoruri, fără bani. Codul e ${g.code} sau apasă aici: ${location.origin}/joc?cod=${g.code}`;
  async function copy(g: Group) {
    try { await navigator.clipboard.writeText(invite(g)); setMsg("Invitația e copiată."); } catch { setMsg(`Codul grupului: ${g.code}`); }
  }

  if (!me) return <>
    <p>Fă un grup cu prietenii și jucați între voi. {code && <>Ai o invitație cu codul <b>{code}</b>. </>}</p>
    <p><Link href="/login"><b><u>Intră în cont</u></b></Link>, apoi întoarce-te aici.</p>
  </>;
  return (
    <>
      <div className="form" style={{ marginTop: 14 }}>
        <form className="line" onSubmit={(e) => { e.preventDefault(); run("join_group", { p_code: code }, "Ai intrat în grup."); }}>
          <input aria-label="Codul grupului" placeholder="Am un cod" maxLength={12} autoCapitalize="characters" autoCorrect="off" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          <button className={code ? "main" : ""} disabled={busy || code.trim().length < 6}>Intră</button>
        </form>
        <form className="line" onSubmit={(e) => { e.preventDefault(); run("create_group", { p_name: name }, "Grupul e gata. Trimite-le prietenilor codul."); }}>
          <input aria-label="Numele grupului" placeholder="Nume pentru un grup nou" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
          <button className={name ? "main" : ""} disabled={busy || name.trim().length < 3}>Creează</button>
        </form>
      </div>
      {msg && <p role="status">{msg}</p>}
      {list?.length === 0 && <p>Nu ești în niciun grup. Fă unul și trimite codul pe WhatsApp.</p>}
      {list?.map((g) => (
        <section className="fold" key={g.id}>
          <button className="plain grp" aria-expanded={open === g.id} onClick={() => setOpen(open === g.id ? "" : g.id)}>
            <span><b>{g.name}</b><small>{g.members} {g.members === 1 ? "membru" : "membri"} · cod {g.code}</small></span><span>{open === g.id ? "▴" : "▾"}</span></button>
          {open === g.id && <div style={{ padding: "0 12px 14px" }}>
            <div className="form">
              <a className="btn main" href={`https://wa.me/?text=${encodeURIComponent(invite(g))}`} target="_blank" rel="noreferrer">Invită pe WhatsApp</a>
              <button onClick={() => copy(g)}>Copiază invitația</button>
            </div>
            <GameTable me={me} group={g.id} />
            <button className="danger" disabled={busy} onClick={() => confirm(`Ieși din grupul „${g.name}”?`) && run("leave_group", { p_group: g.id }, "Ai ieșit din grup.")}>Ieși din grup</button>
          </div>}
        </section>
      ))}
    </>
  );
}
