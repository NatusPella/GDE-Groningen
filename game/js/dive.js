// Vrij duiken (#1578, #1579): pure regels, geen DOM en geen THREE (scripts/dive_test.mjs).
// Een zwemmer houdt Ctrl vast om te zakken en drukt Spatie om te stijgen. De diepte komt uit de waterdata
// (waterlevels.js waterAt: depth per polygoon, anders de terugval per soort). Zuurstof is arcade: bij nul
// stijg je vanzelf, zonder schade. Samen spelen: elke speler rekent zijn eigen duik; medespelers zien
// alleen de z van de duiker (figuursync), zoals bij zwemmen.
export const DIVE = {
  minWater: 1.2,     // m: ondieper water is waden, geen duiken
  floorGap: 0.4,     // m: zo ver boven de bodem blijft de duiker
  maxDepth: 12,      // m: dieper duikt niemand in dit spel
  sink: 1.5,         // m/s zakken
  rise: 2.2,         // m/s stijgen
  panicRise: 3.4,    // m/s: de automatische opstijging bij lege adem
  air: 28,           // s adem onder water
  refill: 8,         // s adem per seconde aan de oppervlakte
  surfaceBand: 0.25, // m: boven deze diepte tel je als aan de oppervlakte
  again: 0.3,        // aandeel adem dat je minstens nodig hebt om opnieuw te zakken
  underCam: 0.35,    // m: dieper dan dit hangt de camera onder water
};
// terugval als de polygoon geen diepte kent (zelfde cijfers als waterlevels.js WATER_KINDS)
export const KIND_DEPTH = { kanaal: 4.5, diep: 2.4, vaart: 1.4, vijver: 1.5, zee: 8, meer: 3, sloot: 0.6 };

// de diepte (m) van het water onder de speler; w = waterAt(...) of null
export function waterDepthOf(w) {
  if (!w) return 0;
  if (Number.isFinite(w.depth) && w.depth > 0) return w.depth;
  return KIND_DEPTH[w.kind] ?? 2;
}
// hoe diep mag een duiker hier maximaal: 0 = hier kun je niet duiken
export function maxDiveDepth(w) {
  const d = waterDepthOf(w);
  if (d < DIVE.minWater) return 0;
  return Math.min(DIVE.maxDepth, d - DIVE.floorGap);
}
export const canDive = (w) => maxDiveDepth(w) > 0.3;

export const makeDive = () => ({ depth: 0, air: 1, forced: false, under: false, bottom: false });

// inp: { down, up }; maxDepth uit maxDiveDepth; geeft de gebeurtenissen van deze stap
export function stepDive(st, inp, maxDepth, dt) {
  const ev = [];
  const was = st.depth;
  if (st.hold) { st.depth = Math.min(st.hold, maxDepth); st.under = st.depth > DIVE.underCam; return ev; } // alleen voor beeldscenes: blijf op deze diepte
  const surface = st.depth <= DIVE.surfaceBand;
  if (st.forced && surface) st.forced = false;
  const wantDown = !!inp.down && !st.forced && maxDepth > 0 && (st.air >= DIVE.again || (!surface && st.air > 0));
  if (st.forced) st.depth -= DIVE.panicRise * dt;
  else if (wantDown) st.depth += DIVE.sink * dt;
  else if (inp.up || (!inp.down && st.depth > 0)) st.depth -= (inp.up ? DIVE.rise : DIVE.rise * 0.45) * dt;
  // het water wordt ondieper (of je zwom ernaartoe): de bodem duwt je omhoog
  st.bottom = st.depth >= maxDepth && maxDepth > 0;
  st.depth = Math.max(0, Math.min(st.depth, maxDepth));
  if (st.depth > DIVE.surfaceBand) {
    st.air = Math.max(0, st.air - dt / DIVE.air);
    if (st.air <= 0 && !st.forced) { st.forced = true; ev.push({ type: 'breathless' }); }
  } else st.air = Math.min(1, st.air + dt * DIVE.refill / DIVE.air);
  if (was <= DIVE.surfaceBand && st.depth > DIVE.surfaceBand) ev.push({ type: 'dive' });
  if (was > DIVE.surfaceBand && st.depth <= DIVE.surfaceBand) ev.push({ type: 'surface' });
  st.under = st.depth > DIVE.underCam;
  return ev;
}

