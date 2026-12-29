"use client";
import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

// paginile din meniul de jos și cele care au deja legătura lor de întoarcere
const SKIP = ["/", "/top", "/bilete", "/joc", "/chat", "/banca", "/bankroll", "/simulator", "/prezentare"];

// Butonul de înapoi: te duce exact unde erai (aceeași zi, același loc în listă)
export default function Back() {
  const path = usePathname(), router = useRouter();
  const first = useRef(path), moved = useRef(false);
  useEffect(() => { if (path !== first.current) moved.current = true; }, [path]);
  if (SKIP.includes(path) || path.startsWith("/invata/") || path.startsWith("/stiri/")) return null;

  function go() {
    // deschis direct dintr-o notificare sau dintr-un link: nu avem unde ne întoarce în aplicație
    if (!moved.current) return router.push("/");
    const at = location.href;
    router.back();
    setTimeout(() => { if (location.href === at) router.push("/"); }, 600);
  }
  return <div className="back"><button onClick={go}><span aria-hidden="true">‹</span> Înapoi</button></div>;
}
