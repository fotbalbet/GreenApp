import type { Metadata } from "next";
import { Suspense } from "react";
import Game from "@/components/Game";

export const metadata: Metadata = { title: "Pronosticuri | GreenApp", description: "Ghicește scorul la 5 meciuri pe zi și bate GreenApp. Fără bani." };
export default function Page() {
  return <Suspense><Game /></Suspense>;
}
