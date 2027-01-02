import { HT_CORNERS, HT_SHARE, poisson } from "@/lib/calcul";
import { itemResult } from "@/lib/result";

// Mai multe pronosticuri pe același meci. Nu se pot înmulți pur și simplu: golurile, șuturile și cornerele se leagă între ele.
// Cât de mult, măsurat pe 6.702 meciuri reale (feb.–aug. 2026) și verificat pe alte 4.733 (sept.–dec. 2026).
// Ordinea: goluri, cornere, cartonașe, șuturi, șuturi pe poartă, faulturi; câte două, gazde și oaspeți.
const KINDS = ["goals", "corners", "cards", "shots", "sot", "fouls"];
const SAME = [ // aceeași echipă
  [1, -0.09, -0.02, 0.19, 0.57, 0.02],
  [-0.09, 1, -0.07, 0.47, 0.21, -0.08],
  [-0.02, -0.07, 1, -0.09, -0.05, 0.33],
  [0.19, 0.47, -0.09, 1, 0.61, -0.08],
  [0.57, 0.21, -0.05, 0.61, 1, -0.04],
  [0.02, -0.08, 0.33, -0.08, -0.04, 1]];
const OTHER = [ // o echipă cu cealaltă
  [0, 0.04, 0.02, 0.04, 0, -0.07],
  [0.04, -0.22, 0.03, -0.23, -0.1, -0.04],
  [0.02, 0.03, 0.2, 0.07, 0.05, 0.08],
  [0.04, -0.23, 0.07, -0.25, -0.11, -0.05],
  [0, -0.1, 0.05, -0.11, -0.06, -0.06],
  [-0.07, -0.04, 0.08, -0.05, -0.06, 0.08]];
const DIM = 12, DRAWS = 20000;

// un pronostic pe statistici: ce numără și pentru cine; null = e pe goluri
const stat = (pick: string) => {
  const r = /^([ha]?)(ht|h2)?(corners|cards|shots|sot|fouls)_/.exec(pick);
  return r && { side: r[1], half: r[2], k: KINDS.indexOf(r[3]) };
};

// inversa distribuției normale (Acklam), suficient de exactă aici
function inv(p: number): number {
  if (p <= 0) return -9;
  if (p >= 1) return 9;
  if (p > 0.5) return -inv(1 - p);
  if (p < 0.02425) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((-0.007784894002430293 * q - 0.3223964580411365) * q - 2.400758277161838) * q - 2.549732539343734) * q + 4.374664141464968) * q + 2.938163982698783)
      / ((((0.007784695709041462 * q + 0.3224671290700398) * q + 2.445134137142996) * q + 3.754408661907416) * q + 1);
  }
  const q = p - 0.5, r = q * q;
  return (((((-39.69683028665376 * r + 220.9460984245205) * r - 275.9285104469687) * r + 138.357751867269) * r - 30.66479806614716) * r + 2.506628277459239) * q
    / (((((-54.47609879822406 * r + 161.5858368580409) * r - 155.6989798598866) * r + 66.80131188771972) * r - 13.28068155288572) * r + 1);
}

// 20.000 de meciuri simulate, aceleași de fiecare dată, ca procentul să nu se schimbe singur
let cache: { z: Float32Array; u: Float32Array; e: Float32Array } | null = null;
function draws() {
  if (cache) return cache;
  const R = Array.from({ length: DIM }, (_, i) => Array.from({ length: DIM }, (_, j) => (i % 2 === j % 2 ? SAME : OTHER)[i >> 1][j >> 1]));
  const L = R.map((r) => r.map(() => 0));
  for (let i = 0; i < DIM; i++) for (let j = 0; j <= i; j++) {
    const s = R[i][j] - L[i].slice(0, j).reduce((a, x, k) => a + x * L[j][k], 0);
    L[i][j] = i === j ? Math.sqrt(s) : s / L[j][j];
  }
  let seed = 20270101;
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const z = new Float32Array(DRAWS * DIM), u = new Float32Array(DRAWS * 2), e = new Array(DIM);
  for (let n = 0; n < DRAWS; n++) {
    for (let i = 0; i < DIM; i++) e[i] = inv(rnd());
    for (let i = 0; i < DIM; i++) { let s = 0; for (let j = 0; j <= i; j++) s += L[i][j] * e[j]; z[n * DIM + i] = s; }
    u[n * 2] = rnd(); u[n * 2 + 1] = rnd();
  }
  // partea din cornerele unei reprize care nu se vede în totalul meciului
  const half = new Float32Array(DRAWS * 2).map(() => inv(rnd()));
  return (cache = { z, u, e: half });
}

