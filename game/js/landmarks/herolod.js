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
export const BYTES_BUDGET = 40 * 1024 * 1024; // geometry bytes of all hero models together (all levels, all landmarks)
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
  // the rest stand at their mass level (an upper bound), but only what is within the mass distance is in view at that level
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

// The resident geometry cache (LRU by distance): the total of all hero geometry on the client stays within RESIDENT_BYTES (40 MB, the
// weak-PC norm of ADR 0079). Level 0 may hold at most L0_BYTES, the mass level L1_BYTES; whatever is over goes, the farthest first, but
// never what is inside its own range (a mass level inside LOD1_DIST, a hero level inside its radius). list: [{ id, d, bytes, keep }]
// (keep: the distance up to which it must stay); returns the ids to drop.
export const RESIDENT_BYTES = 40 * 1024 * 1024;
export const L0_BYTES = 16 * 1024 * 1024;
export const L1_BYTES = 12 * 1024 * 1024;
export function evictByBytes(list, budget) {
  let total = list.reduce((a, h) => a + h.bytes, 0);
  const drop = [];
  for (const h of list.slice().sort((a, b) => b.d - a.d)) {
    if (total <= budget) break;
    if (h.d <= h.keep) continue;
    drop.push(h.id); total -= h.bytes;
  }
  return drop;
}

