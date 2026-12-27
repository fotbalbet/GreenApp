import { admin, userId, push } from "@/lib/server";

export async function POST(req: Request) {
  const user = await userId(req);
  if (!user) return Response.json({ error: "Neautentificat" }, { status: 401 });
  const sub = await req.json();
  if (!String(sub?.endpoint).startsWith("https://")) return Response.json({ error: "Date greșite" }, { status: 400 });
  const r = await admin().from("push_subscriptions").upsert({ endpoint: sub.endpoint, user_id: user, sub });
  if (!r.error) await push(user, "🔔 Notificări active", "Alege din Setări ce vrei să primești.", "/setari", "activ").catch(() => {});
  return Response.json({ ok: !r.error }, { status: r.error ? 500 : 200 });
}

// oprește notificările pe dispozitivul de acum
export async function DELETE(req: Request) {
  const user = await userId(req);
  if (!user) return Response.json({ error: "Neautentificat" }, { status: 401 });
  const { endpoint } = await req.json();
  const r = await admin().from("push_subscriptions").delete().eq("endpoint", String(endpoint)).eq("user_id", user);
  return Response.json({ ok: !r.error }, { status: r.error ? 500 : 200 });
}
