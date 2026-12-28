import { admin, push, wants } from "@/lib/server";
import { dayKey } from "@/lib/db";
import { summary, tally } from "@/lib/summary";
import { weekResult } from "@/lib/game-server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.SYNC_SECRET;
  if (!secret || new URL(req.url).searchParams.get("key") !== secret)
    return Response.json({ error: "Acces interzis" }, { status: 401 });
  const db = admin();
  try { await weekResult(); } catch (e) { console.error("săptămâna jocului", e); }
  const { data } = await db.from("fixtures").select("*").gt("kickoff", new Date().toISOString())
    .lt("kickoff", new Date(Date.now() + 864e5).toISOString()).limit(1000);
  const today = (data ?? []).filter((m) => dayKey(m.kickoff) === dayKey(Date.now()));
  if (!today.length) return Response.json({ sent: 0 });

  // rezultatul de ieri, bun sau rău; dacă nu merge, trimitem doar meciurile de azi
  const y = await summary(dayKey(Date.now() - 864e5)).then((s) => tally(s.top)).catch(() => null);
  const yesterday = y?.done ? ` Ieri, din Top 15 au ieșit ${y.won} din ${y.done}.` : "";

  const subs = await db.from("push_subscriptions").select("user_id");
  const favs = await db.from("favorites").select("user_id, teams");
  const ok = await wants("daily");
  for (const user of new Set((subs.data ?? []).map((s) => s.user_id))) {
    if (!ok(user)) continue;
    const teams: number[] = favs.data?.find((f) => f.user_id === user)?.teams ?? [];
    const mine = today.filter((m) => teams.includes(m.home_id) || teams.includes(m.away_id));
    await push(user, "GreenApp: azi", mine.length
      ? "Favoritele tale: " + mine.slice(0, 3).map((m) => `${m.home_name} – ${m.away_name}`).join(", ") + "." + yesterday
      : `${today.length} meciuri. Vezi procentele zilei.${yesterday}`, mine.length ? "/" : "/top");
  }
  return Response.json({ matches: today.length });
}
