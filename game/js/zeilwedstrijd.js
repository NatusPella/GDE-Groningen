// Wedstrijdregels voor het zeilen (#1636): vlagen als donkere banen op het water, een startlijn met een vrije aanloop en een straf voor te
// vroeg over de lijn, de doelstreep van de finish en de keuze wie de schoot zelf bedient. Pure functies zonder DOM en zonder THREE
// (scripts/zeilwedstrijd_test.mjs). Alles is zomer en zonder leed: te vroeg starten kost seconden, geen schade.
// Samen spelen: de vlagen zijn een vaste functie van plek en tijd, dus iedereen ziet en voelt dezelfde banen; de straf staat bij wie hem kreeg
// (de host houdt hem per deelnemer bij, zoals de tonnen en de tijd); een gast zonder schootstoetsen krijgt de beste trim, dus niemand verliest door zijn invoer.
import { wrap } from './zeilrules.js';

export const VLAAG = { min: 0.72, max: 1.38, schaal: 90, snelheid: 0.8, donker: 1.1 };   // m: de maat van een vlaag; deel van de windsnelheid waarmee ze meedrijven
export const START = { aftel: 12, straf: 5 };                                              // s aanloop en s straf voor te vroeg
export const FINISH_HALF = 22;                                                             // m: halve breedte van de doelstreep

