// SHRINK = cât de mult apropiem echipele de media ligii. 18 a ieșit cel mai bine pe 40 de săptămâni de meciuri reale
// (cu 5, procentele mari erau prea optimiste)
const HALF_LIFE = 180, SHRINK = 18;

// Cât din goluri se dau în prima repriză. Verificat pe 6.278 de meciuri reale din 24 de săptămâni;
// o valoare separată pentru fiecare ligă nu a ieșit mai bine.
export const HT_SHARE = 0.45;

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
    dc1xo: 0, dcx2o: 0, home2: 0, away2: 0, ggor25: 0, ggand25: 0,
    "goals_0.5": 0, "goals_4.5": 0, "ht_0.5": 0, "ht_1.5": 0, "ht_2.5": 0 };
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
    if (i + j > 0) r["goals_0.5"] += p;
    if (i + j > 4) r["goals_4.5"] += p;
    if ((i && j) || i + j > 2) r.ggor25 += p;
    if (i && j && i + j > 2) r.ggand25 += p;
  }));
  for (const k of Object.keys(r) as (keyof typeof r)[]) r[k] = pct(r[k] / sum);
  // prima repriză: aceeași medie de goluri, dar doar partea care cade până la pauză
  const ht = poisson((lh + la) * HT_SHARE, 2);
  r["ht_0.5"] = pct(1 - ht[0]); r["ht_1.5"] = pct(1 - ht[0] - ht[1]); r["ht_2.5"] = pct(1 - ht[0] - ht[1] - ht[2]);
  return { ...r, lh, la, lowData: Math.min(m.games[home], m.games[away]) < 8 };
}

export const LABELS = {
  home: "1 (gazde)", draw: "X (egal)", away: "2 (oaspeți)", over15: "Peste 1.5 goluri",
  over25: "Peste 2.5 goluri", over35: "Peste 3.5 goluri", gg: "Ambele marchează",
  ggor25: "GG sau peste 2.5 goluri", ggand25: "GG și peste 2.5 goluri",
  dc1x: "Șansă dublă 1X", dcx2: "Șansă dublă X2", dc12: "Șansă dublă 12",
  homescores: "Gazdele marchează", awayscores: "Oaspeții marchează",
  dc1xo: "1X și peste 1.5 goluri", dcx2o: "X2 și peste 1.5 goluri",
  home2: "Gazdele marchează 2+", away2: "Oaspeții marchează 2+",
  "ht_0.5": "Peste 0.5 goluri în prima repriză", "ht_1.5": "Peste 1.5 goluri în prima repriză", "ht_2.5": "Peste 2.5 goluri în prima repriză",
} as const;

// eticheta unui pronostic; cornerele și cartonașele au forma "corners_8.5"
export function pickLabel(k: string): string {
  const [kind, line] = k.split("_");
  if (!line) return LABELS[k as keyof typeof LABELS] ?? k;
  if (kind === "ugoals") return `Sub ${line} goluri`;
  if (kind in COMBO) return `${COMBO[kind]} și ${comboLabel(line)}`;
  if (line.includes("-")) return `${line} goluri${{ hgoals: " gazde", agoals: " oaspeți", ht: " în prima repriză", h2: " în a doua repriză",
    hht: " gazde în prima repriză", aht: " oaspeți în prima repriză", hh2: " gazde în a doua repriză", ah2: " oaspeți în a doua repriză" }[kind] ?? ""}`;
  const what: Record<string, string> = {
    goals: "goluri", ht: "goluri în prima repriză", h2: "goluri în a doua repriză", corners: "cornere", cards: "cartonașe", hcards: "cartonașe gazde", acards: "cartonașe oaspeți",
    hcorners: "cornere gazde", acorners: "cornere oaspeți",
    htcorners: "cornere în prima repriză", h2corners: "cornere în a doua repriză",
    hhtcorners: "cornere gazde în prima repriză", ahtcorners: "cornere oaspeți în prima repriză",
    hh2corners: "cornere gazde în a doua repriză", ah2corners: "cornere oaspeți în a doua repriză",
    shots: "șuturi", hshots: "șuturi gazde", ashots: "șuturi oaspeți",
    sot: "șuturi pe poartă", hsot: "șuturi pe poartă gazde", asot: "șuturi pe poartă oaspeți",
    fouls: "faulturi", hfouls: "faulturi gazde", afouls: "faulturi oaspeți" };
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
  fouls: { total: [18.5, 20.5, 22.5, 24.5, 26.5, 28.5], team: [8.5, 9.5, 10.5, 11.5, 12.5, 13.5] },
} as const;
// cornere pe echipă (totalul are calculul lui, în totals)
export const CORNER_LINES = { home: [2.5, 3.5, 4.5, 5.5, 6.5], away: [1.5, 2.5, 3.5, 4.5, 5.5] } as const;
// Cât de mult variază de la meci la meci față de Poisson. Cifrele sunt alese pe 6.000 de meciuri reale.
const SPREAD = { corners: { total: 1.4, team: 1.4 }, shots: { total: 1.3, team: 1.6 }, sot: { total: 1.1, team: 1.25 }, fouls: { total: 1.3, team: 1.2 } };
const TEAM_PULL = { shots: 10, sot: 10, corners: 15, fouls: 8 }; // cu câte meciuri „de ligă” amestecăm media echipei

