"use client";
import { useEffect, useState } from "react";
import { sb } from "@/lib/client";
import type { Odds } from "@/lib/odds";

// Cotele strânse automat. Baza de date le dă doar adminului; ceilalți primesc o listă goală.
export const HOUSE = "Betano";
export type Price = { data: Odds; at: string };
export async function loadPrices(ids: number[]): Promise<Map<number, Price>> {
  const out = new Map<number, Price>();
  for (let i = 0; i < ids.length; i += 150) {
    const { data, error } = await sb.from("odds").select("fixture_id, data, updated_at").in("fixture_id", ids.slice(i, i + 150));
    if (error) throw error;
    for (const x of data) out.set(x.fixture_id, { data: x.data, at: x.updated_at });
  }
  return out;
}
// cota agenției pentru un pronostic, ca text, gata de pus în căsuță
export function usePrices(ids: number[], admin: boolean) {
  const [got, setGot] = useState(new Map<number, Price>());
  const key = admin ? [...new Set(ids)].sort((a, b) => a - b).join() : "";
  useEffect(() => {
    if (!key) return;
    let on = true;
    loadPrices(key.split(",").map(Number)).then((m) => on && setGot(m), () => {});
    return () => { on = false; };
  }, [key]);
  return (id: number, pick: string) => {
    const x = got.get(id), v = x?.data[pick]?.[HOUSE];
    return v ? { odds: v.toFixed(2), at: new Date(x!.at).toLocaleTimeString("ro-RO", { timeZone: "Europe/Bucharest", hour: "2-digit", minute: "2-digit" }) } : null;
  };
}
