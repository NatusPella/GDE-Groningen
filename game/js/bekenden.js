// Ze kennen je (golf4-g2-npc, audit3 pakket A): tellers van hoe vaak deze speler een vaste bewoner of een winkel- en baliepand
// ontmoette, op verschillende speldagen, plus de zinnen die daaruit volgen. Puur: geen DOM, geen wereld, geen klok; de opslag wordt
// meegegeven (bekendenlive.js). Een nieuwe dag telt één keer per bewoner of pand, zodat drie keer groeten op één middag nog geen
// vriendschap is.
//
// Samen spelen: per speler en per apparaat, ook voor een gast (zijn eigen opslag, zijn eigen scherm); nooit in de verhaalsave en nooit
// over het net. Wat een winkelier of bewoner zegt hangt van de eigen teller en reputatie van wie er staat, niet van de host.
import { devWarn } from './devwarn.js';

export const BEKENDEN_VERSION = 1;
export const KENNEN_VAST = 3;      // zoveel verschillende dagen: een vaste klant, een bekende
export const KENNEN_GOED = 7;      // en dit: een goede bekende
const MAX_ENTRIES = 300;           // per soort: de oudste vallen af, de opslag blijft klein

export const emptyBekenden = () => ({ v: BEKENDEN_VERSION, bewoner: {}, pand: {} });
const fin = (x, d = 0) => (Number.isFinite(x) ? x : d);

function cleanKind(m) {
  const out = {};
  if (!m || typeof m !== 'object') return out;
  for (const [k, e] of Object.entries(m)) {
    if (!Array.isArray(e) || !Number.isFinite(e[0]) || e[0] < 1) continue;
    out[String(k).slice(0, 40)] = [Math.min(999, Math.floor(e[0])), Number.isFinite(e[1]) ? Math.floor(e[1]) : -1];
  }
  return out;
}
// Alles wat niet klopt leest als leeg (nooit een fout).
export function readBekenden(raw) {
  const s = raw && typeof raw === 'object' ? raw : null;
  if (!s) return emptyBekenden();
  return { v: BEKENDEN_VERSION, bewoner: cleanKind(s.bewoner), pand: cleanKind(s.pand) };
}

// Hoe vaak (op verschillende dagen) deze speler hem of het al ontmoette.
export function metCount(state, soort, key) {
  const s = readBekenden(state);
  const e = s[soort] && s[soort][String(key)];
  return e ? e[0] : 0;
}

// Een ontmoeting op speldag `day`: telt één keer per dag. Geeft een nieuwe stand (de oude blijft heel).
export function noteMet(state, soort, key, day) {
  const s = readBekenden(state);
  if (soort !== 'bewoner' && soort !== 'pand') return s;
  const k = String(key).slice(0, 40), d = Number.isFinite(day) ? Math.floor(day) : -1;
  const m = { ...s[soort] };
  const e = m[k];
  if (e && d >= 0 && e[1] === d) return s;                        // vandaag al geteld
  m[k] = [Math.min(999, (e ? e[0] : 0) + 1), d];
  const keys = Object.keys(m);
  if (keys.length > MAX_ENTRIES) {                                  // de minst bekende valt af
    keys.sort((a, b) => m[a][0] - m[b][0] || m[a][1] - m[b][1]);
    for (let i = 0; i < keys.length - MAX_ENTRIES; i++) delete m[keys[i]];
  }
  return { ...s, [soort]: m };
}

// ---- winkeliers en baliepersoneel: een tweede lijst voor wie vaak komt, en een zin bij een slechte naam of sterren ----
export const VAST_LINES = ['Zelfde als altijd?', 'Daar is onze vaste klant weer!', 'Mooi dat u er weer bent.'];
export const GOED_LINES = ['U hoort hier bijna bij het meubilair.', 'Voor u maak ik het extra mooi.', 'Hé, de beste klant van de straat!'];
export const WANTED_LINES = ['Ik heb niks gezien, hoor.', 'Ik weet van niks. Echt niet.', 'Ik hoor niks en ik zie niks.'];
export const SHADY_LINES = ['Ik heb u wel gezien, hoor.', 'Houd uw handen maar in uw zakken.', 'Netjes betalen, hè?'];
export const SHADY_BELOW = 30;     // reputatie waaronder een winkelier je wantrouwt

// De zin van wie achter de balie staat, of null (dan zegt de balie zijn gewone zin). bezoeken = metCount('pand', zaad) VOOR dit
// bezoek; sterren = world.wanted; score = reputatie (0..100); roll 0..1 kiest uit de lijst.
export function clerkKnowsLine({ bezoeken = 0, sterren = 0, score = 50, roll = 0 } = {}) {
  const pick = (l) => l[Math.floor(Math.max(0, Math.min(0.999999, fin(roll))) * l.length)];
  if (sterren > 0) return pick(WANTED_LINES);
  if (score < SHADY_BELOW) return pick(SHADY_LINES);
  if (bezoeken >= KENNEN_GOED) return pick(GOED_LINES);
  if (bezoeken >= KENNEN_VAST) return pick(VAST_LINES);
  return null;
}

// ---- opslag per speler: { v, perSpeler: { <id>: stand } } onder KEYS.bekenden (storagekeys.js) ----
export function loadBekenden(storage, key, playerId = 'lokaal') {
  try {
    const raw = storage && storage.getItem ? storage.getItem(key) : null;
    const j = raw ? JSON.parse(raw) : null;
    return readBekenden(j && j.perSpeler ? j.perSpeler[playerId] : null);
  } catch (e) { return emptyBekenden(); }
}
export function saveBekenden(storage, key, state, playerId = 'lokaal') {
  try {
    if (!storage || !storage.setItem) return false;
    let j = { v: BEKENDEN_VERSION, perSpeler: {} };
    try { const raw = storage.getItem ? storage.getItem(key) : null; if (raw) j = JSON.parse(raw) || j; } catch (e) { devWarn('bekenden', e); /* een kapotte opslag wordt overschreven */ }
    const per = { ...(j && typeof j.perSpeler === 'object' && j.perSpeler ? j.perSpeler : {}), [playerId]: readBekenden(state) };
    storage.setItem(key, JSON.stringify({ v: BEKENDEN_VERSION, perSpeler: per }));
    return true;
  } catch (e) { return false; }
}
