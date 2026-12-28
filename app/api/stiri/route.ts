import { admin, push, userId, wants } from "@/lib/server";

export const maxDuration = 60;

async function isAdmin(req: Request) {
  const user = await userId(req);
  if (!user) return false;
  return !!(await admin().from("admins").select("user_id").eq("user_id", user).maybeSingle()).data;
}
const no = (error: string, status = 400) => Response.json({ error }, { status });

// știre nouă sau, cu id, modificarea uneia existente
export async function POST(req: Request) {
  if (!(await isAdmin(req))) return no("Acces interzis", 403);
  const f = await req.formData();
  const title = String(f.get("title") ?? "").trim(), body = String(f.get("body") ?? "").trim();
  const id = Number(f.get("id")) || null, photo = f.get("photo");
  if (!title || !body) return no("Completează titlul și textul.");
  if (title.length > 100 || body.length > 4000) return no("Titlul sau textul este prea lung.");

  const db = admin(), files = db.storage.from("stiri");
  const old = id ? (await db.from("news").select("image").eq("id", id).maybeSingle()).data : null;
  if (id && !old) return no("Știrea nu mai există.", 404);
  const row: { title: string; body: string; image?: string } = { title, body };
  if (photo instanceof File && photo.size) {
    const path = `${crypto.randomUUID()}.jpg`;
    const up = await files.upload(path, await photo.arrayBuffer(), { contentType: "image/jpeg" });
    if (up.error) return no("Nu am putut salva poza: " + up.error.message, 500);
    row.image = path;
  }
  const r = await (id ? db.from("news").update(row).eq("id", id) : db.from("news").insert(row)).select("id").single();
  if (r.error) {
    if (row.image) await files.remove([row.image]);
    return no(r.error.message, 500);
  }
  if (row.image && old?.image) await files.remove([old.image]);

  let sent: number | null = null;
  if (!id && f.get("notify") === "1") {
    try { sent = await push(await wants("news"), "📰 " + title, body.split("\n")[0].slice(0, 140), `/stiri/${r.data.id}`); }
    catch (e) { console.error("notificare știre", e); }
  }
  return Response.json({ id: r.data.id, sent });
}

export async function DELETE(req: Request) {
  if (!(await isAdmin(req))) return no("Acces interzis", 403);
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return no("Știre greșită");
  const db = admin();
  const r = await db.from("news").delete().eq("id", id).select("image").maybeSingle();
  if (r.error) return no(r.error.message, 500);
  if (r.data?.image) await db.storage.from("stiri").remove([r.data.image]);
  return Response.json({ ok: true });
}
