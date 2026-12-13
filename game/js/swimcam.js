// De volgcam van een zwemmer: pure regels, geen THREE en geen DOM (scripts/swimcam_test.mjs).
//
// Waarom dit bestaat: een zwemmer rekent in z onder de straat (util.js WATER_Y, -2,3 m), maar de volgcam
// hing aan max(0, z): de camera bleef op straathoogte (oog 1,3 m, kijkpunt 1,3 m) en keek dus 3,6 m BOVEN
// de zwemmer, die onderin het beeld hing. De hoogtegrens van 0,6 m (nooit onder het maaiveld) hield de
// camera bovendien op straatniveau, terwijl hij boven een kanaal wel op het water hoort te hangen.
// Hier staat de camera-opzet per beweegmodus (data), een eigen gladgestreken anker (zonder de golf- en
// schommeling van het zwempeil), de minimale hoogte boven het water, de nabijheid van een oever of kade
// en de wissel in en uit het water.

import { WATER_Y } from './util.js';

// De hoogte (z) van een zwemmer: de waterlijn zelf (waterspiegel plus lift van een eigen peil), met een zacht deinen.
// Waar het figuur ten opzichte van die lijn hangt staat in swimMeshY (de zwemclip van de modulaire mens heeft zijn eigen oorsprong op
// de waterlijn; het procedurele figuur staat rechtop en hangt dieper). Voor 29-11 stond hier de mesh-oorsprong van het
// procedurele figuur (-1,5 m), ook voor de modulaire mens: de zwemclip ligt al plat en het hoofd zat dan 1,2 tot 1,6 m onder water.
export function swimDepth(tilt, time, phase = 0, lift = 0) {
  return WATER_Y + lift + Math.sin(time * 2.4 + phase) * 0.04;
}

// De mesh van een zwemmer ten opzichte van de waterlijn (z). clip = de modulaire mens (ud.qRig): zijn clip UAL_Swim_Idle_Loop (verticaal
// watertrappelen, hoofd 0,18 tot 0,45 m boven de oorsprong) en UAL_Swim_Fwd_Loop (plat, rug op -0,03, hoofd -0,23 tot 0,05) is
// bij de oorsprong gemeten. In rust hangt de oorsprong op de waterlijn (schouders in het water, hoofd en nek erboven), onderweg
// 0,22 m erboven: het hoofd en de rug steken dan boven de spiegel uit, de buik ligt in het water. Het procedurele figuur is
// rechtop en leunt voorover (tilt): zijn oorsprong hangt 1,6 m cos(tilt) lager, zodat het hoofd net boven het water blijft.
export const SWIM_CLIP_REST = -0.02;
export const SWIM_CLIP_MOVING = 0.22;
export const SWIM_TILT_REST = -0.25;     // rad: de voorovergeleunde stand van het procedurele figuur in rust en onderweg
export const SWIM_TILT_MOVE = -0.85;
// hoe ver de zwemmer onderweg is, 0..1, uit de kanteling (die zacht tussen rust en onderweg loopt)
export const swimMoveBlend = (tilt) => clamp((Math.abs(tilt || 0) - Math.abs(SWIM_TILT_REST)) / (Math.abs(SWIM_TILT_MOVE) - Math.abs(SWIM_TILT_REST)), 0, 1);
export function swimMeshOffset(clip, tilt) {
  return clip ? SWIM_CLIP_REST + (SWIM_CLIP_MOVING - SWIM_CLIP_REST) * swimMoveBlend(tilt) : 0.1 - 1.6 * Math.cos(tilt || 0);
}
// de mesh-hoogte en -kanteling van een zwemmer: z is de waterlijn (swimDepth); bij het uit het water klimmen (water 'climb') staan de voeten op z, die van de waterlijn naar de kade loopt
// dive (m onder de waterlijn): een duiker met de zwemclip (Quaternius UAL_Swim_Fwd_Loop) leunt voorover, kop omlaag, zodat hij naar de diepte zwemt (#1578)
export const DIVE_LEAN = -0.75;
export function swimMeshPose(z, tilt, clip, water, dive = 0) {
  const lean = dive > 0.3 ? DIVE_LEAN * smooth(dive / 1.2) : 0;
  return { y: z + (water === 'climb' ? 0 : swimMeshOffset(clip, tilt)), tilt: clip ? lean : (tilt || 0) + lean };
}

// Een zwemmer van een ander (Samen spelen): alleen z en de plek komen binnen, de kanteling en de zwemstand rekent de ontvanger zelf uit.
// Een zwemmer staat op de waterlijn (swimDepth, onder de straat), een wadende op -0,32 en een springer erboven.
export const REMOTE_SWIM_Z = -0.6;
export function stepRemoteSwim(b, { z, inWater, speed = 0, dt = 0, surface = null }) {
  const swimming = !!inWater && Number.isFinite(z) && z < REMOTE_SWIM_Z;
  const was = b.swimming === true;
  b.swimming = swimming;
  if (!swimming) { b.swimTilt = 0; b.diveDepth = 0; if (b.water === 'swim') b.water = null; return false; }
  b.water = 'swim'; b.diveDepth = Number.isFinite(surface) ? Math.max(0, Math.round((surface - z) * 10) / 10 - 0.1) : 0; // hoe diep hij hangt (camera en onderwaterbeeld van wie zelf duikt)
  const cur = was && Number.isFinite(b.swimTilt) ? b.swimTilt : SWIM_TILT_REST, target = speed > 0.3 ? SWIM_TILT_MOVE : SWIM_TILT_REST;
  b.swimTilt = cur + (target - cur) * Math.min(1, Math.max(0, dt) * 4);
  return swimming;
}

