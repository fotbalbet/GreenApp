import Link from "next/link";
import { notFound } from "next/navigation";
import { db, history, dayKey, hour } from "@/lib/db";
import { TeamStar } from "@/components/fav";
import TeamStats from "@/components/TeamStats";
import LiveRefresh from "@/components/LiveRefresh";
import LiveStats from "@/components/LiveStats";
import LiveOdds from "@/components/LiveOdds";
import { freshStats, finalStats } from "@/lib/live-stats";
import { isLive, minute } from "@/lib/live";
import FaceToFace from "@/components/FaceToFace";
import Standings from "@/components/Standings";
import MatchExtra from "@/components/MatchExtra";
import BestPick, { bestThree } from "@/components/BestPick";
import Jump from "@/components/Jump";
import AddPick from "@/components/AddPick";
import BuilderBar from "@/components/BuilderBar";
import Combos from "@/components/Combos";
import GoalRanges from "@/components/GoalRanges";
import Why from "@/components/Why";
import Ask from "@/components/Ask";
import type { Slug } from "@/lib/lessons";
import { itemResult } from "@/lib/result";
import { offLabel } from "@/lib/live";
import { train, predict, totals, teamCards, shotLines, cornerLines, halfCorners, pickPct, UNDER, LABELS } from "@/lib/calcul";

export const dynamic = "force-dynamic";

const Row = ({ a, b }: { a: string; b: string }) => (
  <div className="row"><span>{a}</span><b>{b}</b></div>
);

// ordinea pronosticurilor: rezultat, șansă dublă, marchează echipele, ambele marchează, apoi golurile
const GROUPS: [string, (keyof typeof LABELS)[], Slug?][] = [
  ["Rezultat final", ["home", "draw", "away"], "ce-inseamna-70"],
  ["Șansă dublă", ["dc1x", "dcx2", "dc12"]],
  ["Marchează echipele", ["homescores", "awayscores", "home2", "away2"]],
  ["Ambele marchează", ["gg", "ggor25", "ggand25"], "intervale-goluri"],
];

