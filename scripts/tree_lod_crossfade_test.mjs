// Dekking van de boomniveaus over de afstand (29-11, melding eigenaar: "bomen tussen LOD's faden weg voordat de nieuwe infaden").
// Simuleert een boom van een bos en een speler die van of naar hem toe rijdt (herbouw elke 8 m, billboards elke 40 m, de camera tot
// CAM_REACH_M van het aandachtspunt) en telt per afstand welk deel van de 16 dither-pixels door minstens een laag wordt getekend:
// de hele boom (popinrules.edgeFadeKeep), de twee verre kronen en de billboard (de vensters van lodBandWindows, de formule van de shader).
// Faalt als de dekking onder DEKKING_MIN komt op een afstand waar de boom hoort te staan.
//   node scripts/tree_lod_crossfade_test.mjs
import assert from 'node:assert/strict';
import { lodBandWindows, LOD_SCALE, lodSpec } from '../game/js/lodregistry.js';
import { edgeFadeKeep, REBUILD_STEP_M } from '../game/js/popinrules.js';
import { TREE_DRAW_DIST, CAM_REACH_M, treeEdgeBand, treeHandoffWindow, treeFirstLimit } from '../game/js/treelod.js';
import { treeFarLevels, treeIsNear, treeImpostorWanted } from '../game/js/treelodplan.js';

const DEKKING_MIN = 0.95, MOVE = 40;
const BAYER = Array.from({ length: 16 }, (_, i) => i / 16); // de 16 drempels van ldBayer4 (lodkit3d.js)

// de shader van lodFadeMaterial: een pixel blijft staan als bayer >= 1 - in en bayer < uit
function crownVisible(scale, L, d, b) {
  const [x, y, z, w] = lodBandWindows('treecrown', L, 3, scale);
  const lin = Math.min(1, Math.max(0, (d - x) / Math.max(1e-3, y - x)));
  const lout = 1 - Math.min(1, Math.max(0, (d - z) / Math.max(1e-3, w - z)));
  return !(b < 1 - lin || b >= lout);
}
const [EDGE_S, EDGE_E] = treeEdgeBand();

// dekking (0..1) van een boom met de gegeven lijststand op camera-afstand d
function coverage(state, scale, d) {
  let kept = 0;
  for (const b of BAYER) {
    let v = state.near && b < edgeFadeKeep(d, EDGE_S, EDGE_E);
    for (const L of state.far) if (crownVisible(scale, L, d, b)) v = true;
    if (state.bill && crownVisible(scale, 2, d, b)) v = true;
    if (v) kept++;
  }
  return kept / 16;
}
// per pixel precies één laag binnen het overgangsvenster van de hele boom: dubbel getekend telt als fout (hele boom + kroon)
function overlap(state, scale, d) {
  let both = 0;
  for (const b of BAYER) {
    const nearOn = state.near && b < edgeFadeKeep(d, EDGE_S, EDGE_E);
    const farOn = state.far.some((L) => crownVisible(scale, L, d, b));
    if (nearOn && farOn) both++;
  }
  return both / 16;
}

// één rit: de boom ligt op `t0` m van het begin, de speler rijdt `dir` (+1 van de boom af, -1 naar de boom toe) met `speed` m/s
function drive({ scale, speed, camReach, dir, t0, tEnd, fill = true }) {
  const spec = lodSpec('treecrown', 3, scale), reach = spec.weg;
  let minCov = 1, minAt = null, maxOverlap = 0, lastRebuild = null, lastImp = null;
  let state = { near: false, far: [], bill: false };
  const dt = 1 / 30, steps = Math.ceil(Math.abs(tEnd - t0) / (speed * dt));
  for (let i = 0; i <= steps; i++) {
    const travelled = i * speed * dt;
    const focus = dir > 0 ? t0 + travelled : t0 - travelled; // afstand boom - aandachtspunt
    if (focus < 1) break;
    if (lastRebuild === null || Math.abs(travelled - lastRebuild) > REBUILD_STEP_M) {
      lastRebuild = travelled;
      state = { ...state, near: fill && treeIsNear(focus), far: treeFarLevels(focus, fill, scale) };
    }
    if (lastImp === null || Math.abs(travelled - lastImp) >= MOVE) { lastImp = travelled; state.bill = fill && treeImpostorWanted(focus, scale, MOVE); }
    for (const cb of [-camReach, -camReach / 2, 0, camReach / 2, camReach]) {
      const d = focus + cb;
      if (d < 2 || d > reach) continue;
      const c = coverage(state, scale, d);
      if (c < minCov) { minCov = c; minAt = Math.round(d); }
      maxOverlap = Math.max(maxOverlap, overlap(state, scale, d));
    }
  }
  return { minCov, minAt, maxOverlap };
}

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// de vensters zelf: het uitdoven van de hele boom en het inkomen van de verre kroon vallen samen
{
  const [a, b] = treeHandoffWindow(), w = lodBandWindows('treecrown', 0, 3, 1);
  ok(w[0] === a && w[1] === b, 'de verre kroon komt in waar de hele boom uitdooft');
  ok(edgeFadeKeep(a - 0.01, EDGE_S, EDGE_E) === 1 && edgeFadeKeep(b + 0.01, EDGE_S, EDGE_E) === 0, 'de hele boom is vol voor het venster en weg erna');
  for (const sc of Object.values(LOD_SCALE)) {
    const s = lodSpec('treecrown', 3, sc);
    ok(s.grenzen[0] - s.band / 2 >= b, `bij schaal ${sc} begint de grove kroon (${s.grenzen[0]}) pas na het uitdoofvenster`);
  }
  ok(treeFirstLimit() >= b + 6, 'de vloer van de eerste grens ligt na het venster');
}
// rijden: van de boom af (de boom komt de nabijheid in en uit) en naar de boom toe, alle standen, twee snelheden en twee camera-afstanden
const rows = [];
for (const scale of Object.values(LOD_SCALE)) for (const speed of [4, 12, 30]) for (const camReach of [4, CAM_REACH_M]) {
  for (const [dir, t0, tEnd] of [[1, 20, 330], [-1, 330, 20]]) {
    const r = drive({ scale, speed, camReach, dir, t0, tEnd });
    rows.push({ scale, speed, camReach, dir, ...r });
    ok(r.minCov >= DEKKING_MIN, `schaal ${scale}, ${speed} m/s, camera ${camReach} m, ${dir > 0 ? 'van de boom af' : 'naar de boom toe'}: dekking ${r.minCov} op ${r.minAt} m (min ${DEKKING_MIN})`);
    ok(r.maxOverlap <= 0.25, `schaal ${scale}: de hele boom en de verre kroon staan nooit volop over elkaar (${r.maxOverlap})`);
  }
}
// een losse boom (geen bos) heeft geen verre kroon: hij dooft op de tekenstraal uit (draw-afstand, geen niveauwissel)
ok(treeFarLevels(150, false, 1).length === 0, 'een losse boom krijgt geen verre kroon');
console.log(`tree_lod_crossfade_test: ${n} controles, laagste dekking ${Math.min(...rows.map((r) => r.minCov)).toFixed(2)} over ${rows.length} ritten`);
