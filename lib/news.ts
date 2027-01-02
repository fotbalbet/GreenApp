import { db, TZ } from "@/lib/db";

export type News = { id: number; title: string; body: string; image: string | null; auto?: { fixture: number } | null; created_at: string };
export const newsImage = (path: string) => db().storage.from("stiri").getPublicUrl(path).data.publicUrl;
export const newsDate = (d: string) =>
  new Date(d).toLocaleDateString("ro-RO", { timeZone: TZ, day: "numeric", month: "long", year: "numeric" });
