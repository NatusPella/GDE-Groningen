// #825: wat deze speler van de provincie ontdekt heeft, en de haken daarvan in het spel. Het eigen
// profiel staat in zijn eigen opslag (gde-verkenning-v1), net als het gebiedenprofiel van Veroverd:
// per speler en per apparaat, dus een gast ontdekt op zijn eigen scherm en de opener ziet de zijne.
// Nooit in een savegame en er gaat geen netwerkbericht over: de wereld, de uitkijkpunten en de
// missies zijn voor iedereen gelijk en alleen de kaart verbergt van een onbekende streek de naam,
// het streeklabel en de activiteiten-iconen. De regels zelf (wat is ontdekt, wat is een streek
// waard, wanneer is hij helemaal verkend) staan puur in verkenpunten.js; dit bestand doet opslag,
// de tik langs de speler, de E-actie bij een uitkijkpunt en de meldingen.
import { KEYS } from './storagekeys.js';
import { hoofdspeler } from './players.js';
import { getMissionList } from './missionquery.js';
import { getProfiel as getGebiedenProfiel, getIndeling } from './gebiedenlive.js';
import {
  TRAVEL_BONUS, newExplorationProfile, normaliseExploration, mergeExploration,
  knownAreas, areaIsKnown, revealArea, usesPoint, pointArea, viewpointKey,
  areasFromVisits, awardAreaStamp, hasAreaStamp, areaLabels, travelFactor, isHiddenOnMap,
  areaName, areaForPoint, strekenStand,
} from './verkenpunten.js';
import { flushLoadWait } from './loadwait.js';
import { streekFrase } from './streekfrasen.js';
import { hogePlekHier } from './hogeplekken.js';
import { devWarn } from './devwarn.js';
import { streekAt } from './regioleven.js';
import { streekEvenementVandaag } from './ommelandpaspoort.js';
import { loadSeen, markSeen, seenStore } from './evenementen.js';
import { announceSighting } from './sightingnotice.js'; // de ene ontdekmelding bovenin beeld (#1415)
import { updateFogMask, revealViewpoint, registerFogSource } from './fogmasklive.js'; // de ontdekte kaart (playtest 19-12)

const ENTRY_CHECK_S = 1;      // how often the player's own position is laid along the streken
const VIEWPOINT_R = 22;       // metres from an uitkijkpunt where its E-action works

let profile = null;
let seeded = false;
let firstCheck = true;
let checkT = 0;
const listeners = new Set();
const discoveryListeners = new Set();

const storage = () => {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
};

function readProfile() {
  const st = storage();
  let raw = null;
  try { raw = st ? st.getItem(KEYS.exploration) : null; } catch (e) { raw = null; }
  return raw == null ? newExplorationProfile() : normaliseExploration(raw);
}

function getExplorationProfile() {
  if (!profile) profile = readProfile();
  return profile;
}

// Bewaren, met wat een tweede tabblad intussen ontdekte erbij (net als gebiedenlive.js): wat een van
// beide zag, is gezien. De luisteraars horen het ook als de opslag vol of geblokkeerd is, want de
// ontdekking geldt dan in elk geval voor deze sessie.
function persist() {
  const st = storage();
  if (st && profile) {
    try {
      const bestaand = st.getItem(KEYS.exploration);
      if (bestaand != null) profile = mergeExploration(profile, bestaand);
      st.setItem(KEYS.exploration, JSON.stringify(profile));
    } catch (e) { /* opslag vol of geblokkeerd: de ontdekking blijft in dit spel */ }
  }
  for (const f of listeners) { try { f(profile); } catch (e) { /* de luisteraar is niet ons probleem */ } }
}

// De kaart vraagt hierom als hij opnieuw moet tekenen (een streek erbij, een stempel erbij).
export function onExplorationChange(f) {
  listeners.add(f);
  return () => listeners.delete(f);
}

