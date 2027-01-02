// Estimări live: ce mai e de jucat, plecând de la golurile așteptate înainte de meci
function poisson(l: number, max = 25) {
  const p = [Math.exp(-l)];
  for (let k = 1; k <= max; k++) p.push((p[k - 1] * l) / k);
  return p;
}
const atLeast = (l: number, n: number) => 1 - poisson(l).slice(0, Math.max(n, 0)).reduce((a, b) => a + b, 0);
const pc = (x: number) => Math.round(Math.min(Math.max(x, 0), 1) * 100) + "%";

export default function LiveOdds({ m, home, away }: { m: any; home: string; away: string }) {
  if (!["1H", "HT", "2H"].includes(m.status) || !m.pred?.lh || m.elapsed == null) return null;
  const min = m.status === "HT" ? 45 : m.elapsed;
  const left = Math.max(95 - min, 2); // cu tot cu prelungiri
  const h = m.live_home ?? 0, a = m.live_away ?? 0;
  const lh = (m.pred.lh * left) / 95, la = (m.pred.la * left) / 95;

  let win = 0, draw = 0, lose = 0;
  poisson(lh).forEach((x, i) => poisson(la).forEach((y, j) => {
    if (h + i > a + j) win += x * y; else if (h + i === a + j) draw += x * y; else lose += x * y;
  }));
  const rows: [string, number][] = [
    [`Peste ${h + a + 0.5} goluri`, atLeast(lh + la, 1)],
    [`Peste ${h + a + 1.5} goluri`, atLeast(lh + la, 2)],
  ];
  if (!h || !a) rows.push(["Ambele marchează", (h ? 1 : atLeast(lh, 1)) * (a ? 1 : atLeast(la, 1))]);

  // ritmul din meci, amestecat cu o medie obișnuită (10 cornere, 4.2 cartonașe)
  for (const [key, word, avg] of [["Cornere", "cornere", 10], ["Cartonașe galbene", "galbene", 4.2]] as const) {
    const s = m.live_stats?.[key];
    if (!s) continue;
    const now = s[0] + s[1];
    const rest = ((now + avg / 2) / (min + 45)) * left;
    rows.push([`Peste ${now + 1.5} ${word}`, atLeast(rest, 2)], [`Peste ${now + 2.5} ${word}`, atLeast(rest, 3)]);
  }

  const final: [string, number][] = [[home, win], ["Egal", draw], [away, lose]], top = Math.max(win, draw, lose);
  return (
    <div className="est">
      <h3>Estimări live<small>Cum se poate termina, după scor și timpul rămas</small></h3>
      <div className="f">{final.map(([n, v], i) => <span key={i} className={v === top ? "up" : ""}><small>{n}</small><b>{pc(v)}</b></span>)}</div>
      {rows.map(([n, v]) => <div className="l" key={n}><span>{n}<b>{pc(v)}</b></span><i aria-hidden><em style={{ width: pc(v) }} /></i></div>)}
    </div>
  );
}
