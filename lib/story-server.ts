import { admin, push, wants } from "@/lib/server";
import { dayKey, history } from "@/lib/db";
import { stories, type League, type Next, type Story } from "@/lib/story";
import { storyImage } from "@/lib/story-image";

const LEAST = 6; // sub atât seria e prea obișnuită; mai bine nicio știre
const REST = 10; // o echipă nu apare din nou atâtea zile
export type Auto = { team: number; fixture: number; kind: string; tried: number[] };

// seriile echipelor care joacă azi, cea mai rară prima
export async function today(tried: number[] = []): Promise<Story[]> {
  const db = admin(), now = Date.now();
  const [f, used, l] = await Promise.all([
    db.from("fixtures").select("id, league_id, kickoff, home_id, home_name, away_id, away_name").eq("status", "NS")
      .gt("kickoff", new Date(now + 36e5).toISOString()).lt("kickoff", new Date(now + 25 * 36e5).toISOString()).order("kickoff").limit(1000),
    db.from("news").select("auto").not("auto", "is", null).gt("created_at", new Date(now - REST * 864e5).toISOString()),
    db.from("leagues").select("id, name, country, standings, standings_at")]);
  const error = f.error ?? used.error ?? l.error;
  if (error) throw new Error(error.message);
  const next = (f.data as Next[]).filter((m) => dayKey(m.kickoff) === dayKey(now));
  const leagues = new Map<number, League>(l.data!.map((x) => {
    const rows = x.standings?.length === 1 ? x.standings[0].rows : null; // cu mai multe grupe, locul n-ar spune mare lucru
    const fresh = x.standings_at && now - Date.parse(x.standings_at) < 3 * 864e5;
    return [x.id, { id: x.id, name: x.name, country: x.country, rank: rows && fresh ? new Map(rows.map((r: any) => [r.id, r.rank])) : undefined }];
  }));
  const past = new Map<number, any[]>();
  for (const id of new Set(next.map((m) => m.league_id))) past.set(id, await history(id));
  const skip = new Set<number>([...tried, ...used.data!.map((x) => x.auto.team as number)]);
  return stories(next, past, leagues, skip).filter((s) => s.score >= LEAST);
}

async function picture(s: Story) {
  const path = `${crypto.randomUUID()}.png`;
  const up = await admin().storage.from("stiri").upload(path, await storyImage(s), { contentType: "image/png" });
  if (up.error) throw new Error(up.error.message);
  return path;
}

// o singură știre automată pe zi; dacă o ștergi, nu apare alta în locul ei
export async function publishToday() {
  const db = admin(), last = await db.from("push_log").select("value").eq("key", "stire").maybeSingle(), day = Number(dayKey(Date.now()).replaceAll("-", ""));
  if (last.error) throw new Error(last.error.message);
  if (Number(last.data?.value) >= day) return { done: "deja publicată azi" };
  const [s] = await today();
  if (!s) return { done: "nicio serie interesantă azi" };
  const image = await picture(s), auto: Auto = { team: s.team, fixture: s.fixture, kind: s.kind, tried: [s.team] };
  const r = await db.from("news").insert({ title: s.title, body: s.body, image, auto }).select("id").single();
  if (r.error) { await db.storage.from("stiri").remove([image]); throw new Error(r.error.message); }
  await db.from("push_log").upsert({ key: "stire", value: day });
  let sent = 0;
  try { sent = await push(await wants("news"), "📰 " + s.title, s.body.split(". ")[0].slice(0, 140) + ".", `/stiri/${r.data.id}`); }
  catch (e) { console.error("notificare știre", e); }
  return { id: r.data.id, title: s.title, sent };
}

// „Altă știre”: următoarea serie a zilei, în locul celei de acum; fără altă notificare
export async function another(id: number) {
  const db = admin(), old = await db.from("news").select("image, auto").eq("id", id).maybeSingle();
  if (!old.data?.auto) throw new Error("Știrea asta nu e făcută automat.");
  const tried: number[] = old.data.auto.tried ?? [], [s] = await today(tried);
  if (!s) throw new Error("Nu mai e altă serie interesantă la meciurile rămase azi.");
  const image = await picture(s);
  const r = await db.from("news").update({ title: s.title, body: s.body, image, auto: { team: s.team, fixture: s.fixture, kind: s.kind, tried: [...tried, s.team] } }).eq("id", id);
  if (r.error) { await db.storage.from("stiri").remove([image]); throw new Error(r.error.message); }
  if (old.data.image) await db.storage.from("stiri").remove([old.data.image]);
  return { id, title: s.title };
}