// De kaart wil weten wanneer een streek voor het eerst op de kaart komt, en vanaf waar (het uitkijkpunt of
// de plek waar je binnenreed): daarmee trekt de mist open (kaartonthulling.js, #990). Niet bij het
// inlezen van een oud profiel: alleen bij echt nieuwe ontdekkingen in dit spel.
export function onStreekOntdekt(f) {
  discoveryListeners.add(f);
  return () => discoveryListeners.delete(f);
}
function emitDiscovery(area, x, y) {
  for (const f of discoveryListeners) { try { f({ area, x, y }); } catch (e) { /* de luisteraar is niet ons probleem */ } }
}

// --- wat de kaart vraagt -----------------------------------------------------

// Onbekende streek op deze plek: naam, streeklabel en activiteiten-iconen blijven weg.
export const isAreaHidden = (x, y) => isHiddenOnMap(getExplorationProfile(), x, y);
export const isAreaKnown = (areaId) => areaIsKnown(getExplorationProfile(), areaId);
export const isViewpointUsed = (point) => !!point && usesPoint(getExplorationProfile(), viewpointKey(point));
export const explorationLabels = () => areaLabels(getExplorationProfile());
// reisvoordeel voor een bestemming: 1, of 1 - TRAVEL_BONUS voor een helemaal verkende streek
export const travelFactorFor = (x, y) => travelFactor(getExplorationProfile(), x, y);

// --- de tik langs de speler --------------------------------------------------

// Wie hier al eerder was (de bezochte buurten van gebieden.js) begint niet bij nul: dat is het
// startpunt van deze laag. Zonder de grenzen van de wereld kan het niet, dus proberen we het later
// opnieuw.
function seedFromVisits() {
  if (seeded) return;
  let ind = null;
  try { ind = getIndeling(); } catch (e) { ind = null; }
  if (!ind || !ind.grenzen) return;
  seeded = true;
  let changed = false;
  let visits = null;
  try { visits = getGebiedenProfiel(); } catch (e) { visits = null; }
  for (const area of areasFromVisits(visits, ind)) if (revealArea(getExplorationProfile(), area)) changed = true;
  if (changed) persist();
}

// De stempel per streek: alle missies van de streek klaar en alle uitkijkpunten gebruikt. De punten
// komen van de kaart (map.meta.uitkijkpunten, gevuld zodra de kits geladen zijn), de missies uit de
// missielijst van deze speler.
function refreshStamps(world) {
  const own = getExplorationProfile();
  const areas = knownAreas(own);
  if (!areas.length) return [];
  const points = (world && world.map && world.map.meta && world.map.meta.uitkijkpunten) || null;
  if (!points || !points.length) return [];
  let missions = [];
  try { missions = getMissionList() || []; } catch (e) { missions = []; }
  // zonder missielijst (nog niet geladen) weten we niet of een streek af is: dan nog geen stempel
  if (!missions.length) return [];
  const fresh = [];
  for (const area of areas) {
    if (hasAreaStamp(own, area)) continue;
    if (awardAreaStamp(own, area, { missions, points })) fresh.push(area);
  }
  if (!fresh.length) return fresh;
  persist();
  const bonus = Math.round(TRAVEL_BONUS * 100);
  for (const area of fresh) {
    const name = areaName(area);
    if (world) announceSighting({ kind: 'stamp', name, line: `Op de kaart reis je er ${bonus}% sneller heen.`, key: area });
  }
  return fresh;
}

function announceArea(world, area) {
  if (!world) return;
  announceSighting({ kind: 'region', name: areaName(area), line: 'De naam staat nu op je kaart.', key: area });
  const frase = streekFrase(area); // #1641: een frase per streek, één keer, bij de eerste ontdekking
  if (frase && typeof world.addMessage === 'function') world.addMessage(`${areaName(area)}: ${frase}`, 5);
}

