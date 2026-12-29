"use client";
import { useRouter } from "next/navigation";
import DayNav from "@/components/DayNav";
import { addDays } from "@/lib/game";

export default function HomeDay({ day, today }: { day: string; today: string }) {
  const router = useRouter();
  return <DayNav day={day} min="2025-02-22" max={addDays(today, 150)} go={(d) => router.push(d === today ? "/" : `/?d=${d}`, { scroll: false })} />;
}
