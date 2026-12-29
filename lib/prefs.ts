// Notificările și starea lor până când utilizatorul alege altceva din Setări (la fel ca în tabelul notify_prefs)
export const DEFAULTS = { match_start: true, goal: true, half_time: false, full_time: true, macheta: true, live: true, tickets: true, daily: true, news: true, game: true, special: true };
export type Pref = keyof typeof DEFAULTS;