// Hoe het onder water eruitziet, uit de camerahoogte ten opzichte van de waterspiegel (m, negatief = eronder)
// en de waterdiepte: kleur wordt donkerder en groenblauwer met de diepte; helder in ondiep water.
export function underwaterLook(camBelow, waterDepth = 3) {
  if (!(camBelow > 0)) return { amount: 0, tint: [0, 0, 0], opacity: 0, muffleHz: 20000, vignette: 0 };
  const amount = Math.min(1, camBelow / 0.4);
  const deep = Math.min(1, camBelow / 8);
  const clear = Math.min(1, waterDepth / 6); // diep water is donkerder dan een vijver
  const r = Math.round(40 - 30 * deep), g = Math.round(130 - 70 * deep * (0.5 + 0.5 * clear)), b = Math.round(150 - 60 * deep);
  return { amount, tint: [r, g, b], opacity: amount * (0.42 + 0.4 * deep), muffleHz: Math.round(20000 - amount * 18200 + deep * 0), vignette: amount * (0.35 + 0.4 * deep) };
}

// Licht onder water (#1580, #1637): lichtvlekken (caustics) op de bodem en lichtstralen van de spiegel. Beide zijn sterker in helder, ondiep water
// en verdwijnen met de diepte; bij een bodem dieper dan ~10 m is er geen zon meer. Geeft sterkte 0..1 voor de bodemvlekken en de stralen.
export function lightLook(camBelow, waterDepth = 3, sun = 1) {
  if (!(camBelow > 0)) return { caustics: 0, rays: 0 };
  const bedReach = Math.max(0, 1 - waterDepth / 10);   // de zon haalt de bodem in ondiep water
  const camReach = Math.max(0, 1 - camBelow / 9);      // en de duiker zelf ziet stralen tot ~9 m
  const s = Math.max(0, Math.min(1, sun));
  return { caustics: +(bedReach * (0.35 + 0.65 * camReach) * s).toFixed(3), rays: +(camReach * (0.4 + 0.6 * bedReach) * s).toFixed(3) };
}
// Het wrak ligt op zijn eigen diepte (wrakduiken.js diepteM), niet op de bodemhoogte onder de duiker; in de buurt (binnen de bodemschijf) nooit dieper dan die bodem.
export function wreckY(surface, wreckDepth, bedDepth, dist, bedRadius = 38) {
  const d = dist <= bedRadius && Number.isFinite(bedDepth) ? Math.min(wreckDepth, bedDepth) : wreckDepth;
  return surface - d;
}

// De bodem per soort water (zand in zee en meren, slib in kanalen en havens, modder in vijvers): [r, g, b] 0..255.
const BED_COLOR = { zee: [196, 178, 130], meer: [176, 164, 120], kanaal: [96, 94, 70], diep: [92, 98, 72], vaart: [88, 96, 66], vijver: [78, 96, 60], sloot: [84, 92, 58] };
export const bedColor = (kind) => BED_COLOR[kind] || BED_COLOR.diep;
// Wat er leeft en groeit: diepte bepaalt het. Geeft aantallen voor de tekenlaag (zuinig bij lage kwaliteit).
export function lifeCounts(waterDepth, quality = 2) {
  const q = quality <= 0 ? 0 : quality === 1 ? 0.5 : 1;
  return { plants: Math.round((waterDepth < 8 ? 70 : 30) * q), fish: waterDepth < 1.8 ? 0 : Math.round(12 * q), bubbles: quality <= 0 ? 6 : 14 };
}
// vaste pseudo-toevalsgetallen per rastercel, zodat planten en vissen bij terugkomst op dezelfde plek staan
export function cellHash(i, j, k = 0) {
  let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263) + Math.imul(k | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
