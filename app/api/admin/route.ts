import { admin, userId, push } from "@/lib/server";

export const maxDuration = 60;

export async function POST(req: Request) {
  const user = await userId(req);
  const a = user ? await admin().from("admins").select("user_id").eq("user_id", user).maybeSingle() : null;
  if (!a?.data) return Response.json({ error: "Acces interzis" }, { status: 403 });
  const { title, body } = await req.json();
  if (!title || !body) return Response.json({ error: "Completează titlul și mesajul" }, { status: 400 });
  return Response.json({ sent: await push(null, String(title).slice(0, 60), String(body).slice(0, 180)) });
}
