// Voorwerpen in de handen in ALLE animaties (29-11, naast cutscene_grip_test.mjs voor cutscenes): geometrie, geen bronregex.
// Per (voorwerp, animatie) op beide rigs: hoe ver ligt de handpalm van het voorwerp (grijppunt), steekt het voorwerp door de onderarm
// (hoekpunten binnen de capsule pols-elleboog), en zit de handpalm diep IN het voorwerp (van binnenuit) in plaats van eromheen.
//   node scripts/handobjects_audit_test.mjs [--verbose]
import './node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const P = await import('../game/js/models3d_people.js');
const H = await import('../game/js/handprops.js');
const S = await import('../game/js/streetlife3d.js');
const W = await import('../game/js/models3d_weapons.js');
const VERBOSE = process.argv.includes('--verbose');
let n = 0, fails = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));

export const LIMITS = { palm: 0.05, forearm: 0.025, inside: 0.03 };
const V = () => new THREE.Vector3();
const bone = (m, nm) => m.userData.qBones[m.userData.qIdxBy[nm]];
const frame = (m, steps, speed = 0, each = null) => { for (let f = 0; f < steps; f++) { P.animatePersonWalk(m, speed, 1 / 60); if (each) each(f); } m.updateMatrixWorld(true); };

// de driehoeken van een voorwerp in de wereld (alleen zichtbare meshes), met de hoekpunten voor de onderarmcontrole
function partsOf(obj) {
  obj.updateMatrixWorld(true);
  const tris = [], verts = [];
  obj.traverse((o) => {
    if (!o.isMesh || !o.geometry || o.skeleton) return;
    for (let v = o; v; v = v.parent) if (v.visible === false) return;
    const g = o.geometry, pos = g.attributes.position, idx = g.index;
    const w = [];
    for (let i = 0; i < pos.count; i++) w.push(V().fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld));
    verts.push(...w);
    const cnt = idx ? idx.count : pos.count;
    for (let i = 0; i < cnt; i += 3) tris.push(new THREE.Triangle(w[idx ? idx.getX(i) : i], w[idx ? idx.getX(i + 1) : i + 1], w[idx ? idx.getX(i + 2) : i + 2]));
  });
  return { tris, verts };
}
const _c = V(), _a = V();
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0.577, 0.577, 0.577], [-0.577, 0.577, -0.577], [0.577, -0.577, -0.577], [-0.577, -0.577, 0.577]].map((d) => V().fromArray(d).normalize());
const _ray = new THREE.Ray(), _hit = V();
// afstand van een wereldpunt tot het oppervlak, en of het erbinnen zit (meerderheid van de stralen met een oneven aantal treffers)
function toParts(parts, world) {
  let dist = 1e9;
  for (const t of parts.tris) { t.closestPointToPoint(world, _c); const d = _c.distanceTo(world); if (d < dist) dist = d; }
  let odd = 0;
  for (const d of DIRS) {
    _ray.set(world, d);
    let hits = 0;
    for (const t of parts.tris) if (_ray.intersectTriangle(t.a, t.b, t.c, false, _hit)) hits++;
    if (hits % 2) odd++;
  }
  const inside = odd > DIRS.length / 2;
  return { dist: inside ? 0 : dist, depth: inside ? dist : 0 };
}
const corners = (parts) => parts.verts;
// hoe diep (m) een punt in de onderarm (de capsule van elleboog tot pols) zit; alleen het deel tot kort voor de pols
function forearmDepth(m, side, pts) {
  const a = bone(m, 'LowerArm' + side).getWorldPosition(V()), b = bone(m, 'Wrist' + side).getWorldPosition(V());
  const ab = b.clone().sub(a), len2 = ab.lengthSq(), r = 0.035 * (m.scale.y || 1);
  let worst = 0;
  for (const p of pts) {
    const t = p.clone().sub(a).dot(ab) / len2;
    if (t < 0.1 || t > 0.85) continue;
    const d = p.distanceTo(a.clone().addScaledVector(ab, t));
    worst = Math.max(worst, r - d);
  }
  return worst;
}
// een hand die een voorwerp van handprops.js vasthoudt draait om het voorwerp (modularHandOnRod): de palm is dan pols + vingerrichting, niet de lijn langs de onderarm
const palmOf = (m, side) => (m.userData.qHandGrip ? H.palmWorld({ handAxes: M.modularHandAxes, palm: M.HAND_PALM }, m, m.userData, side, V()) : M.modularHandPoint(m, side, V()));
export function measure(m, obj, side) {
  const parts = partsOf(obj);
  const palm = palmOf(m, side), r = toParts(parts, palm);
  return { palm: r.dist, inside: r.depth, forearm: forearmDepth(m, side, corners(parts)) };
}
const rows = [];
export function check(tag, m, obj, side, lim = LIMITS, only = null) {
  const r = measure(m, obj, side);
  rows.push({ tag, ...r });
  if (VERBOSE) console.log(tag.padEnd(48), `palm ${(r.palm * 100).toFixed(1)}  in ${(r.inside * 100).toFixed(1)}  onderarm ${(r.forearm * 100).toFixed(1)} cm`);
  if (!only || only.includes('palm')) ok(r.palm <= lim.palm, `${tag}: de handpalm is ${(r.palm * 100).toFixed(1)} cm van het voorwerp (max ${lim.palm * 100})`);
  if (!only || only.includes('inside')) ok(r.inside <= lim.inside, `${tag}: de handpalm zit ${(r.inside * 100).toFixed(1)} cm IN het voorwerp (max ${lim.inside * 100})`);
  if (!only || only.includes('forearm')) ok(r.forearm <= lim.forearm, `${tag}: het voorwerp steekt ${(r.forearm * 100).toFixed(1)} cm door de onderarm (max ${lim.forearm * 100})`);
  return r;
}
export const ctx = { M, P, S, W, THREE, V, bone, frame, ok, check, measure, rows, partsOf, VERBOSE };

const only = process.argv.find((a) => a.startsWith('--deel='));
const parts = only ? only.slice(7).split(',') : ['wapens', 'lagen', 'houdingen', 'dragen'];
for (const p of parts) { const mod = await import(`./handobjects/${p}.mjs`).catch((e) => { console.log('deel', p, 'mist:', e.message); return null; }); if (mod) await mod.run(ctx); }
const worst = rows.reduce((a, r) => ({ palm: Math.max(a.palm, r.palm), inside: Math.max(a.inside, r.inside), forearm: Math.max(a.forearm, r.forearm) }), { palm: 0, inside: 0, forearm: 0 });
console.log(`${rows.length} gevallen; slechtste: palm ${(worst.palm * 100).toFixed(1)} cm, in het voorwerp ${(worst.inside * 100).toFixed(1)} cm, door de onderarm ${(worst.forearm * 100).toFixed(1)} cm`);
console.log(fails ? `${fails} van ${n} mislukt` : `ok: ${n} controles`);
process.exit(fails ? 1 : 0);
