import { hour, TZ } from "@/lib/db";

// Știrea zilei: cea mai rară serie a unei echipe care joacă azi. Doar cifre din baza noastră, fără presupuneri.
export type Match = { kickoff: string; home_id: number; away_id: number; home_goals: number; away_goals: number };
export type Next = { id: number; league_id: number; kickoff: string; home_id: number; home_name: string; away_id: number; away_name: string };
export type League = { id: number; name: string; country: string; rank?: Map<number, number> };
type Game = { at: string; home: boolean; f: number; a: number }; // f = marcate, a = primite
export type Story = { team: number; fixture: number; kind: string; n: number; score: number; title: string; body: string;
  league: string; when: string; match: string; games: { score: string; date: string; r: "V" | "E" | "Î" }[] };

const BIG = [39, 140, 135, 78, 61, 2, 3], SMALL = [41, 42, 43, 50, 51, 141, 62, 79, 136, 180, 183, 184, 186, 188, 200, 204, 284, 301, 318, 408, 383, 207, 332, 172, 210, 286, 271, 345, 288, 305, 138, 942, 943, 435, 436, 80, 63, 110, 296, 274];
const weight = (l: number) => l === 283 ? 2 : BIG.includes(l) ? 1.6 : SMALL.includes(l) ? 0.7 : 1;
const ROMANIA: Record<string, string> = { England: "Anglia", Spain: "Spania", Italy: "Italia", Germany: "Germania", France: "Franța", Netherlands: "Olanda", Belgium: "Belgia",
  Portugal: "Portugalia", Scotland: "Scoția", Turkey: "Turcia", Greece: "Grecia", Austria: "Austria", Switzerland: "Elveția", Denmark: "Danemarca", Norway: "Norvegia", Sweden: "Suedia",
  Poland: "Polonia", Brazil: "Brazilia", USA: "SUA", Egypt: "Egipt", Israel: "Israel", Australia: "Australia", "Saudi Arabia": "Arabia Saudită", "United Arab Emirates": "Emirate", Morocco: "Maroc",
  Algeria: "Algeria", Mexico: "Mexic", Cyprus: "Cipru", "Czech Republic": "Cehia", "Czech-Republic": "Cehia", Croatia: "Croația", Slovakia: "Slovacia", Hungary: "Ungaria", Bulgaria: "Bulgaria", Serbia: "Serbia",
  "Northern Ireland": "Irlanda de Nord", "Northern-Ireland": "Irlanda de Nord", Qatar: "Qatar", Argentina: "Argentina", Colombia: "Columbia", Wales: "Țara Galilor", Thailand: "Thailanda", Indonesia: "Indonezia", "South Africa": "Africa de Sud", "South-Africa": "Africa de Sud", "Saudi-Arabia": "Arabia Saudită", "United-Arab-Emirates": "Emirate" };
const leagueName = (l: League) => l.id === 283 ? "Superliga" : BIG.includes(l.id) || l.country === "World" ? l.name : `${l.name} din ${ROMANIA[l.country] ?? l.country}`;

// „15 meciuri”, „20 de meciuri”, „un egal”
const many = (n: number, word: string) => `${n}${n >= 20 && (n % 100 === 0 || n % 100 >= 20) ? " de" : ""} ${word}`;
const count = (n: number, one: string, word: string) => n === 1 ? one : many(n, word);
const date = (d: string, year = false) => new Date(d).toLocaleDateString("ro-RO", { timeZone: TZ, day: "numeric", month: "long", ...(year ? { year: "numeric" } : {}) });
const short = (d: string) => new Date(d).toLocaleDateString("ro-RO", { timeZone: TZ, day: "numeric", month: "short" }).replace(".", "");
const DAYS = 300; // o serie mai veche s-ar lega de sezonul trecut

