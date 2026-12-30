import type { Metadata } from "next";
import Link from "next/link";
import AddPick from "@/components/AddPick";
import Ask from "@/components/Ask";
import LiveRefresh from "@/components/LiveRefresh";
import { pickLabel } from "@/lib/calcul";
import { dayKey, hour } from "@/lib/db";
import { isLive, minute } from "@/lib/live";
import { nextTop, summary, tally } from "@/lib/summary";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Top 15 | GreenApp", description: "Cele mai mari procente de azi, din 48 și din 72 de ore." };
const TABS = [["azi", "Azi"], ["48", "48 de ore"], ["72", "72 de ore"]] as const;
const MARK = { won: "✅", lost: "❌", void: "anulat", open: "" };

export default async function Top({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const q = (await searchParams).p, today = dayKey(Date.now());
  let tab = TABS.find(([k]) => k === q)?.[0] ?? "azi";
  let list = tab === "azi" ? (await summary(today)).top : await nextTop(Number(tab));
  // zi fără meciuri: arătăm direct ce urmează
  if (!q && !list.length) { tab = "48"; list = await nextTop(48); }
  const t = tally(list);

  return (
    <>
      <div className="tabs" style={{ background: "var(--card)" }} role="group" aria-label="Perioada">
        {TABS.map(([k, n]) => <Link key={k} href={`/top?p=${k}`} replace scroll={false} aria-current={tab === k ? "true" : undefined}>{n}</Link>)}
      </div>
      <h2>{tab === "azi" ? "Top 15 pentru azi" : `Top 15 pentru următoarele ${tab} de ore`} <Ask to="ce-inseamna-70" /></h2>
      <div className="box">
        {t.done > 0 && <div className="score"><b>{t.won}<small> din {t.done}</small></b><span>au ieșit până acum{t.open > 0 && <small>{t.open} în așteptare</small>}</span></div>}
        {list.map(({ id, m, pick, p, r }) => (
          <div key={id} className="row">
            <Link href={`/meci/${m.id}`} className="teams">{m.home_name} – {m.away_name}{m.home_goals !== null ? <b> {m.home_goals}-{m.away_goals}</b>
              : isLive(m) && <b style={{ color: "var(--red)" }}> {m.live_home}-{m.live_away} · {minute(m)}</b>}<br />
              <small>{tab !== "azi" && `${dayKey(m.kickoff).slice(8)}.${dayKey(m.kickoff).slice(5, 7)}, `}{hour(m.kickoff)} · {pickLabel(pick)}</small></Link>
            <b className="pct" style={{ whiteSpace: "nowrap" }}>{p}%{r !== "open" && ` ${MARK[r]}`}</b>
            {m.status === "NS" && Date.parse(m.kickoff) > Date.now() && <AddPick pick={{ fixture_id: m.id, pick, probability: p!, name: `${m.home_name} – ${m.away_name}`, kickoff: m.kickoff }} />}
          </div>
        ))}
        {!list.length && <div className="row">{tab === "azi" ? "Azi nu sunt meciuri cu destule date." : "Nu sunt destule date încă."}</div>}
      </div>
      <Link href="/rezumat" className="strip" style={{ marginTop: 12 }}><span><small>Rezumatul zilei</small><b>Câte au ieșit ieri?</b></span></Link>
      {tab === "azi" && <LiveRefresh />}
    </>
  );
}
