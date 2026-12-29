import type { Metadata } from "next";
import PauseGate from "@/components/Pause";
import Specials from "@/components/Specials";

export const metadata: Metadata = { title: "Bilete speciale | GreenApp" };
export default function Page() {
  return <PauseGate message><Specials /></PauseGate>;
}
