import { db, history } from "@/lib/db";
import { train, predict, totals, pickLabel, LABELS } from "@/lib/calcul";

export const revalidate = 86400; // recalculat o dată pe zi
export const maxDuration = 300;

const WEEKS = 8, WEEK = 7 * 864e5;
type Key = keyof typeof LABELS;
const WIN: Record<Key, (h: number, a: number) => boolean> = {
  home: (h, a) => h > a, draw: (h, a) => h === a, away: (h, a) => h < a,
  over15: (h, a) => h + a > 1, over25: (h, a) => h + a > 2, over35: (h, a) => h + a > 3,
  gg: (h, a) => h > 0 && a > 0,
};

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
        for (const [kind, lines] of [["corners", [8.5, 9.5, 10.5]], ["cards", [3.5, 4.5, 5.5]]] as const) {
          if (m["home_" + kind] === null) continue;
          for (const x of totals(prior, m.home_id, m.away_id, kind, [...lines]) ?? [])
            extra.push({ k: `${kind}_${x.line}`, p: x.p, ok: m["home_" + kind] + m["away_" + kind] > x.line });
        }
        const p = predict(model, m.home_id, m.away_id);
        if (!p || p.lowData) continue;
        matches.add(m.id);
        for (const k of Object.keys(LABELS) as Key[])
          rows.push({ k, p: p[k], ok: WIN[k](m.home_goals, m.away_goals) });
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
      <p>Test pe {matches.size} meciuri din ultimele {WEEKS} săptămâni. Cu cât „ieșite” e mai aproape de „estimat”, cu atât procentele sunt mai bune.</p>
      {table("După cât de mare a fost procentul",
        ([[50, 60], [60, 70], [70, 80], [80, 101]] as const).map(([a, b]) =>
          [b > 100 ? "80% și peste" : `${a}–${b}%`, rows.filter((r) => r.p >= a && r.p < b)]))}
      {table("După tipul de pronostic (doar cele de minimum 60%)",
        (Object.keys(LABELS) as Key[]).map((k) => [LABELS[k], rows.filter((r) => r.k === k && r.p >= 60)]))}
      {table("Cornere și cartonașe",
        ["corners_8.5", "corners_9.5", "corners_10.5", "cards_3.5", "cards_4.5", "cards_5.5"]
          .map((k) => [pickLabel(k), extra.filter((r) => r.k === k)]))}
    </>
  );
}
