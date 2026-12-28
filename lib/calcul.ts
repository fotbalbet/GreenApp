// SHRINK = cât de mult apropiem echipele de media ligii. 18 a ieșit cel mai bine pe 40 de săptămâni de meciuri reale
// (cu 5, procentele mari erau prea optimiste)
const HALF_LIFE = 180, SHRINK = 18;

export function poisson(l: number, max: number) {
  const p = [Math.exp(-l)];
  for (let k = 1; k <= max; k++) p.push((p[k - 1] * l) / k);
  return p;
}
const pct = (x: number) => Math.round(Math.min(x, 1) * 1000) / 10;

export function train(matches: any[], asOf = Date.now()) {
  const data = matches.map((m) => ({ ...m, w: 0.5 ** ((asOf - Date.parse(m.kickoff)) / 864e5 / HALF_LIFE) }));
  const total = data.reduce((s, m) => s + m.w, 0) || 1;
  const muH = data.reduce((s, m) => s + m.w * m.home_goals, 0) / total;
  const muA = data.reduce((s, m) => s + m.w * m.away_goals, 0) / total;
  const att: Record<number, number> = {}, def: Record<number, number> = {}, games: Record<number, number> = {};
  for (const m of data)
    for (const t of [m.home_id, m.away_id]) {
      att[t] = def[t] = 1;
      games[t] = (games[t] ?? 0) + 1;
    }
  for (let i = 0; i < 25; i++)
    for (const attack of [true, false]) {
      const got: Record<number, number> = {}, exp: Record<number, number> = {};
      for (const t in att) got[t] = exp[t] = SHRINK;
      const other = attack ? def : att;
      for (const m of data) {
        got[m.home_id] += m.w * (attack ? m.home_goals : m.away_goals);
        exp[m.home_id] += m.w * (attack ? muH : muA) * other[m.away_id];
        got[m.away_id] += m.w * (attack ? m.away_goals : m.home_goals);
        exp[m.away_id] += m.w * (attack ? muA : muH) * other[m.home_id];
      }
      for (const t in att) (attack ? att : def)[t] = got[t] / exp[t];
    }
  return { muH, muA, att, def, games };
}

export function predict(m: ReturnType<typeof train>, home: number, away: number) {
  if (!m.games[home] || !m.games[away]) return null;
  const lh = m.muH * m.att[home] * m.def[away], la = m.muA * m.att[away] * m.def[home];
  const ph = poisson(lh, 12);
  const pa = poisson(la, 12);
  const r = { home: 0, draw: 0, away: 0, over15: 0, over25: 0, over35: 0, gg: 0,
    dc1x: 0, dcx2: 0, dc12: 0, homescores: 0, awayscores: 0,
    dc1xo: 0, dcx2o: 0, home2: 0, away2: 0 };
  let sum = 0;
  ph.forEach((a, i) => pa.forEach((b, j) => {
    const p = a * b;
    sum += p;
    if (i > j) r.home += p; else if (i === j) r.draw += p; else r.away += p;
    if (i + j > 1) r.over15 += p;
    if (i + j > 2) r.over25 += p;
    if (i + j > 3) r.over35 += p;
    if (i && j) r.gg += p;
    if (i >= j) r.dc1x += p;
    if (i <= j) r.dcx2 += p;
    if (i !== j) r.dc12 += p;
    if (i) r.homescores += p;
    if (j) r.awayscores += p;
    if (i >= j && i + j > 1) r.dc1xo += p;
    if (i <= j && i + j > 1) r.dcx2o += p;
    if (i > 1) r.home2 += p;
    if (j > 1) r.away2 += p;
  }));
  for (const k of Object.keys(r) as (keyof typeof r)[]) r[k] = pct(r[k] / sum);
  return { ...r, lh, la, lowData: Math.min(m.games[home], m.games[away]) < 8 };
}

