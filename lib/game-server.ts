import { admin, push, wants } from "@/lib/server";
import { dayKey } from "@/lib/db";
import { addDays, bestScore, monday, pickFive, type Table } from "@/lib/game";

const must = <T,>(r: { data: T; error: { message: string } | null }) => {
  if (r.error) throw new Error(r.error.message);
  return r.data;
};
export const gameRow = (m: any, day: string) => {
  const [app_home, app_away] = bestScore(m.pred.lh, m.pred.la);
  return { fixture_id: m.id, day, app_home, app_away };
};

// alege meciurile de azi și de mâine, doar dacă ziua nu are încă niciunul (nu strică ce a schimbat adminul)
export async function fillGame() {
  const db = admin(), today = dayKey(Date.now());
  let added = 0;
  for (const day of [today, addDays(today, 1)]) {
    if (must(await db.from("game_matches").select("fixture_id").eq("day", day).limit(1))?.length) continue;
    const start = Date.parse(day + "T00:00:00Z");
    const list = must(await db.from("fixtures").select("id, league_id, kickoff, status, home_id, away_id, pred")
      .gte("kickoff", new Date(start - 4 * 36e5).toISOString()).lt("kickoff", new Date(start + 864e5).toISOString())
      .not("pred", "is", null).limit(1000)) ?? [];
    const rows = pickFive(list.filter((m) => dayKey(m.kickoff) === day)).map((m) => gameRow(m, day));
    if (rows.length) must(await db.from("game_matches").upsert(rows, { onConflict: "fixture_id", ignoreDuplicates: true }));
    added += rows.length;
  }
  return added;
}

// o singură amintire pe zi, cu o oră înainte de primul meci, doar celor care joacă și nu au terminat
export async function remindGame() {
  const db = admin(), today = dayKey(Date.now()), key = Number(today.replaceAll("-", ""));
  const games = (must(await db.from("game_matches").select("fixture_id, fixtures(kickoff, status)").eq("day", today)) ?? []) as any[];
  const open = games.filter((g) => ["NS", "TBD"].includes(g.fixtures.status) && Date.parse(g.fixtures.kickoff) > Date.now() + 5 * 6e4);
  if (!open.length || Math.min(...open.map((g) => Date.parse(g.fixtures.kickoff))) > Date.now() + 65 * 6e4) return 0;
  if (!must(await db.from("push_log").update({ value: key }).eq("key", "game").lt("value", key).select("key"))?.length) return 0;
  const ids = open.map((g) => g.fixture_id as number);
  const recent = must(await db.from("game_picks").select("user_id, fixture_id, updated_at")
    .gt("updated_at", new Date(Date.now() - 14 * 864e5).toISOString()).order("updated_at", { ascending: false }).limit(1000)) ?? [];
  const missing = (user: string) => ids.filter((id) => !recent.some((p) => p.user_id === user && p.fixture_id === id)).length;
  const players = new Set(recent.map((p) => p.user_id as string)), ok = await wants("game");
  let sent = 0;
  for (const user of players) {
    const n = missing(user);
    if (n && ok(user)) sent += await push(user, "🎯 Nu uita de pronosticuri", `${n === 1 ? "Un meci așteaptă" : `${n} meciuri așteaptă`} scorul tău. Primul începe curând.`, "/joc", "joc");
  }
  return sent;
}

// lunea dimineața: pe ce loc ai terminat săptămâna
export async function weekResult() {
  const today = dayKey(Date.now());
  if (monday(today) !== today) return 0;
  const table: Table[] = must(await admin().rpc("game_table", { p_week: addDays(today, -7) })) ?? [];
  const app = table.find((x) => !x.user_id), ok = await wants("game");
  let sent = 0;
  for (const x of table) if (x.user_id && x.played && ok(x.user_id)) {
    const vs = !app ? "" : x.points > app.points ? " Ai bătut GreenApp! 💪" : x.points === app.points ? " Egal cu GreenApp." : ` GreenApp a făcut ${app.points}.`;
    sent += await push(x.user_id, `🏆 Locul ${x.place} săptămâna trecută`, `Ai strâns ${x.points} ${x.points === 1 ? "punct" : "puncte"}.${vs} Clasamentul a pornit de la zero.`, "/joc?t=clasament", "joc");
  }
  return sent;
}
