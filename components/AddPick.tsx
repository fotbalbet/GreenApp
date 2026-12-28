"use client";
import { useState } from "react";
import PauseGate from "@/components/Pause";

export type Pick = { fixture_id: number; pick: string; probability: number; name: string; kickoff: string };
export const readDraft = (): Pick[] => {
  try { return JSON.parse(localStorage.getItem("draft") || "[]"); } catch { return []; }
};
export const saveDraft = (d: Pick[]) => {
  try { localStorage.setItem("draft", JSON.stringify(d)); } catch {}
};

export default function AddPick({ pick }: { pick: Pick }) {
  const [added, setAdded] = useState(false);
  return (
    <PauseGate><button onClick={() => {
      // o singură selecție pe meci
      saveDraft([...readDraft().filter((x) => x.fixture_id !== pick.fixture_id), pick]);
      setAdded(true);
    }}>{added ? "✓" : "+"}</button></PauseGate>
  );
}