// distribuția binomială negativă cu media mu și varianța spread * mu
function spreadDist(mu: number, spread: number, max: number) {
  const r = mu / (spread - 1), p = [Math.exp(-r * Math.log(spread))];
  for (let k = 1; k <= max; k++) p.push(p[k - 1] * ((k - 1 + r) / k) * (1 - 1 / spread));
  return p;
}
type Lines = { line: number; p: number; own: number; league: number; avg: number; mean: number }[];
export type ShotKind = keyof typeof SHOT_LINES;
export function shotLines(all: any[], home: number, away: number, kind: ShotKind): { total: Lines; home: Lines; away: Lines } | null {
  return perTeam(all, home, away, kind, { total: SHOT_LINES[kind].total, home: SHOT_LINES[kind].team, away: SHOT_LINES[kind].team });
}
export const cornerLines = (all: any[], home: number, away: number) => perTeam(all, home, away, "corners", { total: [], ...CORNER_LINES });
// Cornere pe reprize: aceeași medie, împărțită. Verificat pe 6.118 meciuri reale din sezonul 2026-27:
// 47% din cornere sunt până la pauză; o valoare separată pe ligă sau pe echipă nu a ieșit mai bine.
export const HT_CORNERS = 0.47;
export const HALF_CORNERS = {
  ht: { total: [2.5, 3.5, 4.5, 5.5], home: [1.5, 2.5, 3.5], away: [0.5, 1.5, 2.5] },
  h2: { total: [3.5, 4.5, 5.5, 6.5], home: [1.5, 2.5, 3.5], away: [1.5, 2.5, 3.5] },
} as const;
const HALF_SPREAD = { ht: { total: 1.1, team: 1.25 }, h2: { total: 1.2, team: 1.4 } };
export const halfCorners = (all: any[], home: number, away: number, half: "ht" | "h2") =>
  perTeam(all, home, away, "corners", HALF_CORNERS[half], half === "ht" ? HT_CORNERS : 1 - HT_CORNERS, HALF_SPREAD[half]);
function perTeam(all: any[], home: number, away: number, kind: ShotKind | "corners", want: Record<"total" | "home" | "away", readonly number[]>, part = 1, spread: { total: number; team: number } = SPREAD[kind]) {
  const list = all.filter((m) => m["home_" + kind] != null && m["away_" + kind] != null
    && (kind === "corners" || kind === "fouls" ? m["home_" + kind] + m["away_" + kind] > 0 : m.home_shots + m.away_shots > 0));
  const pull = TEAM_PULL[kind];
  if (list.length < 40) return null;
  const H = list.map((m) => m["home_" + kind] as number), A = list.map((m) => m["away_" + kind] as number);
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length, all_h = mean(H), all_a = mean(A);
  // de câte ori mai mult decât media ligii trage echipa (own) sau adversarii ei, ținând cont de acasă/deplasare
  const rate = (team: number, own: boolean) => {
    const v = list.filter((m) => m.home_id === team || m.away_id === team).slice(0, 15);
    if (v.length < 5) return null;
    let got = 0, exp = 0;
    for (const m of v) { const h = (m.home_id === team) === own; got += m[(h ? "home_" : "away_") + kind]; exp += h ? all_h : all_a; }
    return { raw: got / exp, used: (v.length * (got / exp) + pull) / (v.length + pull) };
  };
  const a = rate(home, true), b = rate(away, false), c = rate(away, true), d = rate(home, false);
  if (!a || !b || !c || !d) return null;
  const over = (mu: number, spread: number, line: number) => mu <= 0 ? 0 : 1 - spreadDist(mu, spread, Math.floor(line)).reduce((s, x) => s + x, 0);
  const make = (used: number, raw: number, mean: number, who: "total" | "team", lines: readonly number[]) => lines.map((line) => ({
    line, p: pct(over(used, spread[who], line)), own: pct(over(raw, spread[who], line)),
    league: pct(over(mean, spread[who], line)), avg: used, mean }));
  const mh = part * all_h, ma = part * all_a; // part = ce rămâne dintr-o repriză
  const h = mh * a.used * b.used, w = ma * c.used * d.used, h0 = mh * a.raw * b.raw, w0 = ma * c.raw * d.raw;
  return { total: make(h + w, h0 + w0, mh + ma, "total", want.total), home: make(h, h0, mh, "team", want.home), away: make(w, w0, ma, "team", want.away) };
}

