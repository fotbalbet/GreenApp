"use client";
import { useEffect, useRef, useState } from "react";

// Rând de butoane care se mișcă stânga-dreapta: cu degetul pe telefon, cu săgețile sau rotița pe laptop.
// Săgeata apare doar în partea în care mai sunt butoane. on = ce e ales acum, ca să rămână mereu vizibil.
export default function Slide({ children, on, label, className = "" }: { children: React.ReactNode; on?: string; label: string; className?: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState([false, false]);
  const ready = useRef(false);
  useEffect(() => {
    const el = track.current!;
    const look = () => setMore((old) => {
      const now = [el.scrollLeft > 4, el.scrollLeft < el.scrollWidth - el.clientWidth - 4];
      return now[0] === old[0] && now[1] === old[1] ? old : now;
    });
    const wheel = (e: WheelEvent) => { // rotița mișcă rândul doar cât mai are unde
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || el.scrollWidth <= el.clientWidth) return;
      const at = el.scrollLeft;
      el.scrollLeft += e.deltaY;
      if (el.scrollLeft !== at) e.preventDefault();
    };
    look();
    const size = new ResizeObserver(look);
    size.observe(el);
    el.addEventListener("scroll", look, { passive: true });
    el.addEventListener("wheel", wheel, { passive: false });
    return () => { size.disconnect(); el.removeEventListener("scroll", look); el.removeEventListener("wheel", wheel); };
  }, []);
  useEffect(() => {
    const el = track.current!, now = el.querySelector<HTMLElement>("[aria-current]");
    el.scrollTo({ left: now ? now.offsetLeft - (el.clientWidth - now.offsetWidth) / 2 : 0, behavior: ready.current ? "smooth" : "instant" });
    ready.current = true;
  }, [on]);
  const move = (way: number) => track.current!.scrollBy({ left: way * track.current!.clientWidth * 0.7, behavior: "smooth" });
  return (
    <div className={`slide ${className}`} role="group" aria-label={label}>
      <div className="track" ref={track}>{children}</div>
      {more[0] && <button className="arrow left" aria-label="Mai la stânga" onClick={() => move(-1)}><span>‹</span></button>}
      {more[1] && <button className="arrow right" aria-label="Mai la dreapta" onClick={() => move(1)}><span>›</span></button>}
    </div>
  );
}
