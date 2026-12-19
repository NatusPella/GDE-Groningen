// De ontdekte kaart van deze speler in het spel (playtest 19-12, docs/KAART-ONTWERP.md): het masker van fogmask.js, de tik langs
// de eigen plek, de opslag in de save en het delen met de groep. Per speler (#429): de opener en elke gast hebben hun eigen masker
// in hun eigen save (veld `kaart`, coopsave.js GAST_VELDEN); er gaat niets vanzelf over het net. Delen is een eigen keuze
// (shareFogPayload / receiveSharedFog, berichtvorm in fogshare.js).
import { hoofdspeler } from './players.js';
import { getIndeling, getProfiel as getGebiedenProfiel } from './gebiedenlive.js';
import {
  createFogMask, revealCircle, isRevealed, encodeMask, decodeMask, seedLegacy, mergeMask, revealedFraction,
  travelKind, revealRadius, VIEWPOINT_R, MAP_BUY_R, TRAVEL_R, PLACE_R,
} from './fogmask.js';

const TICK_S = 0.25;   // zo vaak kijkt het masker waar je bent
const STEP_M = 30;     // pas na zoveel meter een nieuwe cirkel (stilstaan kost niets)

let mask = createFogMask();
let checkT = 0;
let last = { x: NaN, y: NaN };
let pendingLegacy = null;   // een oude save waarvan de buurten nog niet geladen waren
let saveCache = { stamp: -1, data: null };
const listeners = new Set();
const sources = { uitkijk: () => [], plekken: () => [] };

export const getFogMask = () => mask;
export const fogRevealed = (x, y) => isRevealed(mask, x, y);
export const fogFraction = (box = null) => revealedFraction(mask, box);

// De kaart en de minikaart horen het als er iets bij kwam (venster in cellen), zodat ze alleen dan hun masker bijwerken.
export function onFogChange(f) { listeners.add(f); return () => listeners.delete(f); }
function emit(win, reason) { for (const f of listeners) { try { f(win, reason); } catch (e) { /* de luisteraar is niet ons probleem */ } } }

// Een bron voor het afleiden van een oude save (explorationlive.js: de gebruikte uitkijkpunten); zonder bron telt hij niet mee.
export function registerFogSource(name, fn) { if (typeof fn === 'function') sources[name] = fn; }

// Een plek onthullen (uitkijkpunt, streekkaart, snelreis, bezochte plek). Geeft het aantal nieuwe cellen.
export function revealFogAt(x, y, r, reason = 'plek') {
  const win = revealCircle(mask, x, y, r);
  if (win) emit(win, reason);
  return win ? win.n : 0;
}
export const revealViewpoint = (p) => (p ? revealFogAt(p.x, p.y, VIEWPOINT_R, 'uitkijkpunt') : 0);
export const revealMapPurchase = (x, y) => revealFogAt(x, y, MAP_BUY_R, 'kaart');
export const revealTravelTarget = (x, y) => revealFogAt(x, y, TRAVEL_R, 'reis');
export const revealPlace = (x, y) => revealFogAt(x, y, PLACE_R, 'plek');

// Per frame (explorationlive.updateExploration, voor de opener en een gast): de eigen plek op de kaart. Elke 0,25 s en alleen
// na 30 m beweging: een cirkel van 13 tot 200 cellen, verder niets. De sprong van een snelreis onthult zo alleen het doel.
export function updateFogMask(dt, world) {
  if (pendingLegacy) tryLegacy();
  checkT -= dt;
  if (checkT > 0) return;
  checkT = TICK_S;
  const p = world ? hoofdspeler(world) : null;
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
  if (Math.hypot(p.x - last.x, p.y - last.y) < STEP_M) return;
  last = { x: p.x, y: p.y };
  revealFogAt(p.x, p.y, revealRadius(travelKind(p)), 'reis');
}

// --- opslag (savegame.js) -------------------------------------------------------------------------------
// Het veld `kaart` in de save. Het coderen kost een paar milliseconden over het hele raster; dezelfde stand wordt niet opnieuw
// gecodeerd.
export function getFogSave() {
  if (saveCache.stamp !== mask.stamp || !saveCache.data) saveCache = { stamp: mask.stamp, data: encodeMask(mask) };
  return saveCache.data;
}

// Bij het laden. Een save met veld: dat masker. Een oude save zonder veld (of een kapot veld): afgeleid uit wat al bekend was
// (de bezochte buurten, de gebruikte uitkijkpunten, het huis en de laatste plek). Zijn de buurten nog niet geladen, dan volgt
// de rest bij de eerste tik dat ze er zijn; tot dan staat in elk geval de plek waar je bent open.
export function applyFogSave(data, save = null) {
  const m = data ? decodeMask(data) : null;
  last = { x: NaN, y: NaN };
  checkT = 0;
  if (m) { mask = m; pendingLegacy = null; emit(null, 'laden'); return 'save'; }
  const pos = save && save.pos && Number.isFinite(save.pos.x) ? save.pos : null;
  mask = seedLegacy({ pos, plekken: homeSpots(), uitkijk: safe(sources.uitkijk) });
  pendingLegacy = { pos };
  tryLegacy();
  emit(null, 'laden');
  return 'afgeleid';
}

// Een nieuw spel: een lege kaart.
export function resetFogMask() {
  mask = createFogMask();
  pendingLegacy = null;
  last = { x: NaN, y: NaN };
  emit(null, 'nieuw');
}

function safe(fn) { try { return fn() || []; } catch (e) { return []; } }
function homeSpots() { return safe(sources.plekken); }

function tryLegacy() {
  let ind = null, prof = null;
  try { ind = getIndeling(); prof = getGebiedenProfiel(); } catch (e) { ind = null; }
  if (!ind || !Array.isArray(ind.gebieden)) return false;
  const uitkijk = sources.uitkijk(); // null: de uitkijkpunten staan nog niet op de kaart, dan later opnieuw
  if (uitkijk == null) return false;
  const seen = new Set((prof && prof.bezocht) || []);
  const buurten = [];
  for (const g of ind.gebieden) {
    if (!g || g.niveau !== 'buurt' || !seen.has(g.id) || !g.grens || !Array.isArray(g.grens.p)) continue;
    for (const poly of g.grens.p) if (poly && poly[0]) buurten.push(poly[0]);
  }
  const extra = seedLegacy({ buurten, uitkijk, plekken: homeSpots() });
  pendingLegacy = null;
  if (mergeMask(mask, extra)) emit(null, 'laden');
  return true;
}

// --- kaart delen (Samen spelen) ---------------------------------------------------------------------------
// Wat deze speler stuurt als hij zijn kaart deelt, en wat hij doet met een gedeelde kaart van een medespeler: erbij leggen
// (alleen wat hij zelf nog niet zag). De berichtvorm (versie, grootte) staat in fogshare.js.
export const shareFogPayload = () => getFogSave();
export function receiveSharedFog(data) {
  const m = decodeMask(data);
  if (!m) return 0;
  const n = mergeMask(mask, m);
  if (n) emit(null, 'gedeeld');
  return n;
}

// Voor de tests: een eigen masker zetten.
export function setFogMaskForTest(m) { mask = m || createFogMask(); last = { x: NaN, y: NaN }; checkT = 0; pendingLegacy = null; }
