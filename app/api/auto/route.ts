import { bestPicks } from "@/lib/best";

export const dynamic = "force-dynamic";
const HOURS = [0, 48, 72, 168]; // 0 = doar azi

export async function GET(req: Request) {
  const h = Number(new URL(req.url).searchParams.get("h") ?? 48);
  const best = await bestPicks(HOURS.includes(h) ? h : 48);
  return Response.json(best.map(({ m, k, v }) => ({
    fixture_id: m.id, pick: k, probability: v,
    name: `${m.home_name} – ${m.away_name}`, kickoff: m.kickoff,
  })));
}
