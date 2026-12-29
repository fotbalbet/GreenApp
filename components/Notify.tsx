"use client";
import { useEffect, useState } from "react";
import { sb } from "@/lib/client";
import { DEFAULTS, type Pref } from "@/lib/prefs";
import { useUser } from "@/lib/useUser";

type Key = Pref;
const GROUPS: { title: string; note?: string; items: [Key, string][] }[] = [
  { title: "Meciurile mele", note: "Meciurile de pe biletele tale și ale echipelor favorite (★).",
    items: [["match_start", "Start meci"], ["goal", "Gol"], ["half_time", "Pauză"], ["full_time", "Final"]] },
  { title: "Pronosticuri", items: [["macheta", "Macheta zilei, când se postează"], ["live", "Recomandări live"]] },
  { title: "Altele", items: [["tickets", "Rezultatul biletelor mele"], ["daily", "Rezumatul de dimineață"], ["news", "Știri în cifre"], ["game", "Jocul de pronosticuri"], ["special", "Bilete speciale"]] },
];

async function call(method: string, body: unknown) {
  const { data } = await sb.auth.getSession();
  return fetch("/api/push", { method, body: JSON.stringify(body),
    headers: { authorization: `Bearer ${data.session?.access_token}` } });
}
const current = async () =>
  "serviceWorker" in navigator && "PushManager" in window
    ? (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() ?? null : null;

// se apelează și la deconectare, ca telefonul să nu mai primească notificările contului
export async function disablePush() {
  const sub = await current();
  if (!sub) return true;
  const r = await call("DELETE", { endpoint: sub.endpoint });
  if (!r.ok) return false;
  await sub.unsubscribe();
  return true;
}

export default function Notify() {
  const user = useUser();
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [prefs, setPrefs] = useState(DEFAULTS);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    setOn(false); setPrefs(DEFAULTS); setMsg("");
    if (!user) return;
    current().then((s) => setOn(!!s && Notification.permission === "granted")).catch(() => {});
    sb.from("notify_prefs").select("*").eq("user_id", user.id).maybeSingle().then(({ data }) => {
      if (data) { const { user_id, ...rest } = data; setPrefs({ ...DEFAULTS, ...rest }); }
    });
  }, [user]);

  async function enable() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window))
      return setMsg("Pe iPhone: adaugă întâi site-ul pe ecranul principal și deschide-l de acolo.");
    if ((await Notification.requestPermission()) !== "granted")
      return setMsg("Notificările sunt blocate. Permite-le din setările telefonului sau ale browserului.");
    await navigator.serviceWorker.register("/sw.js");
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true, applicationServerKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY });
    const r = await call("POST", sub);
    if (!r.ok) throw new Error();
    setOn(true); setMsg("Gata. Ar trebui să primești acum o notificare de probă.");
  }
  async function flipDevice() {
    setBusy(true); setMsg("");
    try {
      if (!on) await enable();
      else if (await disablePush()) setOn(false);
      else throw new Error();
    } catch { setMsg("Nu a mers. Încearcă din nou."); }
    setBusy(false);
  }
  async function flip(k: Key) {
    const next = { ...prefs, [k]: !prefs[k] };
    setPrefs(next); setMsg("");
    const { error } = await sb.from("notify_prefs").upsert({ user_id: user!.id, ...next });
    if (error) { setPrefs(prefs); setMsg("Nu am putut salva alegerea."); }
  }
  const toggle = (label: string, checked: boolean, change: () => void, disabled = false) => (
    <label className="row switch" key={label}>
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={change} />
    </label>
  );

  if (user === undefined) return null;
  if (!user) return <div className="box"><div className="row">Intră în cont ca să alegi ce notificări primești.</div></div>;
  return (
    <>
      <div className="box">{toggle("Notificări pe acest dispozitiv", on, flipDevice, busy)}</div>
      {msg && <p role="status">{msg}</p>}
      {on ? GROUPS.map((g) => (
        <section key={g.title}>
          <h3>{g.title}</h3>
          <div className="box">{g.items.map(([k, label]) => toggle(label, prefs[k], () => flip(k)))}</div>
          {g.note && <small className="hint">{g.note}</small>}
        </section>
      )) : <small className="hint">Activează-le ca să alegi: start, gol, pauză, final, macheta, live.</small>}
    </>
  );
}