export const LABELS = {
  home: "1 (gazde)", draw: "X (egal)", away: "2 (oaspeți)", over15: "Peste 1.5 goluri",
  over25: "Peste 2.5 goluri", over35: "Peste 3.5 goluri", gg: "Ambele marchează",
  dc1x: "Șansă dublă 1X", dcx2: "Șansă dublă X2", dc12: "Șansă dublă 12",
  homescores: "Gazdele marchează", awayscores: "Oaspeții marchează",
  dc1xo: "1X și peste 1.5 goluri", dcx2o: "X2 și peste 1.5 goluri",
  home2: "Gazdele marchează 2+", away2: "Oaspeții marchează 2+",
} as const;

// eticheta unui pronostic; cornerele și cartonașele au forma "corners_8.5"
export function pickLabel(k: string): string {
  const [kind, line] = k.split("_");
  if (!line) return LABELS[k as keyof typeof LABELS] ?? k;
  const what: Record<string, string> = {
    goals: "goluri", ht: "goluri în prima repriză", corners: "cornere", cards: "cartonașe", hcards: "cartonașe gazde", acards: "cartonașe oaspeți",
    shots: "șuturi", hshots: "șuturi gazde", ashots: "șuturi oaspeți",
    sot: "șuturi pe poartă", hsot: "șuturi pe poartă gazde", asot: "șuturi pe poartă oaspeți" };
  return `Peste ${line} ${what[kind]}`;
}

// Mediile pe 15 meciuri exagerează extremele, așa că procentul e apropiat de cel al ligii.
// Cât contează echipele (restul e media ligii), ales pe meciuri reale din aug.–oct. 2026.
const TRUST = { corners: 0.4, cards: 0.3, team: 0.45 };
// Pentru o linie: p = procentul final, own = doar după echipe, league = cât de des iese în ligă, avg = media așteptată
function adjust(avg: number, poi: number[], values: number[], line: number, trust: number) {
  const p = 1 - poi.slice(0, Math.floor(line) + 1).reduce((s, x) => s + x, 0);
  const share = (values.filter((v) => v > line).length + 1) / (values.length + 2);
  const logit = (x: number) => Math.log(x / (1 - x));
  const league = logit(share), own = logit(Math.min(Math.max(p, 0.005), 0.995));
  return { line, p: pct(1 / (1 + Math.exp(-(league + trust * (own - league))))), own: pct(p), league: pct(share), avg };
}

// Cartonașe pentru o singură echipă: ce ia ea și ce iau de obicei adversarii celeilalte
export function teamCards(list: any[], team: number, opp: number, side: "home" | "away", lines: number[]) {
  const avg = (id: number, own: boolean) => {
    const v = list.filter((m) => (m.home_id === id || m.away_id === id) && m.home_cards !== null).slice(0, 15)
      .map((m) => ((m.home_id === id) === own ? m.home_cards : m.away_cards) as number);
    return v.length < 5 ? null : v.reduce((a, b) => a + b, 0) / v.length;
  };
  const a = avg(team, true), b = avg(opp, false);
  if (a === null || b === null) return null;
  const l = (a + b) / 2, p = poisson(l, Math.ceil(Math.max(...lines)));
  const league = list.filter((m) => m[side + "_cards"] !== null).map((m) => m[side + "_cards"] as number);
  return lines.map((line) => adjust(l, p, league, line, TRUST.team));
}

// Cornere, cartonașe: media dintre ce face o echipă și ce primește adversara
export function totals(list: any[], home: number, away: number, kind: "corners" | "cards", lines: number[]) {
  const avg = (team: number, own: boolean) => {
    const v = list
      .filter((m) => (m.home_id === team || m.away_id === team) && m["home_" + kind] !== null)
      .slice(0, 15)
      .map((m) => m[((m.home_id === team) === own ? "home_" : "away_") + kind] as number);
    return v.length < 5 ? null : v.reduce((a, b) => a + b, 0) / v.length;
  };
  const a = avg(home, true), b = avg(away, false), c = avg(away, true), d = avg(home, false);
  if (a === null || b === null || c === null || d === null) return null;
  const l = (a + b + c + d) / 2;
  const p = poisson(l, Math.ceil(Math.max(...lines)));
  const league = list.filter((m) => m["home_" + kind] !== null)
    .map((m) => (m["home_" + kind] + m["away_" + kind]) as number);
  return lines.map((line) => adjust(l, p, league, line, TRUST[kind]));
}

