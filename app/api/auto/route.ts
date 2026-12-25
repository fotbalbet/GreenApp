import { bestPicks } from "@/lib/best";

export const revalidate = 900;
export const maxDuration = 60;

export async function GET() {
  const best = await bestPicks();
  return Response.json(best.map(({ m, k, v }) => ({
    fixture_id: m.id, pick: k, probability: v,
    name: `${m.home_name} – ${m.away_name}`, kickoff: m.kickoff,
  })));
}
