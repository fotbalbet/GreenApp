import { createClient } from "@supabase/supabase-js";

export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return Response.json({ error: "Neautentificat" }, { status: 401 });
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
  // utilizatorul își poate șterge doar propriul cont
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) return Response.json({ error: "Neautentificat" }, { status: 401 });
  const files = await db.storage.from("chat").list(data.user.id, { limit: 1000 });
  if (files.data?.length)
    await db.storage.from("chat").remove(files.data.map((f) => `${data.user.id}/${f.name}`));
  const r = await db.auth.admin.deleteUser(data.user.id);
  if (r.error) return Response.json({ error: r.error.message }, { status: 500 });
  return Response.json({ ok: true });
}
