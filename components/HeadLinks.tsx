"use client";
import Link from "next/link";
import PauseGate from "@/components/Pause";

export default function HeadLinks() {
  return (
    <PauseGate>
      <Link href="/macheta">⭐ Macheta</Link>
      <Link href="/live">🔴 Live</Link>
    </PauseGate>
  );
}
