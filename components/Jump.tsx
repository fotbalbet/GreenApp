"use client";
import { useEffect, useState } from "react";
import Slide from "@/components/Slide";

// Butoanele de sus de pe pagina meciului: sar direct la secțiune. Fără linkuri cu #, ca „Înapoi” să te ducă tot la listă.
export default function Jump({ items }: { items: [string, string][] }) {
  const [on, setOn] = useState("");
  const ids = items.map(([id]) => id).join();
  useEffect(() => {
    // o secțiune e „curentă” după ce titlul ei a trecut de treimea de sus a ecranului
    const passed = new Set<string>();
    const io = new IntersectionObserver((list) => {
      for (const e of list) if (e.isIntersecting) passed.add(e.target.id); else passed.delete(e.target.id);
      setOn(ids.split(",").findLast((id) => passed.has(id)) ?? "");
    }, { rootMargin: "100000px 0px -67% 0px" });
    for (const id of ids.split(",")) { const el = document.getElementById(id); if (el) io.observe(el); }
    return () => io.disconnect();
  }, [ids]);
  return (
    <Slide className="jump" on={on} label="Secțiunile paginii">
      {items.map(([id, name]) => (
        <button key={id} aria-current={on === id || undefined}
          onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" })}>{name}</button>
      ))}
    </Slide>
  );
}