// Cornere și cartonașe pe tot meciul, ca { "corners_8.5": 63.1, ... }: aceleași cifre ca pe pagina meciului
export function extraPct(past: any[], home: number, away: number): Record<string, number> {
  const team = cornerLines(past, home, away);
  const all: [string, { line: number; p: number }[] | null | undefined][] = [
    ["corners", totals(past, home, away, "corners", [7.5, 8.5, 9.5, 10.5])], ["hcorners", team?.home], ["acorners", team?.away],
    ["cards", totals(past, home, away, "cards", [3.5, 4.5, 5.5])],
    ["hcards", teamCards(past, home, away, "home", [1.5])], ["acards", teamCards(past, away, home, "away", [1.5])]];
  return Object.fromEntries(all.flatMap(([k, l]) => (l ?? []).map((x) => [`${k}_${x.line}`, x.p])));
}

// pronosticurile care se pot alege din listă (rezultatul vine automat)
const lines = (k: string, list: number[]) => list.map((l) => `${k}_${l}`);
// Rezultat și goluri, împreună: "dc1x_u4.5" = 1X și sub 4.5 goluri, "dc1x_2-4" = 1X și 2-4 goluri.
// 1X / X2 cu peste 1.5 au rămas pe codurile lor vechi: dc1xo, dcx2o
export const COMBO: Record<string, string> = { dc1x: "1X", dcx2: "X2", dc12: "12", home: "1", away: "2" };
export const COMBO_LINES = ["o1.5", "o2.5", "o3.5", "u2.5", "u3.5", "u4.5", "1-3", "1-4", "2-4", "2-5"];
export const comboLabel = (line: string) => line[0] === "o" ? `peste ${line.slice(1)} goluri`
  : line[0] === "u" ? `sub ${line.slice(1)} goluri` : `${line} goluri`;
export const comboCode = (kind: string, line: string) => line === "o1.5" && (kind === "dc1x" || kind === "dcx2") ? kind + "o" : `${kind}_${line}`;
export const UNDER = [1.5, 2.5, 3.5, 4.5];
// fără egal nu există 0-0, deci „1-4” ar fi același lucru cu „sub 4.5”
export const comboLines = (kind: string) => COMBO_LINES.filter((l) => kind === "dc1x" || kind === "dcx2" || l[0] !== "1");
const COMBO_CODES = Object.keys(COMBO).flatMap((k) => comboLines(k).map((l) => comboCode(k, l))).filter((c) => c.includes("_"));

