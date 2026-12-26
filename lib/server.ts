import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";

export const admin = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);

export async function userId(req: Request) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return null;
  return (await admin().auth.getUser(token)).data.user?.id ?? null;
}

// user = null trimite tuturor abonaților
export async function push(user: string | null, title: string, body: string, url = "/") {
  webpush.setVapidDetails(process.env.VAPID_SUBJECT!,
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  const db = admin();
  let q = db.from("push_subscriptions").select("endpoint, sub").limit(1000);
  if (user) q = q.eq("user_id", user);
  const { data } = await q;
  let sent = 0;
  await Promise.all((data ?? []).map(async (s) => {
    try {
      await webpush.sendNotification(s.sub, JSON.stringify({ title, body, url }));
      sent++;
    } catch (e: any) {
      if (e.statusCode === 404 || e.statusCode === 410)
        await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
    }
  }));
  return sent;
}
