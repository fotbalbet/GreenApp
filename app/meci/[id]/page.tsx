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
import GoalRanges from "@/components/GoalRanges";
import Why from "@/components/Why";
import Ask from "@/components/Ask";
import { itemResult } from "@/lib/result";
import { train, predict, totals, teamCards, shotLines, cornerLines, LABELS } from "@/lib/calcul";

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
  ] as const;
  const codes: Record<string, string> = {
    "Cornere": "corners", "Cartonașe": "cards", "Cartonașe gazde": "hcards", "Cartonașe oaspeți": "acards" };
  const shots = ([["shots", "Șuturi"], ["sot", "Șuturi pe poartă"]] as const).map(([kind, title]) => {
    const x = shotLines(past, m.home_id, m.away_id, kind);
    return { kind, title, groups: x && ([["", "Total", x.total], ["h", m.home_name, x.home], ["a", m.away_name, x.away]] as const) };
  });
  const tc = cornerLines(past, m.home_id, m.away_id);
  const folds = [{ kind: "corners", title: "Cornere pe echipe", groups: tc && ([["h", m.home_name, tc.home], ["a", m.away_name, tc.away]] as const) }, ...shots];
  // toate pronosticurile posibile, cel mai mare procent primul (fără șuturi: pragurile lor mici ar fi mereu primele)
  const best = [
    ...(p && !p.lowData ? Object.keys(LABELS).map((k) => ({ pick: k, p: p[k as keyof typeof LABELS] })) : []),
    ...extra.flatMap(([title, lines]) => codes[title] && lines
      ? lines.map((x) => ({ pick: `${codes[title]}_${x.line}`, p: x.p })) : []),
  ].sort((a, b) => b.p - a.p)[0];

  // după meci: ce a ieșit și ce nu
  const mark = (pick: string) => {
    const r = itemResult({ pick, fixtures: m });
    return r === null ? "" : r ? " ✅" : " ❌";
  };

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
        lines={Object.fromEntries([...extra.flatMap(([title, l]) => l ? l.map((x) => [`${codes[title]}_${x.line}`, x]) : []),
          ...folds.flatMap((s) => s.groups ? s.groups.flatMap(([side, , l]) => l.map((x) => [`${side}${s.kind}_${x.line}`, x])) : [])])} />

      <h2>Goluri și rezultat{p?.lowData ? " (puține date, orientativ)" : ""} <Ask to="ce-inseamna-70" /></h2>
      <div className="box">
        {p ? Object.entries(LABELS).map(([k, label]) => (
          <div className="row" key={k}>
            <span className="teams">{label}</span>
            <b>{p[k as keyof typeof LABELS]}%{mark(k)}</b>
            {m.status === "NS" && <AddPick pick={{ fixture_id: m.id, pick: k, probability: p[k as keyof typeof LABELS],
              name: `${m.home_name} – ${m.away_name}`, kickoff: m.kickoff }} />}
          </div>
        ))
           : <Row a="Date insuficiente" b="" />}
      </div>

      {p && <GoalRanges m={{ id: m.id, status: m.status, kickoff: m.kickoff, home_name: m.home_name, away_name: m.away_name,
        home_goals: m.home_goals, away_goals: m.away_goals, home_ht: m.home_ht, away_ht: m.away_ht }} p={{ lh: p.lh, la: p.la }} />}

      {extra.map(([title, lines]) => (
        <section key={title}>
          <h2>{title}{(title === "Cornere" || title === "Cartonașe") && <> <Ask to="cornere-cartonase" /></>}</h2>
          <div className="box">
            {lines ? lines.map((x) => (
              <div className="row" key={x.line}>
                <span className="teams">Peste {x.line}</span>
                <b>{x.p}%{mark(`${codes[title]}_${x.line}`)}</b>
                {m.status === "NS" && <AddPick pick={{ fixture_id: m.id,
                  pick: `${codes[title]}_${x.line}`, probability: x.p,
                  name: `${m.home_name} – ${m.away_name}`, kickoff: m.kickoff }} />}
              </div>
            ))
                   : <Row a="Date insuficiente momentan" b="" />}
          </div>
        </section>
      ))}

      {folds.map(({ kind, title, groups }) => (
        <details className="fold" key={kind}>
          <summary><span><b>{title}</b><small>{!groups ? "Date insuficiente momentan" : kind === "corners" ? `Gazdele cam ${groups[0][2][0].avg.toFixed(1)}, oaspeții cam ${groups[1][2][0].avg.toFixed(1)}`
            : `Ne așteptăm la cam ${groups[0][2][0].avg.toFixed(1)} în total`}</small></span></summary>
          {groups?.map(([side, name, lines]) => (
            <section key={side}>
              <h3>{name}{side && `, cam ${lines[0].avg.toFixed(1)}`}</h3>
              {lines.map((x) => (
                <div className="row" key={x.line}>
                  <span className="teams">Peste {x.line}</span>
                  <b>{x.p}%{mark(`${side}${kind}_${x.line}`)}</b>
                  {m.status === "NS" && <AddPick pick={{ fixture_id: m.id, pick: `${side}${kind}_${x.line}`, probability: x.p,
                    name: `${m.home_name} – ${m.away_name}`, kickoff: m.kickoff }} />}
                </div>
              ))}
            </section>
          ))}
          {groups && <small className="hint" style={{ padding: "0 12px 12px" }}>{kind === "corners" ? "Contează cornerele executate în tot meciul." : "Agențiile pot număra șuturile puțin diferit."}</small>}
        </details>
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