// șansa să dea i goluri în prima repriză și j în a doua, pentru o echipă
const halves = (l: number) => {
  const a = poisson(l * HT_SHARE, 7), b = poisson(l * (1 - HT_SHARE), 9);
  return a.flatMap((x, i) => b.map((y, j) => ({ ht: i, all: i + j, p: x * y })));
};
const wins = (goals: string[], h: { ht: number; all: number }, a: { ht: number; all: number }) => {
  const fixtures = { status: "FT", home_goals: h.all, away_goals: a.all, home_ht: h.ht, away_ht: a.ht };
  return goals.every((pick) => itemResult({ pick, fixtures }) === true);
};

export type Leg = { pick: string; probability: number };
// Șansa (în procente) să iasă toate pronosticurile de pe același meci. pred = mediile de goluri ale meciului.
const seen = new Map<string, number | null>();
export function jointPct(legs: Leg[], pred: { lh: number; la: number } | null | undefined): number | null {
  if (!legs.length) return null;
  if (legs.length === 1) return legs[0].probability;
  const key = `${pred?.lh} ${pred?.la} ` + legs.map((l) => `${l.pick} ${l.probability}`).sort().join();
  if (!seen.has(key)) { if (seen.size > 500) seen.clear(); seen.set(key, compute(legs, pred)); }
  return seen.get(key)!;
}
function compute(legs: Leg[], pred: { lh: number; la: number } | null | undefined): number | null {
  const goals = legs.filter((l) => !stat(l.pick)).map((l) => l.pick), stats = legs.filter((l) => stat(l.pick));
  if (goals.length && (pred?.lh == null || pred.la == null)) return null;
  const H = goals.length ? halves(pred!.lh) : [], A = goals.length ? halves(pred!.la) : [];
  // doar goluri: se adună exact toate scorurile posibile
  let onlyGoals = 0;
  const good = new Map<string, boolean>(), ok = (h: (typeof H)[number], a: (typeof A)[number]) => {
    const k = `${h.ht}.${h.all}.${a.ht}.${a.all}`;
    let v = good.get(k);
    if (v === undefined) good.set(k, v = wins(goals, h, a));
    return v;
  };
  if (goals.length) for (const h of H) if (h.p > 1e-6) for (const a of A) if (a.p > 1e-6 && ok(h, a)) onlyGoals += h.p * a.p;
  // un singur pronostic pe goluri: rămâne procentul lui, cel văzut când a fost ales
  if (goals.length === 1 && onlyGoals > 0) onlyGoals = legs.find((l) => l.pick === goals[0])!.probability / 100;
  const least = Math.min(...legs.map((l) => l.probability));
  const round = (x: number) => Math.min(Math.round(x * 10) / 10, least);
  if (!stats.length) return round(onlyGoals * 100);
  if (goals.length && onlyGoals === 0) return 0;

  const { z, u, e } = draws();
  const A1 = Math.sqrt(HT_CORNERS), A2 = Math.sqrt(1 - HT_CORNERS);
  const cum = (l: number) => { let s = 0; return poisson(l, 16).map((p) => inv(Math.min(1, s += p))); };
  const ch = goals.length ? cum(pred!.lh) : [], ca = goals.length ? cum(pred!.la) : [];
  const split = [...Array(17)].map((_, n) => { // câte din n goluri cad în prima repriză
    let s = 0, c = (1 - HT_SHARE) ** n;
    return [...Array(n + 1)].map((_, k) => { s += c; c *= ((n - k) / (k + 1)) * (HT_SHARE / (1 - HT_SHARE)); return s; });
  });
  const need = stats.map((l) => { const { side, half, k } = stat(l.pick)!; return { side, half, i: k * 2, sd: Math.sqrt(2 + 2 * OTHER[k][k]), from: inv(1 - l.probability / 100) }; });
  const draw = (x: number, c: number[], half: number) => {
    let n = 0; while (n < 16 && x > c[n]) n++;
    let ht = 0; while (ht < n && half > split[n][ht]) ht++;
    return { ht, all: n, p: 1 };
  };
  let both = 0, onlyG = 0, onlyS = 0;
  for (let n = 0; n < DRAWS; n++) {
    const o = n * DIM;
    const s = need.every(({ side, half, i, sd, from }) => {
      const v = side === "h" ? z[o + i] : side === "a" ? z[o + i + 1] : (z[o + i] + z[o + i + 1]) / sd;
      if (!half) return v > from;
      const own = side === "h" ? e[n * 2] : side === "a" ? e[n * 2 + 1] : (e[n * 2] + e[n * 2 + 1]) / Math.SQRT2;
      return (half === "ht" ? A1 * v + A2 * own : A2 * v - A1 * own) > from;
    });
    const g = !goals.length || ok(draw(z[o], ch, u[n * 2]), draw(z[o + 1], ca, u[n * 2 + 1]));
    if (s) onlyS++; if (g) onlyG++; if (s && g) both++;
  }
  if (!goals.length) return round(both / DRAWS * 100);
  // partea de goluri e știută exact; din simulare luăm doar legătura dintre goluri și restul
  return onlyG ? round(onlyGoals * 100 * both / onlyG) : 0;
}


