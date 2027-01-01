"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import PauseGate from "@/components/Pause";
import { readDraft, type Pick } from "@/components/AddPick";
import { jointPct } from "@/lib/builder";
import { pickLabel } from "@/lib/calcul";
import { useDrafts } from "@/lib/drafts";
import { fairOdds } from "@/lib/maker";
import { badMix, type Means } from "@/lib/ticket";

// Pe pagina meciului: ce ai ales de aici și cât e șansa să iasă toate împreună
export default function BuilderBar({ id, means }: { id: number; means: Means }) {
  const { admin } = useDrafts();
  const [legs, setLegs] = useState<Pick[]>([]);
  useEffect(() => {
    const look = () => setLegs(readDraft().filter((x) => x.fixture_id === id));
    look();
    window.addEventListener("draft", look);
    return () => window.removeEventListener("draft", look);
  }, [id]);
  if (!legs.length) return null;
  const all = jointPct(legs, means), bad = badMix(legs, means);
  return (
    <PauseGate>
      <div className="bbar-space" />
      <div className="bbar" role="status">
        <span>{legs.length > 1 && all !== null ? <b>{legs.length === 2 ? "Ies amândouă" : `Ies toate ${legs.length}`}: <span className="pct">{all}%</span>{admin && all > 0 && <small> · merită de la {fairOdds(all).toFixed(2)}</small>}</b>
          : <b>1 ales de la meciul ăsta</b>}
          <small className="names" style={bad ? { color: "var(--red)" } : undefined}>{bad || (legs.length > 1 ? legs.map((x) => pickLabel(x.pick)).join(" + ") : `${pickLabel(legs[0].pick)}. Mai poți adăuga altele cu +`)}</small></span>
        <Link className="btn main" href="/bilete">Biletul ›</Link>
      </div>
    </PauseGate>
  );
}