const hash = (i, j) => { let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const smooth = (t) => t * t * (3 - 2 * t);
// waardeverloop (value noise) op een raster, zacht tussen de hoeken
function ruis(x, y) {
  const i = Math.floor(x), j = Math.floor(y), fx = smooth(x - i), fy = smooth(y - j);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}

// De vlaagfactor op een plek en tijdstip (0,72 tot 1,38): het patroon drijft met de wind mee. wind.dir is waar de wind vandaan komt.
export function vlaagFactor(x, y, t, wind) {
  if (!wind || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(t)) return 1;
  const naar = (wind.dir ?? 0) + Math.PI, v = (wind.speed || 0) * VLAAG.snelheid;
  const px = x - Math.cos(naar) * v * t, py = y - Math.sin(naar) * v * t;
  const n = 0.65 * ruis(px / VLAAG.schaal, py / VLAAG.schaal) + 0.35 * ruis(px / (VLAAG.schaal * 0.37) + 31, py / (VLAAG.schaal * 0.37) + 17);
  return VLAAG.min + (VLAAG.max - VLAAG.min) * n;
}
export const vlaagWind = (wind, x, y, t) => (wind ? { ...wind, speed: wind.speed * vlaagFactor(x, y, t, wind) } : wind);
export const isDonker = (factor) => factor >= VLAAG.donker;

// De donkere banen rond een punt voor de tekenlaag: vlakke plekken waar de factor boven de drempel ligt, op een raster van `stap` meter.
export function vlaagPlekken(cx, cy, t, wind, { straal = 140, stap = 28 } = {}) {
  const uit = [];
  for (let x = -straal; x <= straal; x += stap) for (let y = -straal; y <= straal; y += stap) {
    if (Math.hypot(x, y) > straal) continue;
    const px = Math.round((cx + x) / stap) * stap, py = Math.round((cy + y) / stap) * stap;
    const f = vlaagFactor(px, py, t, wind);
    if (isDonker(f)) uit.push({ x: px, y: py, sterkte: Math.round(Math.min(1, (f - VLAAG.donker) / (VLAAG.max - VLAAG.donker)) * 100) / 100 });
  }
  return uit;
}

// De startlijn en de doelstreep van een baan (tonnen[0], tonnen[1]): de lijn staat dwars op de eerste etappe, op de eerste ton.
export function startLijn(tonnen, voor = 18) {
  const b0 = tonnen && tonnen[0], b1 = (tonnen && tonnen[1]) || b0;
  if (!b0) return null;
  const a = Math.atan2(b1.y - b0.y, b1.x - b0.x), nx = -Math.sin(a), ny = Math.cos(a);
  const cx = b0.x - Math.cos(a) * voor, cy = b0.y - Math.sin(a) * voor;
  return { hoek: a, midden: { x: cx, y: cy }, a: { x: cx + nx * FINISH_HALF, y: cy + ny * FINISH_HALF }, b: { x: cx - nx * FINISH_HALF, y: cy - ny * FINISH_HALF }, kant: { x: Math.cos(a), y: Math.sin(a) } };
}
// Aan welke kant van de lijn ligt een punt: positief = de kant van de baan (voorbij de lijn), negatief = de aanloop.
export const lijnKant = (lijn, x, y) => (lijn ? (x - lijn.midden.x) * lijn.kant.x + (y - lijn.midden.y) * lijn.kant.y : 0);

// Een deelnemer bij de start: de stand leeft per deelnemer. stapStart geeft de gebeurtenissen van dit beeld ('vroeg' een keer per overtreding).
export const maakStart = () => ({ vorig: null, straf: 0, vroeg: 0, binnen: false });
export function stapStart(st, lijn, x, y, aftelRest) {
  const ev = [];
  if (!lijn || !st) return ev;
  const kant = lijnKant(lijn, x, y);
  if (aftelRest > 0) {
    // voor het startschot: er over heen vaar je te vroeg, terug erachter mag altijd (de straf telt maar een keer per overtreding)
    if (kant > 0 && !st.binnen) { st.binnen = true; st.vroeg++; st.straf += START.straf; ev.push({ type: 'vroeg', straf: START.straf }); }
    else if (kant <= 0 && st.binnen) { st.binnen = false; ev.push({ type: 'terug' }); }
  } else if (st.vorig !== null && st.vorig <= 0 && kant > 0 && !st.gestart) { ev.push({ type: 'start' }); }
  if (aftelRest <= 0) st.gestart = true;
  st.vorig = kant;
  return ev;
}
export const startTekst = (ev) => (ev.type === 'vroeg' ? `Te vroeg over de lijn: ${ev.straf} seconden erbij. Vaar terug achter de lijn` : ev.type === 'terug' ? 'Weer achter de lijn: goed zo' : ev.type === 'start' ? 'Gestart!' : '');
// De eindtijd met de straf erbij.
export const tijdMetStraf = (tijd, st) => (Number.isFinite(tijd) ? tijd + (st && st.straf ? st.straf : 0) : tijd);

// Wie de schoot zelf bedient: de speler zelf (Q en Z) behalve in de ontspannen stand; een gast heeft geen schootstoetsen (zeilvaren.js), dus
// zijn schoot staat automatisch op de beste stand, in elke stand. 'hand' = de eigen trim telt, 'auto' = besteTrim.
export function trimModus({ gast = false, stand = 'standaard' } = {}) { return gast || stand === 'ontspannen' ? 'auto' : 'hand'; }

// De windwijzer op het water voor het wimpeltje: waar de wimpel heen wappert ten opzichte van de boot staat in zeilbeeld.js wimpelHoek.
// Hier de streepjes op het water: korte lijnen langs de windrichting, dichter en langer bij meer wind (voor de tekenlaag).
export function windStrepen(cx, cy, t, wind, { n = 14, straal = 60 } = {}) {
  if (!wind) return [];
  const naar = (wind.dir ?? 0) + Math.PI, lengte = 2 + Math.min(1, (wind.speed || 0) / 9) * 5, uit = [];
  for (let k = 0; k < n; k++) {
    const a = hash(k, 5) * Math.PI * 2, r = Math.sqrt(hash(k, 6)) * straal;
    const loop = ((t * (wind.speed || 0) * 0.35 + hash(k, 7) * straal * 2) % (straal * 2)) - straal;   // glijdt mee met de wind
    const x = cx + Math.cos(a) * r + Math.cos(naar) * loop, y = cy + Math.sin(a) * r + Math.sin(naar) * loop;
    uit.push({ x, y, hoek: wrap(naar), lengte, alpha: Math.round(0.25 * (1 - Math.abs(loop) / straal) * 100) / 100 });
  }
  return uit;
}
