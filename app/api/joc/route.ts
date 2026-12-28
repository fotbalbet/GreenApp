import { admin, userId } from "@/lib/server";
import { dayKey } from "@/lib/db";
import { PER_DAY, playable } from "@/lib/game";
import { fillGame, gameRow } from "@/lib/game-server";

export const maxDuration = 60;
const no = (error: string, status = 400) => Response.json({ error }, { status });

// doar pentru admin: {auto:true} alege meciurile, {add, remove} schimbă unul
export async function POST(req: Request) {
  const user = await userId(req), db = admin();
  if (!user || !(await db.from("admins").select("user_id").eq("user_id", user).maybeSingle()).data) return no("Acces interzis", 403);
  const { auto, add, remove } = await req.json().catch(() => ({}));
  if (auto) {
    try { return Response.json({ added: await fillGame() }); } catch (e) { return no((e as Error).message, 500); }
  }
  if (!Number.isInteger(add)) return no("Alege un meci.");
  const m = (await db.from("fixtures").select("id, kickoff, status, pred").eq("id", add).maybeSingle()).data;
  if (!m || !playable(m)) return no("Meciul a început sau nu are procente.");
  const day = dayKey(m.kickoff);
  const old = await db.from("game_matches").select("fixture_id, day, fixtures(kickoff)").eq("day", day);
  if (old.error) return no(old.error.message, 500);
  const list = old.data as any[];
  if (list.some((g) => g.fixture_id === add)) return no("Meciul e deja în joc.");
  const out = list.find((g) => g.fixture_id === remove);
  if (remove && !out) return no("Meciul de schimbat nu mai e în joc.");
  if (out && Date.parse(out.fixtures.kickoff) <= Date.now()) return no("Meciul a început, nu se mai poate schimba.");
  if (!out && list.length >= PER_DAY) return no(`Sunt deja ${PER_DAY} meciuri.`);
  // întâi îl punem pe cel nou, ca o eroare să nu lase ziua cu un meci lipsă
  const put = await db.from("game_matches").insert(gameRow(m, day));
  if (put.error) return no(put.error.message, 500);
  if (out) {
    const del = await db.from("game_matches").delete().eq("fixture_id", remove);
    if (del.error) return no(del.error.message, 500);
  }
  return Response.json({ ok: true });
}
