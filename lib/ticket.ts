"use client";
import { useEffect, useState } from "react";
import { jointPct, type Leg } from "@/lib/builder";
import { sb } from "@/lib/client";

// Biletul, grupat pe meciuri: pe același meci pot fi mai multe pronosticuri
export type Means = { lh: number; la: number } | null | undefined;
export function byMatch<T extends { fixture_id: number }>(items: T[]) {
  const m = new Map<number, T[]>();
  for (const x of items) m.set(x.fixture_id, [...(m.get(x.fixture_id) ?? []), x]);
  return [...m].map(([id, legs]) => ({ id, legs }));
}
// șansa (în procente) să iasă tot biletul; null = nu avem încă mediile unui meci cu mai multe pronosticuri
export function ticketPct(items: (Leg & { fixture_id: number })[], means: (id: number) => Means): number | null {
  let all = 1;
  for (const { id, legs } of byMatch(items)) {
    const p = jointPct(legs, means(id));
    if (p === null) return null;
    all *= p / 100;
  }
  return all * 100;
}
// de ce nu are rost o combinație de pe același meci
export function badMix(legs: Leg[], means: Means): string {
  const all = legs.length > 1 ? jointPct(legs, means) : null;
  if (all === null) return "";
  if (all === 0) return "Nu pot ieși împreună. Scoate unul.";
  return legs.some((x) => jointPct(legs.filter((y) => y !== x), means)! - all < 0.05) ? "Unul îl include pe celălalt, deci nu schimbă nimic." : "";
}

// mediile de goluri pentru meciurile care au mai multe pronosticuri
export function useMeans(items: { fixture_id: number }[]) {
  const [got, setGot] = useState<Record<number, Means>>({});
  const need = byMatch(items).filter((g) => g.legs.length > 1).map((g) => g.id).sort().join(",");
  useEffect(() => {
    if (!need) return;
    sb.from("fixtures").select("id, pred").in("id", need.split(",").map(Number))
      .then(({ data }) => data && setGot(Object.fromEntries(data.map((m) => [m.id, m.pred]))));
  }, [need]);
  return (id: number) => got[id];
}