// Per frame (regiolevenrt.js voor de opener, coopgastlokaal.js voor een gast): de eigen plek langs
// de streken leggen en de stempels bijwerken. De eerste keer stil, zodat een laadbeurt niet meteen
// een melding geeft als de speler al in een streek stond.
let fogWorld = null;
// Een oude save zonder ontdekte kaart: de uitkijkpunten die deze speler al gebruikte komen erop (fogmasklive.js seedLegacy).
registerFogSource('uitkijk', () => {
  const points = fogWorld && fogWorld.map && fogWorld.map.meta && fogWorld.map.meta.uitkijkpunten;
  if (!points || !points.length) return null;
  return points.filter((u) => u && Number.isFinite(u.x) && usesPoint(getExplorationProfile(), viewpointKey(u)));
});

export function updateExploration(dt, world) {
  if (!world) return;
  flushLoadWait();
  fogWorld = world;
  updateFogMask(dt, world); // de kaart vult zich waar je komt (per speler)
  const p = hoofdspeler(world);
  if (!p) return;
  tickViewpointPan(world, p, dt);
  seedFromVisits();
  checkT -= dt;
  if (checkT > 0) return;
  checkT = ENTRY_CHECK_S;
  const area = areaForPoint(p.x, p.y);
  const quiet = firstCheck;
  firstCheck = false;
  if (area && revealArea(getExplorationProfile(), area)) {
    if (!quiet) emitDiscovery(area, p.x, p.y);
    persist();
    if (!quiet) announceArea(world, area);
  }
  markStreekdag(world, p);
  refreshStamps(world);
  if (!quiet) checkHogePlek(world, p);
}

// #1641: een terp, dijk, duin of heuvel waar je te voet op staat: één melding per plek, per speler (opslag gde-hogeplekken-v1).
const HOOG_KEY = 'gde-hogeplekken-v1';
let hoogGezien = null;
function checkHogePlek(world, p) {
  const map = world.map;
  if (p.inVehicle || !map || !map.surfaceAt || typeof world.addMessage !== 'function') return;
  if (!hoogGezien) { let l = []; try { l = JSON.parse((storage() && storage().getItem(HOOG_KEY)) || '[]'); } catch (e) { devWarn('hogeplek', e); } hoogGezien = new Set(Array.isArray(l) ? l : []); }
  const st = { z: 0, ribbon: null };
  const hit = hogePlekHier((x, y) => { st.z = 0; st.ribbon = null; return map.surfaceAt(x, y, st).z; }, p.x, p.y, hoogGezien);
  if (!hit) return;
  try { if (storage()) storage().setItem(HOOG_KEY, JSON.stringify([...hoogGezien].slice(-200))); } catch (e) { devWarn('hogeplek', e); }
  world.addMessage(hit.zin, 5, { kind: 'tip' });
}

// #1471: wie op de streekdag (Havendag, Veendag ...) in die streek is, heeft het evenement gezien; het Ommelandpaspoort telt het.
// "Gezien" is per speler en staat in de save (G16: evenementen.js seenStore, zoals de agenda-evenementen in evenementenlive.js).
export function markStreekdag(world, p, storage = seenStore) {
  let st = null;
  try { st = streekAt(p.x, p.y); } catch (e) { st = null; }
  const id = streekEvenementVandaag(st && st.id, world && world.calendar ? world.calendar.day : NaN); // world.calendar.day: dezelfde dag als calendarday.today, zonder die import (node-tests)
  if (!id || !storage) return null;
  const seen = loadSeen(storage);
  if (seen.includes(id)) return null;
  markSeen(storage, seen, id);
  return id;
}

// --- het uitkijkpunt in de wereld --------------------------------------------

// Het dichtstbijzijnde uitkijkpunt binnen bereik, of null. Alleen als de kits al op de kaart staan.
function nearestViewpoint(world) {
  const p = hoofdspeler(world);
  const points = (world && world.map && world.map.meta && world.map.meta.uitkijkpunten) || null;
  if (!p || !points || !points.length) return null;
  let best = null, bestD = VIEWPOINT_R;
  for (const u of points) {
    if (!u || !Number.isFinite(u.x) || !Number.isFinite(u.y)) continue;
    const d = Math.hypot(u.x - p.x, u.y - p.y);
    if (d <= bestD) { bestD = d; best = u; }
  }
  return best;
}