export const SWIM_CAM = {
  anchorBelow: 0.5,   // m: het anker (de "voeten" van de volgcam) ligt zo ver onder de waterspiegel
  lookDrop: 0.7,      // m: het kijkpunt (anker + 1,3) zakt zo ver, naar borst/hoofd van de zwemmer
  minAbove: 0.7,      // m: de camera hangt minstens zo ver boven het water
  wave: 0.12,         // m: marge voor golven en het schommelen, zodat de lens er nooit doorheen snijdt
  shoreBand: 2.5,     // m: binnen deze afstand van een oever klimt de camera naar straathoogte
  landAbove: 0.6,     // m: boven land (straat, kade) altijd minstens zo ver boven het maaiveld
  pitchMinDeg: 4,     // graden: een zwemmer kijkt nooit lager over het water (de lens zakt anders onder het peil)
  anchorRate: 5,
  anchorMaxSpeed: 5,  // m/s: het anker zakt of stijgt nooit sneller (een val of klim blijft rustig in beeld)      // 1/s: het anker naar zijn doel
  surfaceRate: 3,     // 1/s: het gladgestreken waterpeil
  blendRate: 4,       // 1/s: de wissel tussen lopen- en zwemopzet
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (rate, dt) => 1 - Math.exp(-rate * Math.max(0, dt));

export function makeSwimCam() { return { h: 0, w: 0, s: null, mode: 'walk', settled: true }; }

// mode: 'walk' | 'swim' | 'fall' | 'climb'; surface: de waterspiegel onder de speler (m); feet: gz + z van de speler;
// walkBase: de hoogte waar de gewone volgcam op volgt. Geeft st terug: st.h is de ankerhoogte (gelijk aan walkBase
// zolang de speler niet in of uit het water gaat), st.w het zwemgewicht 0..1.
export function stepSwimCam(st, { mode = 'walk', surface = 0, feet = 0, walkBase = 0, dive = 0 }, dt) {
  const inWater = mode === 'swim' || mode === 'fall';
  if (st.s === null || !Number.isFinite(st.s)) st.s = surface;
  else st.s += (surface - st.s) * ease(SWIM_CAM.surfaceRate, dt);
  st.mode = mode;
  const anchor = st.s - SWIM_CAM.anchorBelow - (mode === 'swim' ? Math.max(0, dive) : 0); // een duiker: het anker zakt mee (dive.js)
  const wGoal = inWater ? 1 : 0;
  st.w += (wGoal - st.w) * ease(SWIM_CAM.blendRate, dt);
  if (Math.abs(wGoal - st.w) < 0.002) st.w = wGoal;
  const goal = mode === 'walk' ? walkBase
    : mode === 'swim' ? anchor
      : Math.max(anchor, feet); // vallen en uit het water klimmen: het anker volgt de speler, nooit onder het water
  if (mode === 'walk' && st.w === 0 && st.settled) { st.h = walkBase; return st; } // te voet exact de oude waarde
  const step = (goal - st.h) * ease(SWIM_CAM.anchorRate, dt), cap = SWIM_CAM.anchorMaxSpeed * Math.max(0, dt);
  st.h += clamp(step, -cap, cap);
  st.settled = mode === 'walk' && Math.abs(goal - st.h) < 0.02;
  if (st.settled) st.h = walkBase;
  return st;
}

// De kijkhoek van de zwemmer is naar onderen begrensd.
export function swimPitchFloor(pitch, w, dive = 0) {
  if (dive > 0.35) return pitch; // een duiker mag omlaag kijken
  const floor = SWIM_CAM.pitchMinDeg * Math.PI / 180;
  return w > 0.001 ? lerp(pitch, Math.max(pitch, floor), clamp(w, 0, 1)) : pitch;
}

// De laagste hoogte van de camera op (x, z). surface: waterspiegel; ground: het maaiveld (straat, kade) op die plek;
// clearance: de afstand tot de dichtstbijzijnde oever of kade (waterindex.js waterClearance; <= 0 is op land);
// oldFloor: de gewone ondergrens te voet; w: het zwemgewicht. Boven open water mag de lens laag bij het water hangen,
// boven land of vlak bij een kade blijft hij op straathoogte: de kademuur staat tussen lens en water.
export function swimCamMinY({ surface, ground = 0, clearance = 0, w = 1, oldFloor = 0.6, dive = 0 }) {
  const water = surface + SWIM_CAM.minAbove + SWIM_CAM.wave - Math.max(0, dive);
  const land = ground + SWIM_CAM.landAbove;
  const t = smooth(clearance / SWIM_CAM.shoreBand);
  const swimFloor = lerp(Math.max(water, lerp(land, water, t)), water, smooth(dive / 0.8)); // onder water zegt de kade niets meer
  return lerp(oldFloor, swimFloor, clamp(w, 0, 1));
}

// Het kijkpunt van de zwemmer ten opzichte van het gewone kijkpunt (anker + 1,3): zacht gewogen.
export const swimLookDrop = (w) => SWIM_CAM.lookDrop * clamp(w, 0, 1);
