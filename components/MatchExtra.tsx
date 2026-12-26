import { admin } from "@/lib/server";
import { api } from "@/lib/api-football";

export default async function MatchExtra({ m }: { m: any }) {
  const db = admin();
  let extra = m.extra;
  const left = Date.parse(m.kickoff) - Date.now();
  // se cere de la API doar aproape de meci, apoi se păstrează în baza de date
  const maxAge = left < 75 * 6e4 ? 15 * 6e4 : 3 * 36e5;
  if (m.status === "NS" && left < 2 * 864e5 && Date.now() - Date.parse(m.extra_at ?? "1970-01-01") > maxAge) {
    try {
      const [injuries, lineups] = await Promise.all([
        api(`/injuries?fixture=${m.id}`), api(`/fixtures/lineups?fixture=${m.id}`)]);
      extra = {
        injuries: injuries.map((x) => ({ team: x.team.id, name: x.player.name, reason: x.player.reason })),
        lineups: lineups.map((x) => ({ team: x.team.id, formation: x.formation,
          players: x.startXI.map((p: any) => p.player.name) })),
      };
      await db.from("fixtures").update({ extra, extra_at: new Date().toISOString() }).eq("id", m.id);
    } catch {}
  }
  let cards: number[] = [];
  if (m.referee) {
    const r = await db.from("fixtures").select("home_cards, away_cards").eq("referee", m.referee)
      .not("home_cards", "is", null).neq("id", m.id).order("kickoff", { ascending: false }).limit(30);
    cards = (r.data ?? []).map((x) => x.home_cards + x.away_cards);
  }

  return (
    <>
      {m.referee && <>
        <h2>Arbitru: {m.referee}</h2>
        <div className="box"><div className="row"><span>Cartonașe pe meci ({cards.length} meciuri)</span>
          <b>{cards.length >= 3 ? (cards.reduce((a, b) => a + b, 0) / cards.length).toFixed(1) : "date puține"}</b></div></div>
      </>}
      {[[m.home_id, m.home_name], [m.away_id, m.away_name]].map(([id, name]) => {
        const out = extra?.injuries?.filter((x: any) => x.team === id) ?? [];
        const xi = extra?.lineups?.find((x: any) => x.team === id);
        if (!out.length && !xi) return null;
        return (
          <section key={id}>
            <h2>{name}: absențe și echipa de start</h2>
            <div className="box">
              {out.map((x: any) => <div className="row" key={x.name}><span>🚑 {x.name}</span><small>{x.reason}</small></div>)}
              {xi && <div className="row"><span><b>{xi.formation}</b> · {xi.players.join(", ")}</span></div>}
            </div>
          </section>
        );
      })}
    </>
  );
}
