"use client";
import { useSyncExternalStore } from "react";
import { sb } from "@/lib/client";

// Macheta în lucru: o vede doar adminul, pe orice dispozitiv, până o publică
export type Draft = { fixture_id: number; pick: string; probability: number | null; odds: number | null; main: boolean; fixtures: any };
export type SpecialItem = { id: number; fixture_id: number; pick: string; probability: number | null; fixtures: any };
export type Special = { id: number; title: string; kind: "cota" | "joc"; band: Band; odds: number | null; note: string | null; status: string; published_at: string | null; special_items: SpecialItem[] };
// rubricile de la Speciale
export const BANDS = [2, 5, 10, 20] as const;
export type Band = (typeof BANDS)[number];
export const bandName = (b: number) => `Cota ${b}${b === 20 ? "+" : ""}`;
type State = { admin: boolean; list: Draft[]; specials: Special[] };
const NONE: State = { admin: false, list: [], specials: [] };
let state = NONE, user: string | null = null, started = false;
const watchers = new Set<() => void>();
const set = (s: State) => { state = s; watchers.forEach((w) => w()); };

export async function loadDrafts() {
  const id = user;
  if (!id) return set(NONE);
  const a = await sb.from("admins").select("user_id").eq("user_id", id).maybeSingle();
  if (id !== user || a.error) return;
  if (!a.data) return set(NONE);
  const [d, s] = await Promise.all([
    sb.from("admin_drafts").select("*, fixtures(id, home_name, away_name, kickoff, status)").order("created_at"),
    sb.from("special_tickets").select("*, special_items(*, fixtures(id, home_name, away_name, kickoff, status, pred))").eq("status", "draft").order("id")]);
  if (id === user) set({ admin: true, list: (d.data as Draft[]) ?? state.list, specials: (s.data as Special[]) ?? state.specials });
}
function watch(w: () => void) {
  watchers.add(w);
  if (!started) {
    started = true;
    sb.auth.onAuthStateChange((event, s) => {
      const id = s?.user.id ?? null;
      if (id === user && event !== "INITIAL_SESSION") return;
      user = id;
      setTimeout(loadDrafts, 0); // Supabase nu permite cereri direct de aici
    });
  }
  return () => { watchers.delete(w); };
}
export const useDrafts = () => useSyncExternalStore(watch, () => state, () => NONE);

// șansa să iasă toate, în procente
export const together = (l: { probability: number | null }[]) => l.reduce((s, x) => s * ((x.probability ?? 100) / 100), 1) * 100;
// „cam 1 din 85”
export const oneIn = (p: number) => p <= 0 ? "" : `cam 1 din ${100 / p < 10 ? (100 / p).toFixed(1) : Math.round(100 / p).toLocaleString("ro-RO")}`;
export const pct = (x: number) => (x < 0.1 ? "sub 0.1" : x < 10 ? x.toFixed(1) : Math.round(x)) + "%";
