import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MarkRead } from "@/components/Lessons";
import { TEXT } from "@/components/lesson-text";
import Share from "@/components/Share";
import { LESSONS } from "@/lib/lessons";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => LESSONS.map((l) => ({ slug: l.slug }));
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug, l = LESSONS.find((x) => x.slug === slug);
  return l ? { title: `${l.title} | GreenApp`, description: l.lead } : {};
}

export default async function Lesson({ params }: Props) {
  const slug = (await params).slug, i = LESSONS.findIndex((l) => l.slug === slug);
  if (i < 0) notFound();
  const l = LESSONS[i], next = LESSONS[i + 1], t = TEXT[l.slug];
  return (
    <article className="lesson" key={l.slug}>
      <MarkRead slug={l.slug} />
      <Link href="/invata" className="hint">‹ Învață cifrele · {i + 1} din {LESSONS.length}</Link>
      <h1>{l.title}</h1>
      <p className="lead">{l.lead}</p>
      {t.body}
      <p className="means"><b>Pe scurt:</b> {t.short}</p>
      <Share title={`${l.title} · Învață cifrele cu GreenApp`} />
      <Link href={next ? `/invata/${next.slug}` : "/invata"} className="strip"><span><small>{next ? "Lecția următoare" : "Ai ajuns la final"}</small><b>{next ? next.title : "Înapoi la toate lecțiile"}</b></span></Link>
    </article>
  );
}