// De E-hint bij het uitkijkpunt (prompts.js). Een punt dat al gebruikt is vraagt niets meer.
export function viewpointPrompt(world) {
  const point = nearestViewpoint(world);
  if (!point || !pointArea(point)) return null;
  const own = getExplorationProfile();
  if (usesPoint(own, viewpointKey(point))) return null;
  const p = hoofdspeler(world);
  if (p && p.inVehicle) return null; // uitkijken doe je te voet
  const known = areaIsKnown(own, point.streek);
  return {
    id: 'uitkijkpunt:' + point.streek, x: point.x, y: point.y, h: 1.7, key: 'E', label: 'Uitzicht bekijken',
    sub: known ? `Het uitkijkpunt van ${point.streekNaam || areaName(point.streek)}` : 'Vanaf hier ontdek je de streek',
    ring: true,
  };
}

// E bij een uitkijkpunt: de streek onthullen en het punt in het eigen profiel zetten. Geeft true als
// de toets van het uitkijkpunt was.
export function tryViewpointInteract(world) {
  const input = world && world.input;
  const point = nearestViewpoint(world);
  if (!point || !pointArea(point)) return false;
  const p = hoofdspeler(world);
  if (p && p.inVehicle) return false;
  if (!input || !(input.wasPressed('e') || input.wasPressed('f'))) return false;
  const own = getExplorationProfile();
  if (usesPoint(own, viewpointKey(point))) return false;
  if (input.consume) { input.consume('e'); input.consume('f'); }
  const known = areaIsKnown(own, point.streek);
  revealArea(own, point.streek, { point: viewpointKey(point) });
  revealViewpoint(point); // het land rondom het uitkijkpunt komt op de kaart
  if (!known) emitDiscovery(point.streek, point.x, point.y);
  persist();
  announceSighting({ kind: 'viewpoint', name: point.streekNaam || areaName(point.streek), line: known ? 'Was al bekend, dit punt telt nu mee.' : 'De streek staat nu op je kaart.', key: viewpointKey(point) });
  refreshStamps(world);
  startViewpointPan(world);
  return true;
}

// S12 (#1482): bij het uitkijkpunt kijkt de camera een paar seconden rond (eerst gebeurde er niets in beeld). Een rustige zwaai naar
// rechts, terug, naar links en terug naar waar je keek. Lopen of zelf de muis gebruiken breekt hem af. Per speler, op je eigen scherm.
export const PAN_S = 5, PAN_SWEEP = Math.PI * 0.7;
let pan = null;
export function viewpointPanYaw(start, t, dur = PAN_S, sweep = PAN_SWEEP) {
  const u = Math.max(0, Math.min(1, t / dur));
  return start + (sweep / 2) * Math.sin(2 * Math.PI * u) * Math.sin(Math.PI * u);
}
function startViewpointPan(world) {
  const p = hoofdspeler(world);
  const start = Number.isFinite(world.camYaw) ? world.camYaw : p && Number.isFinite(p.angle) ? p.angle : 0;
  pan = { t: 0, start, x: p ? p.x : 0, y: p ? p.y : 0 };
}
export function tickViewpointPan(world, p, dt) {
  if (!pan) return false;
  const input = world.input;
  const weg = Math.hypot(p.x - pan.x, p.y - pan.y) > 0.6 || p.inVehicle || (input && input.lookActive && input.lookActive() && input.mouse && Math.abs(input.mouse.dx) > 0);
  pan.t += dt;
  if (weg || pan.t >= PAN_S) { if (!weg) world.camYaw = pan.start; pan = null; return false; }
  world.camYaw = viewpointPanYaw(pan.start, pan.t);
  return true;
}


// #985: de streken-voortgang voor Overzicht (x van 8 verkend en wat er per streek openstaat).
export function getStrekenStand(world) {
  const points = (world && world.map && world.map.meta && world.map.meta.uitkijkpunten) || [];
  let missions = [];
  try { missions = getMissionList() || []; } catch (e) { missions = []; }
  return strekenStand(getExplorationProfile(), { missions, points });
}
