import Link from "next/link";
import { LESSONS, type Slug } from "@/lib/lessons";

// semnul de întrebare de lângă procente, duce la lecția potrivită
export default function Ask({ to }: { to: Slug }) {
  const name = LESSONS.find((l) => l.slug === to)!.title;
  return <Link href={`/invata/${to}`} className="ask" aria-label={`Lecție: ${name}`} title={name}><span>?</span></Link>;
}
