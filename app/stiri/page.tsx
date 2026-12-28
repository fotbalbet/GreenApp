import type { Metadata } from "next";
import Link from "next/link";
import NewsForm from "@/components/NewsForm";
import { db } from "@/lib/db";
import { newsDate, newsImage, type News } from "@/lib/news";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Știri în cifre | GreenApp", description: "Povești din fotbal, spuse în cifre." };

export default async function NewsList() {
  const { data, error } = await db().from("news").select("*").order("created_at", { ascending: false }).limit(50);
  if (error) return <p>Eroare: {error.message}</p>;
  return (
    <>
      <h1 className="title">Știri în cifre</h1>
      <NewsForm />
      {!data.length && <p className="hint">Încă nu sunt știri. Revino curând.</p>}
      <div className="news">
        {(data as News[]).map((n) => (
          <Link key={n.id} href={`/stiri/${n.id}`}>
            {n.image && <img src={newsImage(n.image)} alt="" loading="lazy" />}
            <span><b>{n.title}</b><small>{newsDate(n.created_at)}</small></span>
          </Link>
        ))}
      </div>
    </>
  );
}
