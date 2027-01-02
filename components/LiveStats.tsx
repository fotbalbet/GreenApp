// Statisticile din timpul meciului, cu bare față în față: gazdele în stânga, oaspeții în dreapta
const ROWS: [string, string, string?][] = [
  ["xG", "Goluri așteptate (xG)"], ["Posesie %", "Posesie"], ["Șuturi", "Total șuturi"],
  ["Șuturi pe poartă", "Șuturi pe poartă"], ["Cornere", "Cornere"], ["Faulturi", "Faulturi", "flat"],
  ["Cartonașe galbene", "Cartonașe galbene", "yel"], ["Cartonașe", "Cartonașe", "yel"], ["Cartonașe roșii", "Cartonașe roșii", "red"],
];

export default function LiveStats({ stats, home, away }: { stats: Record<string, number[]> | null | undefined; home?: string; away?: string }) {
  const rows = ROWS.filter(([k]) => stats?.[k] && (k !== "Cartonașe roșii" || stats[k][0] + stats[k][1] > 0));
  if (!rows.length) return null;
  return (
    <div className="lst">
      {home && away && <div className="tms"><b>{home}</b><b>{away}</b></div>}
      {rows.map(([k, label, tone]) => {
        const [h, a] = stats![k], sum = h + a || 1;
        const show = (v: number) => k === "xG" ? v.toFixed(2) : k === "Posesie %" ? `${v}%` : v;
        return (
          <div key={k} className={tone}>
            <span><b className={h > a ? "up" : ""}>{show(h)}</b><small>{label}</small><b className={a > h ? "up" : ""}>{show(a)}</b></span>
            <i aria-hidden><em className={h > a ? "up" : ""} style={{ width: `${h / sum * 100}%` }} /></i>
            <i aria-hidden><em className={a > h ? "up" : ""} style={{ width: `${a / sum * 100}%` }} /></i>
          </div>
        );
      })}
    </div>
  );
}