export default async function Match({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const { data: m } = await db().from("fixtures").select("*").eq("id", id).maybeSingle();
  if (!m) notFound();
  const on = isLive(m);
  const [all, now] = await Promise.all([history(m.league_id), on ? freshStats(m) : finalStats(m)]);
  // doar meciuri de dinaintea acestuia
  const past = all.filter((x) => x.kickoff < m.kickoff);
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
  const shots = ([["shots", "Șuturi"], ["sot", "Șuturi pe poartă"], ["fouls", "Faulturi"]] as const).map(([kind, title]) => {
    const x = shotLines(past, m.home_id, m.away_id, kind);
    return { kind, title, groups: x && ([["", "Total", x.total], ["h", m.home_name, x.home], ["a", m.away_name, x.away]] as const) };
  });
  const tc = cornerLines(past, m.home_id, m.away_id);
  const teamCorners = { kind: "corners", title: "Cornere pe echipe", groups: tc && ([["h", m.home_name, tc.home], ["a", m.away_name, tc.away]] as const) };
  // cornere pe reprize
  const halves = (["ht", "h2"] as const).flatMap((k) => {
    const x = halfCorners(past, m.home_id, m.away_id, k), when = k === "ht" ? "Prima repriză" : "A doua repriză";
    return x ? [[k, when, x.total], [`h${k}`, `${when}, ${m.home_name}`, x.home], [`a${k}`, `${when}, ${m.away_name}`, x.away]] as const : [];
  });
  const halfCorner = { kind: "corners", title: "Cornere pe reprize", groups: halves.length ? halves : null };
  const folds = [teamCorners, halfCorner, ...shots];
  // toate pronosticurile posibile, cel mai mare procent primul (fără șuturi: pragurile lor mici ar fi mereu primele)
  const best = bestThree([
    ...(p && !p.lowData ? Object.keys(LABELS).map((k) => ({ pick: k, p: p[k as keyof typeof LABELS] })) : []),
    ...extra.flatMap(([title, lines]) => codes[title] && lines
      ? lines.map((x) => ({ pick: `${codes[title]}_${x.line}`, p: x.p })) : []),
  ]);

  // după meci: ce a ieșit și ce nu
  const mark = (pick: string) => {
    const r = itemResult({ pick, fixtures: m });
    return r === null ? "" : r ? " ✅" : " ❌";
  };

  const plus = (pick: string, probability: number) => m.status === "NS" && <AddPick pick={{ fixture_id: m.id, pick, probability,
    name: `${m.home_name} – ${m.away_name}`, kickoff: m.kickoff }} />;
  const pickRow = (pick: string, label: string, v: number) => (
    <div className="row" key={pick}><span className="teams">{label}</span><b>{v}%{mark(pick)}</b>{plus(pick, v)}</div>
  );
  // cornere și cartonașe: totalul, apoi pe echipă
  const section = (title: string, parts: [string, string][]) => {
    const rows = parts.flatMap(([key, team]) => (extra.find(([t]) => t === key)![1] ?? []).map((x) => pickRow(`${codes[key]}_${x.line}`, `Peste ${x.line}${team}`, x.p)));
    return <section><h2 id={title === "Cornere" ? "s-cornere" : "s-cartonase"}>{title} <Ask to="cornere-cartonase" /></h2>
      <div className="box">{rows.length ? rows : <Row a="Date insuficiente momentan" b="" />}</div></section>;
  };
  const fold = ({ kind, title, groups }: (typeof folds)[number]) => (
    <details className="fold" key={title}>
      <summary><span><b>{title}</b><small>{!groups ? "Date insuficiente momentan" : title === halfCorner.title ? `Prima cam ${groups[0][2][0].avg.toFixed(1)}, a doua cam ${groups[3][2][0].avg.toFixed(1)}`
        : kind === "corners" ? `Gazdele cam ${groups[0][2][0].avg.toFixed(1)}, oaspeții cam ${groups[1][2][0].avg.toFixed(1)}`
        : `Ne așteptăm la cam ${groups[0][2][0].avg.toFixed(1)} în total`}</small></span></summary>
      {groups?.map(([side, name, lines]) => (
        <section key={side}>
          <h3>{name}{side && `, cam ${lines[0].avg.toFixed(1)}`}</h3>
          {lines.map((x) => pickRow(`${side}${kind}_${x.line}`, `Peste ${x.line}`, x.p))}
        </section>
      ))}
      {groups && <small className="hint" style={{ padding: "0 12px 12px" }}>{title === halfCorner.title ? "Rezultatul apare la câteva minute sau ore după meci, când primim cifrele de la pauză." : kind === "corners" ? "Contează cornerele executate în tot meciul." : `Agențiile pot număra ${kind === "fouls" ? "faulturile" : "șuturile"} puțin diferit.`}</small>}
    </details>
  );

  return (
    <>
      {/* la deschidere, Next derulează până la primul element al paginii: acesta e deja sus, deci titlul rămâne vizibil */}
      <div className="jump-top" />
      <Jump items={[...(p ? [["s-rezultat", "Rezultat"], ["s-marcheaza", "Marchează"], ["s-goluri", "Goluri"]] as [string, string][] : []),
        ["s-cornere", "Cornere"], ["s-cartonase", "Cartonașe"], ["s-suturi", "Șuturi"], ["s-statistici", "Statistici"]]} />
      <div className="versus">
        <TeamStar id={m.home_id} name={m.home_name} href={`/echipa/${m.home_id}?liga=${m.league_id}`} />
        <h1><Link href={`/echipa/${m.home_id}?liga=${m.league_id}`}>{m.home_name}</Link>&nbsp;– <Link href={`/echipa/${m.away_id}?liga=${m.league_id}`}>{m.away_name}</Link></h1>
        <TeamStar id={m.away_id} name={m.away_name} href={`/echipa/${m.away_id}?liga=${m.league_id}`} />
      </div>
      <p className="when">{dayKey(m.kickoff).split("-").reverse().join(".")}, {hour(m.kickoff)}
        {m.home_goals !== null && ` · ${m.home_goals}-${m.away_goals}`}</p>

      {on && <p className="when" style={{ color: "var(--red)", fontWeight: 700, fontSize: 22 }}>
        {minute(m)} · {m.live_home}-{m.live_away}</p>}
      {offLabel(m) && <p className="when"><b>{offLabel(m)}.</b> {m.status === "PST" ? "Se rejoacă la o dată nouă. Procentele de mai jos sunt orientative." : m.status === "CANC" ? "Meciul nu se mai joacă." : "Meciul a fost întrerupt."}</p>}
      <LiveRefresh />
      {(now || (on && m.pred?.lh)) && <>
        <h2>{on ? "Statistici live" : "Statisticile meciului"}</h2>
        <div className="box">
          <LiveStats stats={now} home={m.home_name} away={m.away_name} />
          {on && <LiveOdds m={{ ...m, live_stats: now }} home={m.home_name} away={m.away_name} />}
        </div>
        {on && <small className="hint">Cifrele se actualizează cam la un minut.</small>}
      </>}

      <Standings m={m} />
      <FaceToFace m={m} past={past} />

      {best.length > 0 && <BestPick m={m} past={past} picks={best} />}
      <Why first={best[0]?.pick} home={m.home_name} away={m.away_name}
        goals={p && { p, muH: model.muH, muA: model.muA, attH: model.att[m.home_id], defH: model.def[m.home_id],
          attA: model.att[m.away_id], defA: model.def[m.away_id], n: Math.min(model.games[m.home_id], model.games[m.away_id]) }}
        lines={Object.fromEntries([...extra.flatMap(([title, l]) => l ? l.map((x) => [`${codes[title]}_${x.line}`, x]) : []),
          ...folds.flatMap((s) => s.groups ? s.groups.flatMap(([side, , l]) => l.map((x) => [`${side}${s.kind}_${x.line}`, x])) : [])])} />

      {!p && <><h2>Goluri și rezultat</h2><div className="box"><Row a="Date insuficiente" b="" /></div></>}
      {p && <>
        {p.lowData && <p className="hint">Puține date la aceste echipe: procentele de goluri și rezultat sunt orientative.</p>}
        {GROUPS.map(([title, keys, ask]) => (
          <section key={title}>
            <h2 id={{ "Rezultat final": "s-rezultat", "Marchează echipele": "s-marcheaza" }[title]}>{title}{ask && <> <Ask to={ask} /></>}</h2>
            <div className="box">{keys.map((k) => pickRow(k, LABELS[k], p[k]))}</div>
          </section>
        ))}
        <h2 id="s-goluri">Total goluri</h2>
        <div className="box">
          {UNDER.map((l) => (
            <div className="ou" key={l}>
              <b>{l}</b>
              {[["Peste", l === 4.5 ? "goals_4.5" : `over${l * 10}`], ["Sub", `ugoals_${l}`]].map(([word, k]) => { const v = pickPct(p, k)!; return (
                <span key={k}><span><small>{word}</small>{v}%{mark(k)}</span>{plus(k, v)}</span>
              ); })}
            </div>
          ))}
        </div>
        <h2>Goluri în prima repriză <Ask to="prima-repriza" /></h2>
        <div className="box">{(["ht_0.5", "ht_1.5", "ht_2.5"] as const).map((k) => pickRow(k, `Peste ${k.slice(3)}`, p[k]))}</div>
        <GoalRanges m={{ id: m.id, status: m.status, kickoff: m.kickoff, home_name: m.home_name, away_name: m.away_name,
          home_goals: m.home_goals, away_goals: m.away_goals, home_ht: m.home_ht, away_ht: m.away_ht }} p={{ lh: p.lh, la: p.la }} />
        <Combos m={{ id: m.id, status: m.status, kickoff: m.kickoff, home_name: m.home_name, away_name: m.away_name,
          home_goals: m.home_goals, away_goals: m.away_goals }} p={{ lh: p.lh, la: p.la }} />
      </>}

      {section("Cornere", [["Cornere", ""]])}
      {fold(teamCorners)}
      {fold(halfCorner)}
      {section("Cartonașe", [["Cartonașe", ""], ["Cartonașe gazde", ` ${m.home_name}`], ["Cartonașe oaspeți", ` ${m.away_name}`]])}
      <h2 id="s-suturi">Șuturi și faulturi</h2>
      {shots.map(fold)}

      <div id="s-statistici" />
      <MatchExtra m={m} />
      <TeamStats m={m} past={past} />
      {m.status === "NS" && <BuilderBar id={m.id} means={p && { lh: p.lh, la: p.la }} />}
    </>
  );
}
