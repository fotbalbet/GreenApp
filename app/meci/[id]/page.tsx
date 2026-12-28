import { notFound } from "next/navigation";
import { db, history, dayKey, hour } from "@/lib/db";
import { TeamStar } from "@/components/fav";
import TeamStats from "@/components/TeamStats";
import LiveRefresh from "@/components/LiveRefresh";
import { isLive, minute } from "@/lib/live";
import Standings from "@/components/Standings";
import MatchExtra from "@/components/MatchExtra";
import BestPick from "@/components/BestPick";
import AddPick from "@/components/AddPick";
import Why from "@/components/Why";
import Ask from "@/components/Ask";
import { train, predict, totals, teamCards, LABELS } from "@/lib/calcul";

export const dynamic = "force-dynamic";

const Row = ({ a, b }: { a: string; b: string }) => (
  <div className="row"><span>{a}</span><b>{b}</b></div>
);

export default async function Match({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const { data: m } = await db().from("fixtures").select("*").eq("id", id).maybeSingle();
  if (!m) notFound();
  // doar meciuri de dinaintea acestuia
  const past = (await history(m.league_id)).filter((x) => x.kickoff < m.kickoff);
  const model = train(past);
  const p = predict(model, m.home_id, m.away_id);
  const extra = [
    ["Cornere", totals(past, m.home_id, m.away_id, "corners", [7.5, 8.5, 9.5, 10.5])],
    ["Cartonașe", totals(past, m.home_id, m.away_id, "cards", [3.5, 4.5, 5.5])],
    ["Cartonașe gazde", teamCards(past, m.home_id, m.away_id, "home", [1.5])],
    ["Cartonașe oaspeți", teamCards(past, m.away_id, m.home_id, "away", [1.5])],
    ["Șuturi", totals(past, m.home_id, m.away_id, "shots", [21.5, 24.5])],
  ] as const;
  const codes: Record<string, string> = {
    "Cornere": "corners", "Cartonașe": "cards", "Cartonașe gazde": "hcards", "Cartonașe oaspeți": "acards" };
  // toate pronosticurile posibile, cel mai mare procent primul
  const best = [
    ...(p && !p.lowData ? Object.keys(LABELS).map((k) => ({ pick: k, p: p[k as keyof typeof LABELS] })) : []),
    ...extra.flatMap(([title, lines]) => codes[title] && lines
      ? lines.map((x) => ({ pick: `${codes[title]}_${x.line}`, p: x.p })) : []),
  ].sort((a, b) => b.p - a.p)[0];

  return (
    <>
      <h1>{m.home_name} – {m.away_name}</h1>
      <div className="days">
        <TeamStar id={m.home_id} name={m.home_name} />
        <TeamStar id={m.away_id} name={m.away_name} />
      </div>
      <p>{dayKey(m.kickoff).split("-").reverse().join(".")}, {hour(m.kickoff)}
        {m.home_goals !== null && ` · ${m.home_goals}-${m.away_goals}`}</p>

      {isLive(m) && <p style={{ color: "var(--red)", fontWeight: 700, fontSize: 22 }}>
        {minute(m)} · {m.live_home}-{m.live_away}</p>}
      <LiveRefresh />

      <Standings m={m} />

      {best && <BestPick m={m} past={past} pick={best.pick} p={best.p} />}
      <Why first={best?.pick} home={m.home_name} away={m.away_name}
        goals={p && { p, muH: model.muH, muA: model.muA, attH: model.att[m.home_id], defH: model.def[m.home_id],
          attA: model.att[m.away_id], defA: model.def[m.away_id], n: Math.min(model.games[m.home_id], model.games[m.away_id]) }}
        lines={Object.fromEntries(extra.flatMap(([title, l]) => codes[title] && l ? l.map((x) => [`${codes[title]}_${x.line}`, x]) : []))} />

      <h2>Goluri și rezultat{p?.lowData ? " (puține date, orientativ)" : ""} <Ask to="ce-inseamna-70" /></h2>
      <div className="box">
        {p ? Object.entries(LABELS).map(([k, label]) => (
          <div className="row" key={k}>
            <span className="teams">{label}</span>
            <b>{p[k as keyof typeof LABELS]}%</b>
            {m.status === "NS" && <AddPick pick={{ fixture_id: m.id, pick: k, probability: p[k as keyof typeof LABELS],
              name: `${m.home_name} – ${m.away_name}`, kickoff: m.kickoff }} />}
          </div>
        ))
           : <Row a="Date insuficiente" b="" />}
      </div>

      {extra.map(([title, lines]) => (
        <section key={title}>
          <h2>{title}{(title === "Cornere" || title === "Cartonașe") && <> <Ask to="cornere-cartonase" /></>}</h2>
          <div className="box">
            {lines ? lines.map((x) => (
              <div className="row" key={x.line}>
                <span className="teams">Peste {x.line}</span>
                <b>{x.p}%</b>
                {m.status === "NS" && title !== "Șuturi" && <AddPick pick={{ fixture_id: m.id,
                  pick: `${codes[title]}_${x.line}`, probability: x.p,
                  name: `${m.home_name} – ${m.away_name}`, kickoff: m.kickoff }} />}
              </div>
            ))
                   : <Row a="Date insuficiente momentan" b="" />}
          </div>
        </section>
      ))}

      <MatchExtra m={m} />
      <TeamStats m={m} past={past} />

      {[[m.home_id, m.home_name], [m.away_id, m.away_name]].map(([team, name]) => (
        <section key={team}>
          <h2>Ultimele 5: {name} <Ask to="forma-5-meciuri" /></h2>
          <div className="box">
            {past.filter((x) => x.home_id === team || x.away_id === team).slice(0, 5).map((x) => (
              <Row key={x.id} a={`${x.home_name} – ${x.away_name}`} b={`${x.home_goals}-${x.away_goals}`} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
