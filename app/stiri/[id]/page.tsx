import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import NewsForm from "@/components/NewsForm";
import StoryTools from "@/components/StoryTools";
import Share from "@/components/Share";
import { db } from "@/lib/db";
import { newsDate, newsImage, type News } from "@/lib/news";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

const get = cache(async (id: string): Promise<News | null> =>
  /^\d{1,9}$/.test(id) ? (await db().from("news").select("*").eq("id", Number(id)).maybeSingle()).data : null);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const n = await get((await params).id);
  if (!n) return { title: "Știre negăsită | GreenApp" };
  const description = n.body.split("\n")[0].slice(0, 160);
  const images = [n.image ? newsImage(n.image) : "/prezentare/share.png"];
  return {
    title: `${n.title} | GreenApp`, description, metadataBase: new URL("https://greenapp-ten.vercel.app"),
    openGraph: { title: n.title, description, images, url: `/stiri/${n.id}`, siteName: "GreenApp", locale: "ro_RO", type: "article" },
    twitter: { card: "summary_large_image", title: n.title, description, images },
  };
}

export default async function Article({ params }: Props) {
  const n = await get((await params).id);
  if (!n) notFound();
  return (
    <article className="story">
      <Link href="/stiri" className="hint">‹ Toate știrile</Link>
      <h1>{n.title}</h1>
      <small className="hint">{newsDate(n.created_at)}</small>
      {n.image && <img src={newsImage(n.image)} alt="" />}
      <p>{n.body}</p>
      {n.auto && <Link href={`/meci/${n.auto.fixture}`} className="card" style={{ display: "block", marginBottom: 12 }}><b>Vezi procentele meciului ›</b></Link>}
      <Share title={n.title} />
      <StoryTools key="poza" id={n.id} title={n.title} body={n.body} image={n.image && newsImage(n.image)} auto={!!n.auto} />
      <NewsForm key={`f${n.title}`} item={{ id: n.id, title: n.title, body: n.body }} />
    </article>
  );
}
