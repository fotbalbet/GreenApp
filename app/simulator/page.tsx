import type { Metadata } from "next";
import PauseGate from "@/components/Pause";
import Simulator from "@/components/Simulator";

export const metadata: Metadata = { title: "Simulator | GreenApp", description: "Ce se poate întâmpla cu banca ta în 100 de pariuri." };
export default function Page() {
  return <PauseGate message><Simulator /></PauseGate>;
}
