// De koppeling van de landelijkheid (parcelambience3d.js) met het spel (#1438): de Bezit-index (lui geladen), jouw percelen (die krijgen nooit decor), de
// wereldklok en kalender, de tegels (edgeBlocked: weg, water, spoor, huis) en het vee van de plattelandsgenerator. Eén keer per beeld vanuit main.js.
// Samen spelen: geen bericht, geen opslag; host en gast rekenen hetzelfde uit perceel-id en speltijd. Een perceel dat een medespeler claimde heeft ook
// geen decor (claimOfKey), zodat de eigenaar en de anderen hetzelfde zien.
import { getScene, disposeObject, warmProgramsOf } from './scene3d.js';
import { hoofdspeler } from './players.js';
import { getBezit, getIndexNow, claimOfKey } from './bezitlive.js';
import { loadBezitIndex } from './parcelindex.js';
import { ownsParcel } from './bezit.js';
import { edgeBlocked } from './countryedge.js';
import { makeCountryAnimal, addCountryAnimals, removeCountryAnimals } from './countryside.js';
import { playerBusy } from './busy.js';
import { reducedMotion } from './motion.js';
import { createAmbience } from './parcelambience3d.js';
import { updateBermgroei } from './bermgroei3d.js';

import { devWarn } from './devwarn.js';
let amb = null, asked = false, age = 0, lastMap = null, own = null, veldVersie = 0;
const fetchJson = (url) => fetch(url).then((r) => (r.ok ? r.json() : null));

// Van een speler: het perceel is van jou of van een medespeler in deze sessie (zijn claim). Zonder sessie is er alleen je eigen bezit.
export const perceelBezet = (bezit, id, claimOf) => ownsParcel(bezit, id) || !!(claimOf && claimOf(id));

function make(world) {
  const scene = getScene();
  if (!scene) return null;
  const groundAt = (x, y) => (world.map && world.map.groundHeightAt ? world.map.groundHeightAt(x, y, 0) || 0 : 0);
  return createAmbience({
    scene, disposeObject, groundAt, reduced: reducedMotion, warm: warmProgramsOf,
    getIndex: () => getIndexNow() || own,
    isOwned: (id) => perceelBezet(getBezit(), id, claimOfKey),
    // ook waar een akker van de boerderij ligt (map.reservedAt, boerderijwereld.js): anders groeit het decorgraan door de rijen van een grote akker (#1476)
    blocked: (x, y, m) => edgeBlocked(x, y, m) || !!(world.map && world.map.reservedAt && world.map.reservedAt(x, y)),
    busy: () => playerBusy(world).busy,
    makeAnimal: makeCountryAnimal, addAnimals: addCountryAnimals, removeAnimals: removeCountryAnimals,
  });
}

export function updateParcelAmbience(world, dt) {
  if (!world || !world.map || !(dt > 0) || world.paused) return;
  age += dt;
  updateBermgroei(world, dt); // ruig gras en riet langs de sloten (#1884)
  if (world.map !== lastMap) { lastMap = world.map; if (amb) { amb.dispose(); amb = null; } }
  if (!asked && age > 4) { asked = true; try { loadBezitIndex(fetchJson, 'world/').then((ix) => { own = ix; }); } catch (e) { /* zonder index geen landelijkheid */ devWarn('parcelambiencelive', e); }; }  // dezelfde gedeelde laadbelofte als Bezit: geen tweede download en geen bijwerkingen
  if (!amb) { amb = make(world); if (!amb) return; }
  if ((world.map.veldVersie || 0) !== veldVersie) { veldVersie = world.map.veldVersie || 0; amb.clear(); }   // een akker kreeg een (nieuwe) plek: de ontwerpen opnieuw keuren
  const p = hoofdspeler(world);
  if (!p) return;
  const cal = world.calendar || { day: 1 };
  amb.update(dt, { x: p.x, y: p.y, day: cal.day, clock: world.clock });
}
const clearParcelAmbience = () => { if (amb) amb.clear(); };
export const parcelAmbienceStats = () => (amb ? amb.stats() : null);
