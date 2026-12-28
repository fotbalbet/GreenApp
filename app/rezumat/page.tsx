import type { Metadata } from "next";
import Link from "next/link";
import PauseGate from "@/components/Pause";
import Share from "@/components/Share";
import { pickLabel } from "@/lib/calcul";
import { dayKey, hour, TZ } from "@/lib/db";
import { FIRST_DAY, summary, tally, type Item } from "@/lib/summary";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ d?: string }> };

const pickDay = (q?: string) => {
  const today = dayKey(Date.now()), before = dayKey(Date.now() - 864e5);
  return q && /^\d{4}-\d{2}-\d{2}$/.test(q) && !Number.isNaN(Date.parse(q)) && q >= FIRST_DAY && q <= today ? q : before;
};
const long = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("ro-RO", { timeZone: TZ, day: "numeric", month: "long" });

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return { title: `Rezumat ${long(pickDay((await searchParams).d))} | GreenApp`, description: "Ce am estimat și ce a ieșit, bune și rele." };
}

const MARK = { won: "✅", lost: "❌", void: "anulat", open: "⏳" };

function Section({ title, list, empty, note }: { title: string; list: Item[]; empty: string; note?: string }) {
  const t = tally(list);
  return (
    <section>
      <h2>{title}</h2>
      <div className="box">
        {list.length > 0 && <div className="score">
          <b>{t.done ? <>{t.won}<small> din {t.done}</small></> : "⏳"}</b>
          <span>{t.done ? "au ieșit" : "încă niciun rezultat"}{t.open > 0 && <small>{t.open} în așteptare</small>}{note && <small>{note}</small>}</span>
        </div>}
        {list.map((x) => (
          <Link key={x.id} href={`/meci/${x.m.id}`} className="row">
            <span className="teams"><small>{x.m.leagues?.country}: {x.m.leagues?.name} · {hour(x.m.kickoff)}</small><br />
              {x.m.home_name} – {x.m.away_name}{x.m.home_goals !== null && <b> {x.m.home_goals}-{x.m.away_goals}</b>}<br />
              <small>{pickLabel(x.pick)}{x.p ? ` · ${x.p}%` : ""}{x.odds ? ` @ ${x.odds}` : ""}</small></span>
            <span>{MARK[x.r]}</span>
          </Link>
        ))}
        {!list.length && <div className="row">{empty}</div>}
      </div>
    </section>
  );
}

export default async function Summary({ searchParams }: Props) {
  const day = pickDay((await searchParams).d), today = dayKey(Date.now());
  const { top, macheta } = await summary(day);
  const settled = top.filter((x) => x.r === "won" || x.r === "lost"), t = tally(top), k = tally(macheta);
  const expected = settled.reduce((s, x) => s + x.p!, 0) / 100;
  const days = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => dayKey(Date.now() - i * 864e5)).filter((d) => d >= FIRST_DAY);

  return (
    <>
      <h1 className="title">Rezumatul zilei</h1>
      <div className="days" style={{ marginTop: 10 }}>
        {days.map((d) => (
          <Link key={d} href={`/rezumat?d=${d}`} className={d === day ? "on" : ""}>
            {d === today ? "Azi" : d === dayKey(Date.now() - 864e5) ? "Ieri" : new Date(d + "T12:00:00Z").toLocaleDateString("ro-RO", { timeZone: TZ, weekday: "short", day: "numeric" })}
          </Link>
        ))}
      </div>
      <Section title="Top 15" list={top} empty="Nu au fost destule date în ziua asta."
        note={settled.length ? `după procente, ne așteptam la cam ${expected.toFixed(1)}` : undefined} />
      <PauseGate><Section title="⭐ Macheta" list={macheta} empty="Nu a fost Machetă în ziua asta." /></PauseGate>
      <p><small className="hint">Top 15 = cele mai mari 15 procente ale zilei, așa cum erau înainte de meci. O zi spune puțin: contează cum
        arată multe la un loc. <Link href="/invata/cum-citesti-acuratetea"><u>De ce?</u></Link> · <Link href="/acuratete"><u>Vezi Acuratețea</u></Link></small></p>
      {t.done + k.done > 0 && <Share title={`GreenApp, ${long(day)}: ${[t.done && `Top 15 ${t.won} din ${t.done}`, k.done && `Macheta ${k.won} din ${k.done}`].filter(Boolean).join(", ")}`} />}
    </>
  );
}
