export const LIVE = ["1H", "HT", "2H", "ET", "BT", "P", "INT"];

export const isLive = (m: any) =>
  LIVE.includes(m.status) && Date.now() - Date.parse(m.kickoff) < 4 * 36e5;

export const minute = (m: any) =>
  m.status === "HT" ? "Pauză" : m.status === "P" ? "Pen." : `${m.elapsed ?? ""}'`;

// amânat, anulat sau întrerupt: nu se mai joacă la ora din listă
export const offLabel = (m: any) => m.home_goals !== null && m.home_goals !== undefined ? "" : ({ PST: "Amânat", CANC: "Anulat", ABD: "Oprit", SUSP: "Oprit" } as Record<string, string>)[m.status] ?? "";
