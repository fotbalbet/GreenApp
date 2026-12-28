import type { Metadata } from "next";
import { LessonList } from "@/components/Lessons";
import { LESSONS } from "@/lib/lessons";

export const metadata: Metadata = { title: "Învață cifrele | GreenApp", description: `${LESSONS.length} lecții scurte despre procente, cote și statistici la fotbal.` };
export default function Learn() {
  return (
    <>
      <h1 className="title">Învață cifrele</h1>
      <p style={{ margin: "2px 0 0" }}>{LESSONS.length} lecții scurte, cam un minut fiecare. Fără formule grele.</p>
      <LessonList />
    </>
  );
}
