import { admin, push, wants } from "@/lib/server";
import { pickLabel } from "@/lib/calcul";
import type { Kind } from "@/lib/events";

// Pronosticuri noi la Macheta și Live. Se apelează în fiecare minut.
export async function announcePicks() {
  const db = admin();
  const { data: log } = await db.from("push_log").select("key, value");
  await announceSpecials(log?.find((x) => x.key === "special")?.value);
  for (const { key, value } of log ?? []) {
    if (key !== "macheta" && key !== "live") continue;
    const { data } = await db.from("admin_picks").select("id, pick, odds, created_at, fixtures(home_name, away_name)")
      .eq("section", key).gt("id", value).order("id");
    const list = (data ?? []) as any[];
    if (!list.length) continue;
    const last = list[list.length - 1], age = Date.now() - Date.parse(last.created_at);
    // Macheta se pune meci cu meci: așteptăm 3 minute de liniște și trimitem o singură notificare
    if (key === "macheta" && age < 3 * 6e4) continue;
    const claimed = await db.from("push_log").update({ value: last.id }).eq("key", key).eq("value", value).select("key");
    if (!claimed.data?.length || age > 36e5) continue;
    const ok = await wants(key as "macheta" | "live");
    const name = (x: any) => `${x.fixtures.home_name} – ${x.fixtures.away_name}`;
    if (key === "macheta")
      await push(ok, `⭐ Macheta zilei: ${list.length} ${list.length === 1 ? "meci nou" : "meciuri noi"}`,
        list.slice(0, 3).map(name).join(", ") + (list.length > 3 ? "..." : ""), "/macheta", "macheta");
    else for (const x of list)
      await push(ok, `🔴 Live: ${name(x)}`, pickLabel(x.pick) + (x.odds ? ` @ ${x.odds}` : ""), "/live", `live-${x.id}`);
  }
}

// Start, gol, pauză, final: pentru cei cu meciul pe un bilet sau cu echipa la favorite
export async function sendEvents(list: { m: any; kind: Kind; title: string; body: string }[]) {
  if (!list.length) return;
  const db = admin();
  const ids = [...new Set(list.map((x) => x.m.id))];
  const [items, favs] = await Promise.all([
    db.from("ticket_items").select("fixture_id, tickets(user_id)").in("fixture_id", ids),
    db.from("favorites").select("user_id, teams")]);
  const ok = new Map<Kind, (user: string) => boolean>();
  for (const k of new Set(list.map((x) => x.kind))) ok.set(k, await wants(k));
  for (const { m, kind, title, body } of list) {
    const users = new Set<string>([
      ...(items.data ?? []).filter((i) => i.fixture_id === m.id).map((i: any) => i.tickets.user_id),
      ...(favs.data ?? []).filter((f) => f.teams.includes(m.home_id) || f.teams.includes(m.away_id)).map((f) => f.user_id)]);
    if (users.size) await push((u) => users.has(u) && ok.get(kind)!(u), title, body, `/meci/${m.id}`, `meci-${m.id}`);
  }
}

// Bilete speciale publicate; value = momentul ultimului anunțat, în milisecunde
async function announceSpecials(value?: number) {
  if (value === undefined) return;
  const db = admin();
  const { data } = await db.from("special_tickets").select("id, title, published_at, special_items(fixture_id)").eq("status", "published")
    .gt("published_at", new Date(value).toISOString()).order("published_at");
  // timpul din baza de date are microsecunde: rotunjim în sus ca să nu anunțăm de două ori
  const list = (data ?? []) as any[], stamp = list.length ? Date.parse(list[list.length - 1].published_at) + 1 : 0;
  if (!list.length || stamp <= value) return;
  const claimed = await db.from("push_log").update({ value: stamp }).eq("key", "special").eq("value", value).select("key");
  if (!claimed.data?.length) return;
  const games = (t: any) => new Set(t.special_items.map((i: any) => i.fixture_id)).size;
  const ok = await wants("special");
  for (const t of list) if (Date.now() - Date.parse(t.published_at) < 36e5)
    await push(ok, `🎟 Bilet nou: ${t.title}`, `${games(t)} ${games(t) === 1 ? "meci" : "meciuri"}. Vezi pronosticurile și șansa să iasă.`, "/speciale", `special-${t.id}`);
}
