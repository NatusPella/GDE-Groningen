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

// Mesh-origin height that keeps the head just above the surface at a given forward lean, with a gentle bob (was player.js).
export function swimDepth(tilt, time, phase = 0, lift = 0) {
  return WATER_Y + lift + 0.1 - 1.6 * Math.cos(tilt) + Math.sin(time * 2.4 + phase) * 0.04;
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
export function stepSwimCam(st, { mode = 'walk', surface = 0, feet = 0, walkBase = 0 }, dt) {
  const inWater = mode === 'swim' || mode === 'fall';
  if (st.s === null || !Number.isFinite(st.s)) st.s = surface;
  else st.s += (surface - st.s) * ease(SWIM_CAM.surfaceRate, dt);
  st.mode = mode;
  const anchor = st.s - SWIM_CAM.anchorBelow;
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
export function swimPitchFloor(pitch, w) {
  const floor = SWIM_CAM.pitchMinDeg * Math.PI / 180;
  return w > 0.001 ? lerp(pitch, Math.max(pitch, floor), clamp(w, 0, 1)) : pitch;
}

// De laagste hoogte van de camera op (x, z). surface: waterspiegel; ground: het maaiveld (straat, kade) op die plek;
// clearance: de afstand tot de dichtstbijzijnde oever of kade (waterindex.js waterClearance; <= 0 is op land);
// oldFloor: de gewone ondergrens te voet; w: het zwemgewicht. Boven open water mag de lens laag bij het water hangen,
// boven land of vlak bij een kade blijft hij op straathoogte: de kademuur staat tussen lens en water.
export function swimCamMinY({ surface, ground = 0, clearance = 0, w = 1, oldFloor = 0.6 }) {
  const water = surface + SWIM_CAM.minAbove + SWIM_CAM.wave;
  const land = ground + SWIM_CAM.landAbove;
  const t = smooth(clearance / SWIM_CAM.shoreBand);
  const swimFloor = Math.max(water, lerp(land, water, t));
  return lerp(oldFloor, swimFloor, clamp(w, 0, 1));
}

// Het kijkpunt van de zwemmer ten opzichte van het gewone kijkpunt (anker + 1,3): zacht gewogen.
export const swimLookDrop = (w) => SWIM_CAM.lookDrop * clamp(w, 0, 1);