export function comboWin(kind: string, line: string, h: number, a: number) {
  const res = { dc1x: h >= a, dcx2: h <= a, dc12: h !== a, home: h > a, away: h < a }[kind], t = h + a;
  if (line[0] === "o") return !!res && t > Number(line.slice(1));
  if (line[0] === "u") return !!res && t < Number(line.slice(1));
  const [from, to] = line.split("-").map(Number);
  return !!res && t >= from && t <= to;
}
// procentul oricărui pronostic de goluri, din mediile meciului
export function pickPct(pred: any, code: string): number | null {
  if (pred?.[code] != null) return pred[code];
  if (pred?.lh == null || pred.la == null) return null;
  const [kind, line] = code.split("_");
  // peste X goluri într-o repriză: "ht_3.5", "h2_1.5"
  if ((kind === "ht" || kind === "h2") && !line.includes("-"))
    return pct(1 - poisson(rangeMean(pred, kind), Math.floor(Number(line))).reduce((s, x) => s + x, 0));
  if (kind === "ugoals") return pct(poisson(pred.lh + pred.la, Math.floor(Number(line))).reduce((s, x) => s + x, 0));
  if (!(kind in COMBO) || !COMBO_LINES.includes(line)) return rangePct(pred, code);
  const h = poisson(pred.lh, 12), a = poisson(pred.la, 12);
  let win = 0, all = 0;
  h.forEach((x, i) => a.forEach((y, j) => { all += x * y; if (comboWin(kind, line, i, j)) win += x * y; }));
  return pct(win / all);
}
// Intervale de goluri: "goals_2-4" = între 2 și 4 goluri, cu tot cu capete
export const RANGES: Record<string, string[]> = {
  goals: ["0-2", "0-3", "1-2", "1-3", "1-4", "2-3", "2-4", "2-5", "3-4", "3-5", "3-6", "4-6"],
  hgoals: ["0-1", "0-2", "1-2", "1-3", "2-3", "2-4"], agoals: ["0-1", "0-2", "1-2", "1-3", "2-3", "2-4"],
  ht: ["0-1", "0-2", "1-2", "1-3", "2-3"], h2: ["0-1", "0-2", "1-2", "1-3", "2-3", "2-4"],
  hht: ["0-1", "1-2", "1-3", "2-3"], aht: ["0-1", "1-2", "1-3", "2-3"], hh2: ["0-1", "1-2", "1-3", "2-3"], ah2: ["0-1", "1-2", "1-3", "2-3"],
};
export const RANGE_CODES = Object.entries(RANGES).flatMap(([k, l]) => l.map((r) => `${k}_${r}`));
// câte goluri așteptăm în medie: h = gazde, a = oaspeți; ht / h2 = prima / a doua repriză
export function rangeMean({ lh, la }: { lh: number; la: number }, kind: string) {
  const goals = kind.length > 2 && kind[0] === "h" ? lh : kind[0] === "a" ? la : lh + la;
  return goals * (kind.endsWith("ht") ? HT_SHARE : kind.endsWith("h2") ? 1 - HT_SHARE : 1);
}
// procentul unui interval, din mediile de goluri ale meciului
export function rangePct(pred: any, code: string): number | null {
  const [kind, range] = code.split("_");
  if (pred?.lh == null || pred.la == null || !RANGES[kind]?.includes(range)) return null;
  const [from, to] = range.split("-").map(Number);
  return pct(poisson(rangeMean(pred, kind), to).slice(from).reduce((s, x) => s + x, 0));
}
export const CODES: string[] = [
  ...lines("goals", [0.5, 1.5, 2.5, 3.5, 4.5]), ...lines("ugoals", UNDER), ...Object.keys(LABELS), "ht_3.5", ...lines("h2", [0.5, 1.5, 2.5]),
  ...lines("corners", [7.5, 8.5, 9.5, 10.5, 11.5, 12.5]), ...lines("cards", [2.5, 3.5, 4.5, 5.5, 6.5]),
  ...lines("hcorners", [...CORNER_LINES.home]), ...lines("acorners", [...CORNER_LINES.away]),
  ...(["ht", "h2"] as const).flatMap((k) => [...lines(k + "corners", [...HALF_CORNERS[k].total]), ...lines(`h${k}corners`, [...HALF_CORNERS[k].home]), ...lines(`a${k}corners`, [...HALF_CORNERS[k].away])]),
  "hcards_1.5", "acards_1.5", ...RANGE_CODES, ...COMBO_CODES,
  ...(["shots", "sot", "fouls"] as const).flatMap((k) => [...lines(k, [...SHOT_LINES[k].total]), ...lines("h" + k, [...SHOT_LINES[k].team]), ...lines("a" + k, [...SHOT_LINES[k].team])]),
];
// în listă nu arătăm de două ori același pronostic (goals_2.5 = over25); cele vechi se validează în continuare
export const PICK_LIST = CODES.filter((c) => !["goals_1.5", "goals_2.5", "goals_3.5"].includes(c));
