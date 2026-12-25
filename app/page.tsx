import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

export default async function Home() {
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
  const { count, error } = await db.from("fixtures").select("*", { count: "exact", head: true });
  return (
    <main>
      <h1>GreenApp</h1>
      <p>{error ? "Eroare la baza de date: " + error.message : `Meciuri în baza de date: ${count ?? 0}`}</p>
    </main>
  );
}
