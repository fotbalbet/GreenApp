import { admin, userId } from "@/lib/server";
import { another, publishToday, today } from "@/lib/story-server";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Știrea zilei, în fiecare dimineață: /api/stirea?key=SECRET   (&probe=1 = doar arată ce ar alege)
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, secret = process.env.SYNC_SECRET;
  if (!secret || q.get("key") !== secret) return Response.json({ error: "Acces interzis" }, { status: 401 });
  try {
    if (q.has("probe")) return Response.json((await today()).slice(0, 10).map((s) => ({ score: Math.round(s.score * 10) / 10, kind: s.kind, title: s.title, body: s.body })));
    return Response.json(await publishToday());
  } catch (e) { return Response.json({ error: (e as Error).message }, { status: 500 }); }
}

// „Altă știre”, doar pentru admin
export async function POST(req: Request) {
  const user = await userId(req);
  if (!user || !(await admin().from("admins").select("user_id").eq("user_id", user).maybeSingle()).data)
    return Response.json({ error: "Acces interzis" }, { status: 403 });
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return Response.json({ error: "Știre greșită" }, { status: 400 });
  try { return Response.json(await another(id)); }
  catch (e) { return Response.json({ error: (e as Error).message }, { status: 400 }); }
}
