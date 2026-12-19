// Hero-landmarks: the LOD rules (docs/LANDMARKS-HERO.md, ADR 0077). Pure: no three.js, no DOM, so scripts/landmarks_hero_test.mjs
// checks every rule without a browser. herolayer3d.js is the three side.
//
// Levels: 0 hero (15 000 to 60 000 triangles), 1 mass (about 4 000), 2 silhouette (about 800: the form the landmark always had),
// 3 far (a block and a spire: tens of triangles). Distances are metres from the camera to the landmark centre.
//
// Samen spelen: nothing here is shared or sent. The models are static and deterministic (the same footprint gives the same
// triangles for every player); the level a player sees depends only on his own camera and his own quality setting.

export const LEVELS = 4;
export const LOD1_DIST = 400;      // the mass level up to here
export const LOD2_DIST = 1500;     // the silhouette up to here, further on the far level
export const HYSTERESIS = 0.08;    // 8%: finer only below t*(1-h), coarser only above t*(1+h)

// the hero radius per quality step (settings.quality + drawDistance): Laag has no hero level at all
export const HERO_RADIUS = Object.freeze({ laag: 0, middel: 80, hoog: 160, ultra: 180 });
export const MAX_HERO0 = 3;          // at most this many heroes at level 0 at the same time
export const TRI_BUDGET = 250000;    // triangles of all heroes together (the level each has now)
export const BYTES_BUDGET = 40 * 1024 * 1024; // RESIDENT geometry bytes of all heroes together at any moment (docs/LANDMARKS-GEHEUGEN.md); the raw sum of all models is no budget: it grows with every model
export const MAX_RESIDENT0 = 4;      // level-0 geometries resident at once (the 3 shown plus one in hysteresis)
export const MAX_HERO1 = 20;         // level-1 (mass) geometries resident at once; the nearest ones within HERO1_RANGE get one
export const HERO1_RANGE = LOD2_DIST;  // a mass level is built inside this distance (if the instance is among the nearest MAX_HERO1)
export const HERO1_KEEP = 24;        // a mass level already built stays while its instance is among the nearest HERO1_KEEP (hysteresis of 4 on MAX_HERO1)
export const MAX_SIL = 64;           // hero silhouettes (the old forms, about 800 triangles) counted in the resident model
export const BYTES_PER_TRI = 3 * (12 + 8 + 3 + 3); // GeoBuilder.build(): position f32x3, uv f32x2, colour u8x3, normal i8x3 per vertex
export const SLICE_MS = 8;           // one build slice never takes longer than this

// the step of the quality ladder the settings are on (qualityladder.js: laag, middel, hoog = "Hoog", and "Ultra" = hoog + heelver)
export function heroStep(quality, drawDistance) {
  if (quality === 'laag') return 'laag';
  if (quality === 'middel') return 'middel';
  return drawDistance === 'heelver' ? 'ultra' : 'hoog';
}
export const heroRadius = (step, reach = 1) => (HERO_RADIUS[step] || 0) * Math.max(1, reach);

// The level for distance d. prev: the level it was at (-1 for none), r0: the hero radius (0 = no hero level on this step).
// A change to a finer level needs d < t * (1 - h), to a coarser one d > t * (1 + h): no flicker on the border.
export function pickLevel(d, prev, r0) {
  const t = [r0, LOD1_DIST, LOD2_DIST];
  let lv = LEVELS - 1;
  for (let i = 0; i < t.length; i++) { if (t[i] > 0 && d < t[i]) { lv = i; break; } }
  if (prev < 0 || prev === lv) return lv;
  if (lv < prev) { // finer: the border between lv and prev is t[prev - 1]
    const b = t[prev - 1];
    return d < b * (1 - HYSTERESIS) ? lv : prev;
  }
  // coarser: the border between prev and lv is t[prev]
  const b = t[prev];
  return d > b * (1 + HYSTERESIS) ? lv : prev;
}

// Which of the heroes may use level 0 now: the camera position and a list of { id, d, tris0, tris1, wantsHero } (d: the distance
// to the camera). At most MAX_HERO0, the nearest first, and the total of triangles (the level each ends at) within TRI_BUDGET.
// Returns a Set of ids that may be at level 0. Deterministic: ties go by id.
export function allowHero0(list, { maxHero0 = MAX_HERO0, budget = TRI_BUDGET } = {}) {
  const want = list.filter((h) => h.wantsHero).sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1));
  const ok = new Set();
  let used = 0;
  // the rest stand at their mass level (an upper bound), but only what is within the mass distance is in view at that level: with hundreds of
  // heroes loaded (docs/LANDMARKS-GEHEUGEN.md) the far ones must not use up the budget of the near ones
  const inView = (h) => h.d === undefined || h.d < LOD1_DIST * (1 + HYSTERESIS);
  for (const h of list) if (!h.wantsHero && inView(h)) used += h.tris1 || 0;
  for (const h of want) {
    const extra = h.tris0 - (h.tris1 || 0);
    if (ok.size < maxHero0 && used + h.tris1 + extra <= budget) { ok.add(h.id); used += h.tris1 + extra; } else used += h.tris1 || 0;
  }
  return ok;
}

// The resident cache of level-0 geometry: hero geometry is built when the camera comes within `keepFactor` times the hero radius
// and dropped when it is beyond `dropFactor` times; at most `max` resident at once (the farthest goes first). Returns the ids to drop.
export function evictHero0(resident, { max = 4, dropFactor = 2.2 } = {}) {
  // resident: [{ id, d, r0 }]
  const drop = [];
  const keep = [];
  for (const r of resident) { if (r.d > r.r0 * dropFactor || r.r0 === 0) drop.push(r.id); else keep.push(r); }
  keep.sort((a, b) => a.d - b.d);
  for (let i = max; i < keep.length; i++) drop.push(keep[i].id);
  return drop;
}

// The nearest heroes (at most `max`, within `range` metres of the camera) that may keep a level-1 (mass) geometry: list of { id, d }; ties by id.
export function nearestHero1(list, { max = MAX_HERO1, range = HERO1_RANGE } = {}) {
  const c = list.filter((h) => h.d < range).sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1));
  return new Set(c.slice(0, max).map((h) => h.id));
}

// The resident geometry bytes of a worst-case moment: the `l0` largest level-0 triangle counts (at most MAX_RESIDENT0), the `l1` largest level-1
// counts (at most MAX_HERO1), `sil` silhouettes of about 800 triangles and the far levels of `far` instances (`farTris` each).
export function residentBytes({ l0 = [], l1 = [], sil = 0, far = 0, farTris = 60 }) {
  const top = (a, n) => a.slice().sort((x, y) => y - x).slice(0, n).reduce((s, v) => s + v, 0);
  return (top(l0, MAX_RESIDENT0) + top(l1, MAX_HERO1) + Math.min(sil, MAX_SIL) * 800 + far * farTris) * BYTES_PER_TRI;
}
