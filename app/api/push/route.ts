import { admin, userId } from "@/lib/server";

export async function POST(req: Request) {
  const user = await userId(req);
  if (!user) return Response.json({ error: "Neautentificat" }, { status: 401 });
  const sub = await req.json();
  if (!String(sub?.endpoint).startsWith("https://")) return Response.json({ error: "Date greșite" }, { status: 400 });
  const r = await admin().from("push_subscriptions").upsert({ endpoint: sub.endpoint, user_id: user, sub });
  return Response.json({ ok: !r.error }, { status: r.error ? 500 : 200 });
}
