// Se folosește DOAR pe server: cheia nu ajunge în browser.
// campionate adăugate din 29 decembrie, cu țara la care ne așteptăm: dacă API-ul dă altă țară, sărim peste ele
export const NEW_LEAGUES: Record<number, string> = {
  383: "Israel", 95: "Portugal", 180: "Scotland", 188: "Australia", 307: "Saudi Arabia",
  301: "United Arab Emirates", 200: "Morocco", 186: "Algeria", 262: "Mexico",
  // a doua tură
  204: "Turkey", 89: "Netherlands", 145: "Belgium", 318: "Cyprus", 345: "Czech Republic", 210: "Croatia", 332: "Slovakia",
  271: "Hungary", 172: "Bulgaria", 286: "Serbia", 408: "Northern Ireland", 183: "Scotland", 184: "Scotland",
  305: "Qatar", 288: "South Africa",
  // a treia tură (2 ianuarie)
  138: "Italy", 942: "Italy", 943: "Italy", 435: "Spain", 436: "Spain", 80: "Germany", 63: "France",
  128: "Argentina", 239: "Colombia", 110: "Wales", 296: "Thailand", 274: "Indonesia",
};
// la a treia tură verificăm și numele, ca un număr greșit să nu aducă alt campionat din aceeași țară
export const NEW_NAMES: Record<number, RegExp> = {
  138: /^Serie C/, 942: /^Serie C/, 943: /^Serie C/, 435: /RFEF|Federaci/, 436: /RFEF|Federaci/, 80: /^3\. Liga/, 63: /^(National|Ligue 3)/,
  128: /^Liga Profesional/, 239: /^Primera A/, 110: /Premier/, 296: /^Thai League 1/, 274: /^(Liga 1|Super League)/,
};
export const LEAGUES = [
  39, 40, 41, 42, 140, 141, 135, 136, 78, 79, 61, 62, // Anglia, Spania, Italia, Germania, Franța
  283, 284,                                           // România
  88, 94, 144, 179, 203, 197, 207, 218, 119, 103, 113, 106, 71, 253,
  2, 3, 848,                                          // cupe europene
  43, 50, 51, 233,                                    // National League + North + South, Egipt
  ...Object.keys(NEW_LEAGUES).map(Number),
];

export async function api(path: string): Promise<any[]> {
  const res = await fetch("https://v3.football.api-sports.io" + path, {
    headers: { "x-apisports-key": process.env.API_FOOTBALL_KEY! },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`API-Football ${res.status}`);
  const json = await res.json();
  const errors = Object.values(json.errors ?? {});
  if (errors.length) throw new Error(errors.join("; "));
  return json.response;
}

export function stat(team: any, type: string): number {
  return Number(team.statistics.find((s: any) => s.type === type)?.value ?? 0);
}

// statisticile unui meci venit de la /fixtures?ids=...; null = API-ul nu le are
export function statsRow(f: any): Record<string, number | boolean | null> | null {
  const home = f.statistics?.find((t: any) => t.team.id === f.teams.home.id);
  const away = f.statistics?.find((t: any) => t.team.id === f.teams.away.id);
  if (!home?.statistics?.length || !away?.statistics?.length) return null;
  const cards = (t: any) => stat(t, "Yellow Cards") + stat(t, "Red Cards");
  // 0-0 la șuturi înseamnă că lipsesc datele, nu că nu s-a tras deloc
  const shots = [stat(home, "Total Shots"), stat(away, "Total Shots")], has = shots[0] + shots[1] > 0;
  const known = [home, away].some((t) => t.statistics.some((x: any) => x.type === "Shots on Goal" && x.value !== null));
  // la fel la cornere: 0-0 apare doar când lipsesc datele
  const corners = [stat(home, "Corner Kicks"), stat(away, "Corner Kicks")], hasCorners = corners[0] + corners[1] > 0;
  const fouls = [stat(home, "Fouls"), stat(away, "Fouls")], hasFouls = fouls[0] + fouls[1] > 0;
  return {
    home_corners: hasCorners ? corners[0] : null, away_corners: hasCorners ? corners[1] : null,
    home_cards: cards(home), away_cards: cards(away),
    home_shots: has ? shots[0] : null, away_shots: has ? shots[1] : null,
    home_sot: has && known ? stat(home, "Shots on Goal") : null, away_sot: has && known ? stat(away, "Shots on Goal") : null,
    home_fouls: hasFouls ? fouls[0] : null, away_fouls: hasFouls ? fouls[1] : null,
    stats_synced: true, sot_synced: true, fouls_synced: true,
  };
}

// Prima repriză, din /fixtures/statistics?half=true. API-ul dă echipele în ordinea gazde, oaspeți.
// null = nu are date sau nu se potrivesc cu totalul meciului
export function halfRow(teams: any[], f: { home_corners: number; away_corners: number }) {
  const [home, away] = teams.map((t) => ({ statistics: t.statistics_1h ?? [] }));
  if (!home?.statistics.length || !away?.statistics.length) return null;
  const pair = (type: string) => [stat(home, type), stat(away, type)];
  const corners = pair("Corner Kicks"), shots = pair("Total Shots");
  if (shots[0] + shots[1] + corners[0] + corners[1] === 0 || corners[0] > f.home_corners || corners[1] > f.away_corners) return null;
  const yellow = pair("Yellow Cards"), red = pair("Red Cards");
  return { corners, cards: [yellow[0] + red[0], yellow[1] + red[1]], shots, sot: pair("Shots on Goal"), fouls: pair("Fouls") };
}

// Tot ce dă API-ul, pe scurt: { "Fouls": [12, 9], "expected_goals": [1.8, 0.7] }. null = nu are date
export function allStats(home: any[] | undefined, away: any[] | undefined): Record<string, (number | null)[]> | null {
  if (!home?.length || !away?.length) return null;
  const num = (list: any[], type: string) => {
    const v = parseFloat(list.find((x) => x.type === type)?.value); // valorile pot fi 12, "55%" sau "1.23"
    return Number.isFinite(v) ? v : null;
  };
  const out: Record<string, (number | null)[]> = {};
  for (const type of new Set([...home, ...away].map((x) => x.type as string))) {
    const pair = [num(home, type), num(away, type)];
    if (pair[0] !== null || pair[1] !== null) out[type] = pair;
  }
  return Object.keys(out).length ? out : null;
}

// golurile și cartonașele, cu minut, echipă și jucător
export function matchEvents(f: any) {
  const list = (f.events ?? []).filter((e: any) => e.type === "Goal" || e.type === "Card").map((e: any) => ({
    t: e.type === "Goal" ? "g" : "c", d: e.detail, min: e.time.elapsed, plus: e.time.extra ?? undefined,
    side: e.team.id === f.teams.home.id ? "h" : "a", id: e.player?.id ?? undefined, name: e.player?.name ?? undefined,
  }));
  return list.length ? list : null;
}