type Kind = { min: number; hit: (g: Game) => boolean; venue?: boolean;
  title: (t: string, n: number, since: string) => string; lead: (t: string, n: number, l: string, c: { w: number; d: number; x: number; f: number; a: number }) => string; goals?: boolean };
const wd = (w: number, d: number) => d ? `${count(w, "o victorie", "victorii")} și ${count(d, "un egal", "egaluri")}` : `toate victorii`;
const KINDS: Record<string, Kind> = {
  wins: { min: 5, hit: (g) => g.f > g.a, goals: true, title: (t, n) => `${t}: ${many(n, "victorii")} la rând`,
    lead: (t, n, l) => `${t} a câștigat ultimele ${many(n, "meciuri")} din ${l}.` },
  unbeaten: { min: 8, hit: (g) => g.f >= g.a, goals: true, title: (t, _, s) => `${t} n-a mai pierdut din ${s}`,
    lead: (t, n, l, c) => `${t} are ${many(n, "meciuri")} la rând fără înfrângere în ${l}: ${wd(c.w, c.d)}.` },
  losses: { min: 5, hit: (g) => g.f < g.a, goals: true, title: (t, n) => `${t}: ${many(n, "înfrângeri")} la rând`,
    lead: (t, n, l) => `${t} a pierdut ultimele ${many(n, "meciuri")} din ${l}.` },
  winless: { min: 8, hit: (g) => g.f <= g.a, goals: true, title: (t, _, s) => `${t} n-a mai câștigat din ${s}`,
    lead: (t, n, l, c) => `${t} nu a câștigat niciunul dintre ultimele ${many(n, "meciuri")} din ${l}: ${c.d ? `${count(c.d, "un egal", "egaluri")} și ` : ""}${count(c.x, "o înfrângere", "înfrângeri")}.` },
  clean: { min: 4, hit: (g) => g.a === 0, title: (t, n) => `${t}: ${many(n, "meciuri")} la rând fără gol primit`,
    lead: (t, n, l, c) => `${t} nu a primit niciun gol în ultimele ${many(n, "meciuri")} din ${l} și a marcat ${count(c.f, "unul singur", "goluri")}.` },
  silent: { min: 4, hit: (g) => g.f === 0, title: (t, n) => `${t} n-a mai marcat de ${many(n, "meciuri")}`,
    lead: (t, n, l, c) => `${t} nu a marcat niciun gol în ultimele ${many(n, "meciuri")} din ${l} și a primit ${count(c.a, "unul singur", "goluri")}.` },
  scores: { min: 14, hit: (g) => g.f > 0, goals: true, title: (t, n) => `${t} a marcat în ultimele ${many(n, "meciuri")}`,
    lead: (t, n, l) => `${t} a dat gol în fiecare dintre ultimele ${many(n, "meciuri")} din ${l}.` },
  over: { min: 7, hit: (g) => g.f + g.a > 2, goals: true, title: (t, n) => `${t}: ${many(n, "meciuri")} la rând cu peste 2.5 goluri`,
    lead: (t, n, l, c) => `Ultimele ${many(n, "meciuri")} ale echipei ${t} din ${l} au avut cel puțin 3 goluri, în medie ${((c.f + c.a) / n).toFixed(1)} pe meci.` },
  both: { min: 8, hit: (g) => g.f > 0 && g.a > 0, goals: true, title: (t, n) => `${t}: ambele echipe au marcat în ${many(n, "meciuri")} la rând`,
    lead: (t, n, l) => `În ultimele ${many(n, "meciuri")} ale echipei ${t} din ${l} au marcat ambele echipe.` },
  homewins: { min: 5, venue: true, hit: (g) => g.f > g.a, goals: true, title: (t, n) => `${t}: ${many(n, "victorii")} la rând acasă`,
    lead: (t, n, l) => `${t} a câștigat ultimele ${many(n, "meciuri")} jucate acasă în ${l}.` },
  homeunbeaten: { min: 9, venue: true, hit: (g) => g.f >= g.a, goals: true, title: (t, _, s) => `${t} n-a mai pierdut acasă din ${s}`,
    lead: (t, n, l, c) => `${t} are ${many(n, "meciuri")} la rând fără înfrângere pe teren propriu în ${l}: ${wd(c.w, c.d)}.` },
};

