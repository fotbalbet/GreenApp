import Ask from "@/components/Ask";
import { itemResult } from "@/lib/result";
import { db, history } from "@/lib/db";
import { train, predict, totals, teamCards, shotLines, cornerLines, pickLabel, LABELS } from "@/lib/calcul";

export const revalidate = 86400; // recalculat o dată pe zi
export const maxDuration = 300;

const WEEKS = 8, WEEK = 7 * 864e5;
type Key = keyof typeof LABELS;
export default async function Accuracy() {
  const { data: leagues } = await db().from("leagues").select("id");
  const rows: { k: Key; p: number; ok: boolean }[] = [];
  const matches = new Set<number>();
  const extra: { k: string; p: number; ok: boolean }[] = [];

  await Promise.all((leagues ?? []).map(async (l) => {
    const all = await history(l.id);
    for (let w = WEEKS; w > 0; w--) {
      const from = Date.now() - w * WEEK;
      const test = all.filter((m) => Date.parse(m.kickoff) >= from && Date.parse(m.kickoff) < from + WEEK);
      if (!test.length) continue;
      // modelul vede doar meciurile de dinaintea săptămânii testate
      const prior = all.filter((m) => Date.parse(m.kickoff) < from);
      const model = train(prior, from);
      for (const m of test) {
        if (m.home_cards !== null) {
          for (const [k, team, opp, side, got] of [["hcards_1.5", m.home_id, m.away_id, "home", m.home_cards],
            ["acards_1.5", m.away_id, m.home_id, "away", m.away_cards]] as const) {
            const x = teamCards(prior, team, opp, side, [1.5]);
            if (x) extra.push({ k, p: x[0].p, ok: got > 1.5 });
          }
        }
        for (const [kind, lines] of [["corners", [7.5, 8.5, 9.5, 10.5]], ["cards", [3.5, 4.5, 5.5]]] as const) {
          if (m["home_" + kind] === null) continue;
          for (const x of totals(prior, m.home_id, m.away_id, kind, [...lines]) ?? [])
            extra.push({ k: `${kind}_${x.line}`, p: x.p, ok: m["home_" + kind] + m["away_" + kind] > x.line });
        }
        for (const kind of ["shots", "sot", "fouls"] as const) {
          if (m["home_" + kind] == null || (kind !== "fouls" && m.home_shots + m.away_shots === 0)) continue;
          const x = shotLines(prior, m.home_id, m.away_id, kind);
          for (const [side, v] of [["", "total"], ["h", "home"], ["a", "away"]] as const)
            for (const l of x?.[v] ?? []) extra.push({ k: `${side}${kind}_${l.line}`, p: l.p,
              ok: (v === "total" ? m["home_" + kind] + m["away_" + kind] : m[`${v}_${kind}`]) > l.line });
        }
        if (m.home_corners !== null) {
          const x = cornerLines(prior, m.home_id, m.away_id);
          for (const [side, v] of [["h", "home"], ["a", "away"]] as const)
            for (const l of x?.[v] ?? []) extra.push({ k: `${side}corners_${l.line}`, p: l.p, ok: m[`${v}_corners`] > l.line });
        }
        const p = predict(model, m.home_id, m.away_id);
        if (!p || p.lowData) continue;
        matches.add(m.id);
        for (const k of Object.keys(LABELS) as Key[])
{
          const ok = itemResult({ pick: k, fixtures: m }); // null = nu știm scorul la pauză
          if (ok !== null) rows.push({ k, p: p[k], ok });
        }
      }
    }
  }));

  const table = (title: string, groups: [string, { p: number; ok: boolean }[]][]) => (
    <>
      <h2>{title}</h2>
      <div className="box">
        {groups.map(([name, g]) => (
          <div className="row" key={name}>
            <span className="teams">{name}<br /><small>{g.length} pronosticuri</small></span>
            <span style={{ textAlign: "right" }}>
              <b>{g.length ? ((g.filter((r) => r.ok).length / g.length) * 100).toFixed(1) + "% ieșite" : "–"}</b><br />
              <small>{g.length ? "estimat " + (g.reduce((s, r) => s + r.p, 0) / g.length).toFixed(1) + "%" : ""}</small>
            </span>
          </div>
        ))}
      </div>
    </>
  );

  return (
    <>
      <p>Test pe {matches.size} meciuri din ultimele {WEEKS} săptămâni. Cu cât „ieșite” e mai aproape de „estimat”, cu atât procentele sunt mai bune. <Ask to="cum-citesti-acuratetea" /></p>
      {table("După cât de mare a fost procentul",
        ([[50, 60], [60, 70], [70, 80], [80, 101]] as const).map(([a, b]) =>
          [b > 100 ? "80% și peste" : `${a}–${b}%`, rows.filter((r) => r.p >= a && r.p < b)]))}
      {table("După tipul de pronostic (doar cele de minimum 60%)",
        (Object.keys(LABELS) as Key[]).map((k) => [LABELS[k], rows.filter((r) => r.k === k && r.p >= 60)]))}
      {table("Cornere și cartonașe",
        ["corners_7.5", "corners_8.5", "corners_9.5", "corners_10.5", "hcorners_3.5", "hcorners_5.5", "acorners_2.5", "acorners_4.5", "cards_3.5", "cards_4.5", "cards_5.5", "hcards_1.5", "acards_1.5"]
          .map((k) => [pickLabel(k), extra.filter((r) => r.k === k)]))}
      {table("Șuturi, șuturi pe poartă și faulturi",
        ["shots_21.5", "shots_25.5", "shots_29.5", "hshots_11.5", "hshots_15.5", "ashots_9.5", "ashots_13.5",
          "sot_7.5", "sot_9.5", "hsot_3.5", "hsot_5.5", "asot_2.5", "asot_4.5",
          "fouls_20.5", "fouls_24.5", "fouls_28.5", "hfouls_9.5", "hfouls_12.5", "afouls_9.5", "afouls_12.5"]
          .map((k) => [pickLabel(k), extra.filter((r) => r.k === k)] as [string, typeof extra]).filter(([, g]) => g.length))}
    </>
  );
}