// Șansa unui pronostic pe goluri într-un meci deja început: golurile date rămân, iar cele care mai pot veni depind de minutele rămase.
// null = nu e pe goluri sau nu avem scorul de la pauză
export function livePct(m: any, pick: string): number | null {
  const { lh, la } = m.pred ?? {};
  if (stat(pick) || lh == null || la == null || !["1H", "HT", "2H"].includes(m.status) || m.elapsed == null || m.live_home == null || m.live_away == null) return null;
  const first = m.status === "1H", ht = first ? [m.live_home, m.live_away] : [m.home_ht, m.away_ht];
  if (ht[0] == null && /^[ha]?(ht|h2)_/.test(pick)) return null;
  // minutele „rămase” ies din 24.399 de meciuri: câte goluri s-au mai dat după minutul 15, 30, 40, 60, 75 și 85
  const now = first ? HT_SHARE * Math.max(49.5 - m.elapsed, 1) / 49.5 : 0;
  const later = (1 - HT_SHARE) * (m.status === "2H" ? Math.min(1, Math.max(96 - m.elapsed, 1) / 51) : 1);
  const h1 = poisson(lh * now, 6), a1 = poisson(la * now, 6), h2 = poisson(lh * later, 8), a2 = poisson(la * later, 8);
  let win = 0, all = 0;
  h1.forEach((p1, i) => a1.forEach((p2, j) => h2.forEach((p3, k) => a2.forEach((p4, l) => {
    const p = p1 * p2 * p3 * p4;
    if (p < 1e-9) return;
    const fixtures = { status: "FT", home_ht: ht[0] == null ? null : ht[0] + i, away_ht: ht[1] == null ? null : ht[1] + j,
      home_goals: m.live_home + i + k, away_goals: m.live_away + j + l };
    const r = itemResult({ pick, fixtures });
    if (r !== null) { all += p; if (r) win += p; }
  }))));
  return all ? Math.round(win / all * 1000) / 10 : null;
}
