export const LIVE = ["1H", "HT", "2H", "ET", "BT", "P", "INT"];

export const isLive = (m: any) =>
  LIVE.includes(m.status) && Date.now() - Date.parse(m.kickoff) < 4 * 36e5;

export const minute = (m: any) =>
  m.status === "HT" ? "Pauză" : m.status === "P" ? "Pen." : `${m.elapsed ?? ""}'`;
