import { createClient } from "@supabase/supabase-js";
import webpush from "web-push";
import { DEFAULTS, type Pref } from "@/lib/prefs";

export const admin = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);

export async function userId(req: Request) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return null;
  return (await admin().auth.getUser(token)).data.user?.id ?? null;
}

// spune dacă un utilizator vrea un tip de notificare (alegerea lui sau valoarea implicită)
export async function wants(pref: Pref): Promise<(user: string) => boolean> {
  const { data } = await admin().from("notify_prefs").select("*").limit(1000);
  const chosen = new Map((data ?? []).map((x) => [x.user_id as string, x[pref] as boolean]));
  // cine e în pauză nu primește nimic legat de pariuri
  const paused = new Set<string>();
  if (["macheta", "live", "tickets", "game", "special"].includes(pref)) {
    const r = await admin().from("bank_rules").select("user_id").gt("pause_until", new Date().toISOString()).limit(1000);
    for (const x of r.data ?? []) paused.add(x.user_id);
  }
  return (user) => !paused.has(user) && (chosen.get(user) ?? DEFAULTS[pref]);
}

// to: un utilizator, null = toți abonații, sau o funcție care alege utilizatorii.
// Notificările cu același tag se înlocuiesc una pe alta pe telefon.
export async function push(to: string | null | ((user: string) => boolean), title: string, body: string,
  url = "/", tag?: string) {
  webpush.setVapidDetails(process.env.VAPID_SUBJECT!,
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  const db = admin();
  let q = db.from("push_subscriptions").select("endpoint, sub, user_id").limit(1000);
  if (typeof to === "string") q = q.eq("user_id", to);
  const { data } = await q;
  let sent = 0;
  await Promise.all((data ?? []).filter((s) => typeof to !== "function" || to(s.user_id)).map(async (s) => {
    try {
      await webpush.sendNotification(s.sub, JSON.stringify({ title, body, url, tag }));
      sent++;
    } catch (e: any) {
      if (e.statusCode === 404 || e.statusCode === 410)
        await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
    }
  }));
  return sent;
}
