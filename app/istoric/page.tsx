import { admin } from "@/lib/server";
import { itemResult } from "@/lib/result";
import { pickLabel, CODES } from "@/lib/calcul";
import { dayKey } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function History() {
  const { data, error } = await admin().from("admin_picks").select("*, fixtures(*)")
    .order("created_at", { ascending: false }).limit(1000);
  if (error) return <p>Eroare: {error.message}</p>;
  const rows = data.map((x) => {
    const coded = CODES.includes(x.pick);
    const auto = coded ? itemResult({ pick: x.pick, fixtures: x.fixtures }) : null;
    return { ...x, r: x.result === "void" ? "void" : coded ? (auto === null ? "open" : auto ? "won" : "lost") : x.result ?? "open" };
  });

  return (
    <>
      <p><small>Pronosticurile publicate nu pot fi modificate din site. Se numără și pierderile.</small></p>
      {(["macheta", "live"] as const).map((s) => {
        const all = rows.filter((x) => x.section === s);
        const done = all.filter((x) => x.r === "won" || x.r === "lost");
        const won = done.filter((x) => x.r === "won").length;
        const priced = done.filter((x) => x.odds);
        const profit = priced.reduce((a, x) => a + (x.r === "won" ? x.odds - 1 : -1), 0);
        const waiting = all.filter((x) => x.r === "open" && Date.now() - Date.parse(x.fixtures.kickoff) > 3 * 36e5).length;
        return (
          <section key={s}>
            <h2>{s === "macheta" ? "⭐ Macheta" : "🔴 Live"}</h2>
            <div className="box">
              <div className="row"><span>Corecte / greșite</span><b>{won} / {done.length - won}</b></div>
              <div className="row"><span>Rată de reușită</span><b>{done.length ? Math.round(won / done.length * 100) + "%" : "–"}</b></div>
              <div className="row"><span>ROI la miză egală ({priced.length} cu cotă)</span>
                <b>{priced.length ? (profit / priced.length * 100).toFixed(1) + "%" : "–"}</b></div>
              <div className="row"><span>Meciuri trecute fără rezultat</span><b>{waiting}</b></div>
              {done.slice(0, 30).map((x) => (
                <div className="row" key={x.id}>
                  <span className="teams"><small>{dayKey(x.fixtures.kickoff).split("-").reverse().join(".")}</small><br />
                    {x.fixtures.home_name} – {x.fixtures.away_name}<br />
                    <small>{pickLabel(x.pick)}{x.odds ? ` @ ${x.odds}` : ""}</small></span>
                  <span>{x.r === "won" ? "✅" : "❌"}</span>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}
