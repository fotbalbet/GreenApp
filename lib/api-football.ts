// Se folosește DOAR pe server: cheia nu ajunge în browser.
export const LEAGUES = [
  39, 40, 41, 42, 140, 141, 135, 136, 78, 79, 61, 62, // Anglia, Spania, Italia, Germania, Franța
  283, 284,                                           // România
  88, 94, 144, 179, 203, 197, 207, 218, 119, 103, 113, 106, 71, 253,
  2, 3, 848,                                          // cupe europene
  43, 50, 51, 233,                                    // National League + North + South, Egipt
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
