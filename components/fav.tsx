"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { sb } from "@/lib/client";

export type Fav = { teams: number[]; leagues: number[] };

export const Logo = ({ type, id, size = 22 }: { type: "teams" | "leagues"; id: number; size?: number }) => (
  <img src={`https://media.api-sports.io/football/${type}/${id}.png`} alt="" width={size} height={size}
    loading="lazy" className="crest" style={{ objectFit: "contain", verticalAlign: "middle", marginRight: 6 }} />
);

// o singură listă pentru toate butoanele din pagină
const EMPTY: Fav = { teams: [], leagues: [] };
let store: Fav = EMPTY;
let user: string | null = null;
let ready: Promise<void> | null = null;
const listeners = new Set<(f: Fav) => void>();
const publish = (f: Fav) => {
  store = f;
  try { localStorage.setItem("fav", JSON.stringify(f)); } catch {}
  listeners.forEach((l) => l(f));
};
const upload = async () => {
  if (user) await sb.from("favorites").upsert({ user_id: user, ...store });
};

async function init() {
  let local = EMPTY;
  try { local = { ...EMPTY, ...JSON.parse(localStorage.getItem("fav") || "{}") }; } catch {}
  publish(local);
  const { data } = await sb.auth.getSession();
  user = data.session?.user.id ?? null;
  if (!user) return;
  const r = await sb.from("favorites").select("teams, leagues").maybeSingle();
  if (r.data) publish(r.data);
  else if (!r.error) await upload(); // prima dată: urcă favoritele de pe dispozitiv
}

export function useFav() {
  const [fav, setFav] = useState<Fav>(store);
  useEffect(() => {
    listeners.add(setFav);
    // reîncarcă din cont la prima folosire a unei pagini
    if (listeners.size === 1) ready = init();
    else setFav(store);
    return () => { listeners.delete(setFav); };
  }, []);
  const toggle = async (kind: keyof Fav, id: number) => {
    await ready;
    const list = store[kind].includes(id) ? store[kind].filter((x) => x !== id) : [...store[kind], id];
    publish({ ...store, [kind]: list });
    await upload();
  };
  return { fav, toggle };
}

// sigla și sub ea steluța. Cu link, sigla deschide pagina echipei.
export function TeamStar({ id, name, href }: { id: number; name: string; href?: string }) {
  const { fav, toggle } = useFav(), on = fav.teams.includes(id), logo = <Logo type="teams" id={id} size={48} />;
  return (
    <div className="tstar">
      {href ? <Link href={href} aria-label={`Pagina echipei ${name}`}>{logo}</Link> : logo}
      <button aria-pressed={on} aria-label={`${name}: echipă favorită`} title={on ? `Scoate ${name} de la favorite` : `Adaugă ${name} la favorite`}
        onClick={() => toggle("teams", id)}>{on ? "★" : "☆"}</button>
    </div>
  );
}