// past = meciurile terminate ale ligii, cel mai recent primul; skip = echipele din știrile de curând
export function stories(next: Next[], past: Map<number, Match[]>, leagues: Map<number, League>, skip: Set<number>): Story[] {
  const out: Story[] = [];
  for (const m of next) {
    const list = past.get(m.league_id), league = leagues.get(m.league_id);
    if (!list || !league || list.length < 100) continue;
    for (const home of [true, false]) {
      const id = home ? m.home_id : m.away_id, name = home ? m.home_name : m.away_name, rival = home ? m.away_id : m.home_id, other = home ? m.away_name : m.home_name;
      if (skip.has(id)) continue;
      const games: Game[] = list.filter((x) => x.home_id === id || x.away_id === id)
        .map((x) => x.home_id === id ? { at: x.kickoff, home: true, f: x.home_goals, a: x.away_goals } : { at: x.kickoff, home: false, f: x.away_goals, a: x.home_goals });
      let top: Story | null = null;
      for (const [kind, k] of Object.entries(KINDS)) {
        if (k.venue && !home) continue;
        const mine = k.venue ? games.filter((g) => g.home) : games;
        let n = 0;
        while (n < mine.length && k.hit(mine[n]) && Date.parse(m.kickoff) - Date.parse(mine[n].at) < DAYS * 864e5) n++;
        // dacă seria ține cât toate datele noastre, nu știm de fapt când a început
        if (n < k.min || n === mine.length) continue;
        // cât de rar e: șansa ca o echipă obișnuită din ligă să facă la fel
        let hit = 0, all = 0;
        for (const x of list) for (const h of k.venue ? [true] : [true, false]) { all++; if (k.hit({ at: "", home: h, f: h ? x.home_goals : x.away_goals, a: h ? x.away_goals : x.home_goals })) hit++; }
        const score = -n * Math.log(hit / all) * weight(m.league_id);
        if (top && top.score >= score) continue;
        const run = mine.slice(0, n), c = { w: 0, d: 0, x: 0, f: 0, a: 0 };
        for (const g of run) { c.f += g.f; c.a += g.a; if (g.f > g.a) c.w++; else if (g.f === g.a) c.d++; else c.x++; }
        // „n-a mai pierdut din 9 august” = ziua ultimei înfrângeri
        const before = mine[n].at, since = date(before, before.slice(0, 4) !== m.kickoff.slice(0, 4) && Date.parse(m.kickoff) - Date.parse(before) > 200 * 864e5);
        const place = league.rank?.get(id), his = league.rank?.get(rival), L = leagueName(league);
        const body = [k.lead(name, n, L, c),
          k.goals && `În aceste meciuri a marcat ${count(c.f, "un gol", "goluri")} și a primit ${c.a === 1 ? "unul" : c.a}.`,
          place && his && `E pe locul ${place} în clasament.`,
          `Azi, de la ora ${hour(m.kickoff)}, joacă ${home ? "acasă" : "în deplasare"} cu ${other}${place && his ? `, locul ${his}` : ""}.`].filter(Boolean).join(" ");
        top = { team: id, fixture: m.id, kind, n, score, title: k.title(name, n, since), body, league: L, when: `Azi, ${hour(m.kickoff)}`, match: `${m.home_name} – ${m.away_name}`,
          games: run.slice(0, 15).reverse().map((g) => ({ score: `${g.f}-${g.a}`, date: short(g.at), r: g.f > g.a ? "V" : g.f === g.a ? "E" : "Î" })) };
      }
      if (top) out.push(top);
    }
  }
  return out.sort((a, b) => b.score - a.score);
}