// Șuturi și șuturi pe poartă: total și pe fiecare echipă
export const SHOT_LINES = {
  shots: { total: [19.5, 21.5, 23.5, 25.5, 27.5, 29.5], team: [7.5, 9.5, 11.5, 13.5, 15.5, 17.5] },
  sot: { total: [5.5, 6.5, 7.5, 8.5, 9.5, 10.5], team: [1.5, 2.5, 3.5, 4.5, 5.5, 6.5] },
} as const;
// Cât de mult variază de la meci la meci față de Poisson. Cifrele la șuturi sunt alese pe 6.000 de meciuri reale.
const SPREAD = { shots: { total: 1.3, team: 1.6 }, sot: { total: 1.1, team: 1.25 } };
const TEAM_PULL = 10; // cu câte meciuri „de ligă” amestecăm media echipei

// distribuția binomială negativă cu media mu și varianța spread * mu
function spreadDist(mu: number, spread: number, max: number) {
  const r = mu / (spread - 1), p = [Math.exp(-r * Math.log(spread))];
  for (let k = 1; k <= max; k++) p.push(p[k - 1] * ((k - 1 + r) / k) * (1 - 1 / spread));
  return p;
}
export function shotLines(all: any[], home: number, away: number, kind: "shots" | "sot") {
  const list = all.filter((m) => m["home_" + kind] != null && m["away_" + kind] != null && m.home_shots + m.away_shots > 0);
  if (list.length < 40) return null;
  const H = list.map((m) => m["home_" + kind] as number), A = list.map((m) => m["away_" + kind] as number);
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length, mh = mean(H), ma = mean(A);
  // de câte ori mai mult decât media ligii trage echipa (own) sau adversarii ei, ținând cont de acasă/deplasare
  const rate = (team: number, own: boolean) => {
    const v = list.filter((m) => m.home_id === team || m.away_id === team).slice(0, 15);
    if (v.length < 5) return null;
    let got = 0, exp = 0;
    for (const m of v) { const h = (m.home_id === team) === own; got += m[(h ? "home_" : "away_") + kind]; exp += h ? mh : ma; }
    return { raw: got / exp, used: (v.length * (got / exp) + TEAM_PULL) / (v.length + TEAM_PULL) };
  };
  const a = rate(home, true), b = rate(away, false), c = rate(away, true), d = rate(home, false);
  if (!a || !b || !c || !d) return null;
  const over = (mu: number, spread: number, line: number) => mu <= 0 ? 0 : 1 - spreadDist(mu, spread, Math.floor(line)).reduce((s, x) => s + x, 0);
  const make = (used: number, raw: number, mean: number, who: "total" | "team") => SHOT_LINES[kind][who].map((line) => ({
    line, p: pct(over(used, SPREAD[kind][who], line)), own: pct(over(raw, SPREAD[kind][who], line)),
    league: pct(over(mean, SPREAD[kind][who], line)), avg: used, mean }));
  const h = mh * a.used * b.used, w = ma * c.used * d.used, h0 = mh * a.raw * b.raw, w0 = ma * c.raw * d.raw;
  return { total: make(h + w, h0 + w0, mh + ma, "total"), home: make(h, h0, mh, "team"), away: make(w, w0, ma, "team") };
}

// pronosticurile care se pot alege din listă (rezultatul vine automat)
const lines = (k: string, list: number[]) => list.map((l) => `${k}_${l}`);
export const CODES: string[] = [
  ...lines("ht", [0.5, 1.5]), ...lines("goals", [0.5, 1.5, 2.5, 3.5, 4.5]), ...Object.keys(LABELS),
  ...lines("corners", [7.5, 8.5, 9.5, 10.5, 11.5, 12.5]), ...lines("cards", [2.5, 3.5, 4.5, 5.5, 6.5]),
  "hcards_1.5", "acards_1.5",
  ...(["shots", "sot"] as const).flatMap((k) => [...lines(k, [...SHOT_LINES[k].total]), ...lines("h" + k, [...SHOT_LINES[k].team]), ...lines("a" + k, [...SHOT_LINES[k].team])]),
];
