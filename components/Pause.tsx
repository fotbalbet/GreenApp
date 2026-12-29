"use client";
import { useSyncExternalStore } from "react";
import { sb } from "@/lib/client";

const KEY = "pause";
const active = (d: string | null | undefined): d is string => !!d && Date.parse(d) > Date.now();

// o singură verificare pentru toată aplicația, oricâte butoane depind de ea
let until: string | null = null, user: string | null = null, started = false;
const watchers = new Set<() => void>();
function set(d: string | null) {
  const next = active(d) ? d : null;
  if (next !== until) { until = next; watchers.forEach((w) => w()); }
}
export async function pauseChanged() {
  const id = user;
  if (!id) return set(null);
  const { data, error } = await sb.from("bank_rules").select("pause_until").eq("user_id", id).maybeSingle();
  if (error || id !== user) return;
  set(data?.pause_until ?? null);
  try { if (until) localStorage.setItem(KEY, until); else localStorage.removeItem(KEY); } catch {}
}
function watch(w: () => void) {
  watchers.add(w);
  if (!started) {
    started = true;
    try { set(localStorage.getItem(KEY)); } catch {} // până aflăm contul, ce știa telefonul
    sb.auth.onAuthStateChange((event, s) => {
      const id = s?.user.id ?? null;
      if (id === user && event !== "INITIAL_SESSION") return;
      user = id;
      setTimeout(pauseChanged, 0); // Supabase nu permite cereri direct de aici
    });
  }
  return () => { watchers.delete(w); };
}

// data până la care ține pauza, sau null
export const usePause = () => useSyncExternalStore(watch, () => until, () => null);

export const Help = () => (
  <div className="box">
    <a className="row" href="tel:0800800099"><span>Sună gratuit, Joc Responsabil</span><b>0800 800 099</b></a>
    <a className="row" href="https://jocresponsabil.ro" target="_blank" rel="noreferrer"><span>Scrie-le unui psiholog, gratuit</span><b>jocresponsabil.ro</b></a>
  </div>
);

// ascunde tot ce ține de pariuri cât timp e pauză; message = arată și de ce
export default function PauseGate({ children, message }: { children: React.ReactNode; message?: boolean }) {
  const until = usePause();
  if (!until) return <>{children}</>;
  if (!message) return null;
  return (
    <>
      <h1 className="title">Ești în pauză</h1>
      <p>Până pe <b>{new Date(until).toLocaleDateString("ro-RO", { timeZone: "Europe/Bucharest", day: "numeric", month: "long", year: "numeric" })}</b> am
        ascuns biletele, miza, macheta, biletele speciale și recomandările live, cu notificările lor. Statisticile, scorurile, chatul și jocul fără bani merg ca înainte; jocul doar nu îți mai trimite notificări.</p>
      <p>Pauza nu se poate opri mai devreme. Dacă vrei să vorbești cu cineva:</p>
      <Help />
    </>
  );
}
