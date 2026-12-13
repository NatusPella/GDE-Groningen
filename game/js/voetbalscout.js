// Scouting (#1374 V5): een speler op de transfermarkt toont zijn rating, maar zijn talenten en zijn plafond (potentieel) blijven verborgen tot je hem laat scouten.
// Mevrouw De Vries-Jansen (de scout uit footballstory.js) scout elk seizoen een speler gratis (de tip); de rest kost geld uit je eigen zak.
// Puur: de staat is `c.scouted` ({ [spelerId]: seizoensnummer }), de prijs gaat via de aanroeper (voetbalcarrierelive.js scoutPlayer).
// Samen spelen: scouting is van de speler zelf (eigen carrière, eigen markt); anderen zien niets en er gaat niets over het net.
import { TALENTS, playerRating } from './voetbalplayers.js';

export const SCOUT_NAME = 'Mevrouw De Vries-Jansen';
export const SCOUT_COST = 150;          // per speler, uit de eigen zak van de speler
export const MAX_SCOUTED = 30;          // wat een save bewaart

export const scoutedOf = (c) => (c && c.scouted && typeof c.scouted === 'object' ? c.scouted : {});
export const isScouted = (c, id) => Number.isInteger(scoutedOf(c)[id]);

// De gratis tip van dit seizoen: de speler op de markt met het hoogste plafond die nog niet gescout is (deterministisch), of null.
export function freeTip(c) {
  if (!c || !c.market || !Array.isArray(c.market.pool)) return null;
  if (scoutedOf(c)[`tip${c.seasonNr}`] != null) return null;
  const lijst = c.market.pool.filter((p) => !isScouted(c, p.id)).sort((a, b) => (b.pot | 0) - (a.pot | 0) || (a.id < b.id ? -1 : 1));
  return lijst[0] || null;
}

// Scout een speler van de markt. free = de tip van de scout. Geeft { ok, career, cost, report } of { ok: false, reason }.
export function scout(c, playerId, { free = false } = {}) {
  if (!c || !c.started) return { ok: false, reason: 'Nog geen carrière' };
  const p = ((c.market && c.market.pool) || []).find((x) => x.id === playerId);
  if (!p) return { ok: false, reason: 'Die speler is er niet' };
  if (isScouted(c, playerId)) return { ok: false, reason: 'Die speler is al gescout' };
  if (free && !freeTip(c)) return { ok: false, reason: 'De tip van dit seizoen is al gebruikt' };
  const mark = { ...scoutedOf(c), [playerId]: c.seasonNr };
  if (free) mark[`tip${c.seasonNr}`] = c.seasonNr;
  // een save bewaart hooguit MAX_SCOUTED: de oudste seizoenen vallen eerst weg
  const keys = Object.keys(mark).sort((a, b) => mark[b] - mark[a]).slice(0, MAX_SCOUTED);
  const scouted = Object.fromEntries(keys.map((k) => [k, mark[k]]));
  return { ok: true, career: { ...c, scouted }, cost: free ? 0 : SCOUT_COST, report: reportOf(p) };
}

// Het rapport: rating, talenten (met uitleg) en het plafond, in gewone woorden.
export function reportOf(p) {
  const talenten = (p.talents || []).filter((t) => TALENTS[t]).map((t) => ({ id: t, naam: TALENTS[t].naam, uitleg: TALENTS[t].uitleg }));
  const rating = playerRating(p), plafond = Math.max(rating, p.pot | 0);
  const zin = plafond - rating >= 20 ? 'groot talent: kan veel groeien' : plafond - rating >= 10 ? 'groeit nog door' : 'is bijna uitgegroeid';
  return { rating, plafond, talenten, zin };
}

// De rij op de markt: zonder scouting alleen de rating, met scouting ook de talenten en het plafond.
export const marketHint = (c, p) => (isScouted(c, p.id) ? (() => { const r = reportOf(p); return `plafond ${r.plafond}${r.talenten.length ? ` · ${r.talenten.map((t) => t.naam).join(', ')}` : ''}`; })() : 'nog niet gescout');

// De opslag: alleen bekende sleutels met een seizoensnummer.
export function normScouted(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  for (const [k, v] of Object.entries(raw).slice(0, MAX_SCOUTED * 2)) if (/^[A-Za-z0-9:_-]{1,40}$/.test(k) && Number.isInteger(v) && v >= 0 && v < 1000) out[k] = v;
  const keys = Object.keys(out).sort((a, b) => out[b] - out[a]).slice(0, MAX_SCOUTED);
  return Object.fromEntries(keys.map((k) => [k, out[k]]));
}
