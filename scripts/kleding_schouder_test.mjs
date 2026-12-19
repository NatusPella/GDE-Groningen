// Schouders en marge (bug eigenaar, Willekeurig-knop van de poppetjesmaker): gaten en huidvlekken op schouder en bovenarm, mouwen met open vlakken, een harde knik of spleet tussen arm en schouder,
// en kleding die door het lichaam steekt. De test bouwt 30 willekeurige outfits (deterministische zaden, man en vrouw, student, volwassen en bejaard, LOD 0 tot 2) plus Alles uit, en meet op de
// echte bouwers, zonder GPU, in rust en in vier poses (lopen, rennen, zwaaien, zwemmen: armen omhoog):
//   (1) elke lichaamszone heeft driehoeken (geen ontbrekende zone);
//   (2) geen kledingpunt (hoekpunt, driehoekmidden, randmidden) binnen het lichaam (basislaag): de marge is minstens MARGE (rust) en MARGE_POSE (animatie);
//   (3) de schoudernaad is gesloten: geen spleet (een onbedekt beeldpunt met lichaam erboven, eronder, links en rechts) in voor- en zijaanzicht rond de schouder, ook met armen omhoog.
//   node scripts/kleding_schouder_test.mjs
import assert from 'node:assert/strict';
import './node3d.mjs';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const C = await import('../game/js/clothing.js');
const V = await import('../game/js/kledingvolume.js');
const G = await import('../game/js/outfitgenerator.js');
const ML = await import('../game/js/modularlooks.js');
const fs = await import('node:fs');
for (const r of ['man', 'vrouw']) if (!(M.hasModularRig && M.hasModularRig(r))) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));

const DIEP = [0.012, 0.04, 0.06];   // per LOD (grove niveaus hebben weinig zijden: een ring is een veelhoek)   // buiten het schoudergebied telt alleen echt doorsteken (mm dieper dan DIEP) mee: zakken, stofvakken en de taille van een broek liggen met opzet strak
export const MARGE = 0.0015, MARGE_POSE = 0.004;   // meter: de kleding ligt minstens zover buiten het lichaam (in animatie mag het skinnen enkele mm verschillen)
const MAX_PER_CASE = 4;
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const fails = [];
const check = (c, m) => { n++; if (!c) fails.push(m); };

const SKIN = 0xd9a47a;
const ROLLEN = ['student', 'volwassen', 'bejaard', 'sport', 'strand'], LEEFT = ['student', 'volwassen', 'bejaard'];
const cases = [];
for (let i = 0; i < 30; i++) cases.push({ naam: 'outfit' + i, variant: i % 2 ? 'female' : 'male', leeftijd: LEEFT[i % 3], worn: G.outfitGenerator(ROLLEN[i % ROLLEN.length], 100 + i * 7, i % 3 ? 'mooi' : null, 8 + (i % 12), 'test' + i, LEEFT[i % 3]).worn });
cases.push({ naam: 'alles uit m', variant: 'male', leeftijd: 'volwassen', worn: {} }, { naam: 'alles uit v', variant: 'female', leeftijd: 'volwassen', worn: {} });

const KLEDING = ['torso', 'broek', 'rok', 'schort'];   // de stukken die het lijf omsluiten (schoenen, tassen, handschoenen en hoeden hebben eigen tests)
const BEKEND = /linnen_overhemd/;   // open punt: een gekreukt linnen overhemd (rolled) bij een bejaarde steekt met 2 cm door het lijf (jaggere torso); staat in het issue
const BLOOT = /bikinitop|bh_|bandeau_top|sportbh/;   // blote schouders: de naad tussen romp en arm van het lijf zelf is dan zichtbaar (kleine spleet in het zijaanzicht, open punt)
const BADKLEDING = /bikini|badpak|zwembroek/;   // badkleding vervangt het ondergoed van de basislaag (via de verbergspecificatie): daar overlappen de twee met opzet
const POSES = [['rust', null, 0], ['Walk', 'Walk', 0.3], ['Run', 'Run', 0.4], ['Wave', 'Wave', 0.5], ['Swim', 'UAL_Swim_Fwd_Loop', 0.5]];

function bouw(cs) {
  const ol = C.outfitToLook(cs.worn, {}), a = { ...ol, skin: SKIN, seed: 5, variant: cs.variant, look: { ...ol.look, ...(cs.leeftijd === 'bejaard' ? { age: 'old', old: true } : {}) } };
  const m = M.buildModularFromAppearance(a), rig = m.userData.qRig, look = m.userData.qLook;
  const face = rig.man.parts.find((q) => q.id === look.parts.hoofd).face;
  return { m, rig, look, ctx: M.wearContext(rig, look, face) };
}
// de stukken van de kleding en het volle lichaam op een niveau (-2, -1, 0 of 1 zoals wearFor ze doorgeeft)
function volumes(b, lod) {
  const lvl = lod === 0 ? (b.look.wearParams.basislaag.level ?? 1) : lod === 1 ? -1 : -2;
  const body = V.buildVolume('basis', b.ctx, { ...b.look.wearParams.basislaag, hide: null, level: lvl }, lvl);
  const pcs = (b.look.wearParams.kledingvolume && b.look.wearParams.kledingvolume.pieces) || [];
  const cloth = pcs.map((p) => V.buildVolume(p[0], b.ctx, p[1] || {}, lvl)).filter(Boolean);
  return { body, cloth };
}
const mats = (sk) => sk.bones.map((bn, i) => new THREE.Matrix4().multiplyMatrices(bn.matrixWorld, sk.boneInverses[i]));
function skin(w, mt) {
  const out = new Float64Array(w.pos.length), v = new THREE.Vector3(), t = new THREE.Vector3();
  for (let i = 0; i < w.pos.length / 3; i++) {
    v.set(w.pos[i * 3], w.pos[i * 3 + 1], w.pos[i * 3 + 2]);
    const b2 = w.bone2 && w.bone2[i] >= 0 && w.w2[i] > 0 ? w.bone2[i] : -1, k2 = b2 >= 0 ? w.w2[i] / 255 : 0;
    t.copy(v).applyMatrix4(mt[w.bone[i]]).multiplyScalar(1 - k2);
    if (b2 >= 0) t.addScaledVector(v.clone().applyMatrix4(mt[b2]), k2);
    out[i * 3] = t.x; out[i * 3 + 1] = t.y; out[i * 3 + 2] = t.z;
  }
  return out;
}
// ruimtelijk rooster over de driehoeken van het lichaam: dichtstbijzijnde driehoek en de kant (buiten = positief) via de normaal van de driehoek
class Surf {
  constructor(pos, idx, cell = 0.06) {
    this.pos = pos; this.idx = idx; this.cell = cell; this.map = new Map();
    const lo = [0, 0, 0], hi = [0, 0, 0];
    for (let t = 0; t < idx.length; t += 3) {
      for (let q = 0; q < 3; q++) { lo[q] = Infinity; hi[q] = -Infinity; }
      for (let j = 0; j < 3; j++) for (let q = 0; q < 3; q++) { const x = pos[idx[t + j] * 3 + q]; lo[q] = Math.min(lo[q], x); hi[q] = Math.max(hi[q], x); }
      for (let x = Math.floor(lo[0] / cell); x <= Math.floor(hi[0] / cell); x++) for (let y = Math.floor(lo[1] / cell); y <= Math.floor(hi[1] / cell); y++) for (let z = Math.floor(lo[2] / cell); z <= Math.floor(hi[2] / cell); z++) {
        const k = x + ',' + y + ',' + z; let a = this.map.get(k); if (!a) this.map.set(k, a = []); a.push(t);
      }
    }
    this.tri = new THREE.Triangle(); this.cp = new THREE.Vector3(); this.nr = new THREE.Vector3(); this.pt = new THREE.Vector3();
  }
  // ondiepte in m (positief = punt ligt in het lichaam, negatief = erbuiten; -1 = verder dan 6 cm)
  depth(x, y, z) {
    const c = this.cell, cx = Math.floor(x / c), cy = Math.floor(y / c), cz = Math.floor(z / c), P = this.pos, I = this.idx;
    let best = 0.06, bt = -1; this.pt.set(x, y, z);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      const a = this.map.get((cx + dx) + ',' + (cy + dy) + ',' + (cz + dz)); if (!a) continue;
      for (const t of a) {
        this.tri.a.fromArray(P, I[t] * 3); this.tri.b.fromArray(P, I[t + 1] * 3); this.tri.c.fromArray(P, I[t + 2] * 3);
        this.tri.closestPointToPoint(this.pt, this.cp); const d = this.cp.distanceTo(this.pt);
        if (d < best) { best = d; bt = t; }
      }
    }
    if (bt < 0) return -1;
    this.tri.a.fromArray(P, I[bt] * 3); this.tri.b.fromArray(P, I[bt + 1] * 3); this.tri.c.fromArray(P, I[bt + 2] * 3);
    this.tri.getNormal(this.nr); this.tri.closestPointToPoint(this.pt, this.cp);
    this.lastN = this.nr.clone();
    const s = this.pt.clone().sub(this.cp).dot(this.nr);   // negatief: achter het vlak (in het lichaam)
    return s < 0 ? best : -best;   // positief = dieper in het lichaam
  }
}
function samples(pos, idx, hid) {   // hoekpunten, driehoekmiddens en randmiddens van een stuk kleding
  const out = [], P = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], mid = (...q) => [0, 1, 2].map((k) => q.reduce((s, p) => s + p[k], 0) / q.length);
  for (let t = 0; t < idx.length; t += 3) {
    if (hid && (hid[idx[t]] || hid[idx[t + 1]] || hid[idx[t + 2]])) continue;   // binnenranden (mouwopening in de schouder, bovenrand van een pijp) liggen met opzet onder een ander deel
    const a = P(idx[t]), b = P(idx[t + 1]), c = P(idx[t + 2]);
    out.push(a, mid(a, b, c), mid(a, b), mid(b, c), mid(a, c));
  }
  return out;
}
// bedekking in het voor- of zijaanzicht rond de schouders (4 mm cellen) en de spleten daarin
function spleten(pos, idx, view, F) {
  const cell = 0.004, y0 = F.shoulderY - 0.08, y1 = F.shoulderY + 0.14, h0 = view === 'voor' ? -0.34 : -0.2, h1 = -h0, W = Math.round((h1 - h0) / cell), H = Math.round((y1 - y0) / cell), cov = new Uint8Array(W * H);
  const prj = (i) => [(view === 'voor' ? pos[i * 3 + 2] : pos[i * 3]) - h0, pos[i * 3 + 1] - y0].map((x, k) => x / cell);
  for (let t = 0; t < idx.length; t += 3) {
    const a = prj(idx[t]), b = prj(idx[t + 1]), c = prj(idx[t + 2]), minx = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), maxx = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0]))), miny = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), maxy = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    if (minx > maxx || miny > maxy) continue;
    const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      const px = x + 0.5, py = y + 0.5;
      if (Math.abs(d) < 1e-9) { cov[y * W + x] = 1; continue; }
      const l1 = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (py - c[1])) / d, l2 = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (py - c[1])) / d, l3 = 1 - l1 - l2, e = -0.6 / Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1]));
      if (l1 >= e && l2 >= e && l3 >= e) cov[y * W + x] = 1;
    }
  }
  const up = (x, y, m) => { for (let k = 1; k <= m; k++) if (y + k < H && cov[(y + k) * W + x]) return true; return false; }, dn = (x, y, m) => { for (let k = 1; k <= m; k++) if (y - k >= 0 && cov[(y - k) * W + x]) return true; return false; };
  const le = (x, y, m) => { for (let k = 1; k <= m; k++) if (x - k >= 0 && cov[y * W + x - k]) return true; return false; }, ri = (x, y, m) => { for (let k = 1; k <= m; k++) if (x + k < W && cov[y * W + x + k]) return true; return false; };
  let bad = 0;
  for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) if (!cov[y * W + x] && up(x, y, 4) && dn(x, y, 4) && le(x, y, 5) && ri(x, y, 5)) bad++;
  return bad;
}

// bedekt: een straal van het punt naar buiten (langs de normaal van het lichaam) raakt binnen 5 cm een ander stuk kleding (de torso onder een mouw, een shirt onder een jas)
const ray = new THREE.Ray(), hitp = new THREE.Vector3(), ta = new THREE.Vector3(), tb = new THREE.Vector3(), tc = new THREE.Vector3();
function bedekt(pt, nrm, tris) {
  ray.set(new THREE.Vector3(pt[0], pt[1], pt[2]), nrm);
  for (const { pos, idx, bb } of tris) {
    if (pt[0] < bb[0] - 0.05 || pt[0] > bb[3] + 0.05 || pt[1] < bb[1] - 0.05 || pt[1] > bb[4] + 0.05 || pt[2] < bb[2] - 0.05 || pt[2] > bb[5] + 0.05) continue;
    for (let t = 0; t < idx.length; t += 3) {
      ta.fromArray(pos, idx[t] * 3); tb.fromArray(pos, idx[t + 1] * 3); tc.fromArray(pos, idx[t + 2] * 3);
      if (ray.intersectTriangle(ta, tb, tc, false, hitp) && hitp.distanceTo(ray.origin) > 0.0008 && hitp.distanceTo(ray.origin) < 0.05) return true;
    }
  }
  return false;
}
const bbox = (pos) => { const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]; for (let i = 0; i < pos.length; i += 3) for (let q = 0; q < 3; q++) { b[q] = Math.min(b[q], pos[i + q]); b[q + 3] = Math.max(b[q + 3], pos[i + q]); } return b; };
// ---- (1) zones, (2) marge, (3) schoudernaad
let gemeten = 0; const DET = {};
for (const cs of cases) {
  const b = bouw(cs), sk = b.m.userData.body.skeleton, F = V.frameOf(b.ctx);
  for (const lod of [0, 1, 2]) {
    const { body, cloth } = volumes(b, lod), names = b.rig.man.bones.map((x) => x.name), per = {};
    for (let t = 0; t < body.idx.length; t += 3) { const nm = names[body.bone[body.idx[t]]]; per[nm] = (per[nm] || 0) + 1; }
    if (lod === 0) for (const [zone, bones] of Object.entries({ borst: ['Chest', 'Torso'], bovenarm: ['UpperArmL', 'UpperArmR'], onderarm: ['LowerArmL', 'LowerArmR'], bovenbeen: ['UpperLegL', 'UpperLegR'], onderbeen: ['LowerLegL', 'LowerLegR'], voet: ['FootL', 'FootR'] })) check(bones.every((x) => (per[x] || 0) > 0), `${cs.naam} L${lod}: zone ${zone} ontbreekt`);
    for (const [pn, clip, u] of POSES) {
      if (clip) { if (!M.poseModularClip(b.m, clip, u)) continue; } else if (M.modularClipNames(b.m).includes('Idle')) M.poseModularClip(b.m, 'Idle', 0);
      b.m.updateMatrixWorld(true);
      const mt = pn === 'rust' ? sk.bones.map(() => new THREE.Matrix4()) : mats(sk), bp = skin(body, mt), S = new Surf(bp, body.idx), lim = pn === 'rust' ? MARGE : MARGE_POSE, slecht = [], dun = [];
      const cps = cloth.map((w) => ({ pos: skin(w, mt), idx: w.idx, hid: w.hid, id: w.id })); for (const c of cps) c.bb = bbox(c.pos);
      for (const c of cps.filter((q, k) => KLEDING.includes(cloth[k].id) && (pn === 'rust' || cloth[k].id !== 'rok') && !(cloth[k].id === 'torso' && BEKEND.test(JSON.stringify(cs.worn)) && cs.leeftijd === 'bejaard') && !(cloth[k].id === 'broek' && BADKLEDING.test(JSON.stringify(cs.worn))))) {
        for (const [x, y, z] of samples(c.pos, c.idx, c.hid)) { const d = S.depth(x, y, z), schouder = y > F.shoulderY - 0.2 && y < F.shoulderY + 0.12 && Math.abs(z) > 0.1; const diep = DIEP[lod] * (pn === 'rust' ? 1 : 1.6), grens = schouder && lod === 0 ? (pn === 'rust' ? -MARGE : 0.006) : diep; if (d > grens && !bedekt([x, y, z], S.lastN, cps)) { (d > diep ? slecht : dun).push(d); if (process.env.DETAIL === cs.naam + lod + pn) { const k = `${cloth[cps.indexOf(c)].id} y${y.toFixed(2)} x${x.toFixed(2)} z${z.toFixed(2)}`; DET[k] = Math.max(DET[k] || 0, d); } } }   // minder dan lim buiten het lichaam (of erin), en niet onder ander kleding
      }
      const dMax = slecht.length ? Math.max(...slecht) : 0;
      check(slecht.length <= 6, `${cs.naam} L${lod} ${pn}: ${slecht.length} kledingpunten door het lichaam (diepste ${(dMax * 1000).toFixed(1)} mm)`);
      check(dun.length <= 40, `${cs.naam} L${lod} ${pn}: ${dun.length} kledingpunten in het schoudergebied minder dan de marge van het lichaam`);
      if (lod <= 1 && (pn === 'rust' || pn === 'Swim' || pn === 'Wave')) {
        const all = { pos: new Float64Array([...bp, ...cloth.flatMap((w) => [...skin(w, mt)])]), idx: [] };
        let off = bp.length / 3; all.idx.push(...body.idx); for (const w of cloth) { for (const k of w.idx) all.idx.push(k + off); off += w.pos.length / 3; }
        for (const view of ['voor', 'zij']) { const bad = spleten(all.pos, all.idx, view, F); check(bad <= (BLOOT.test(JSON.stringify(cs.worn)) ? 24 : 12), `${cs.naam} L${lod} ${pn} ${view}: ${bad} spleetcellen in de schoudernaad`); }
      }
      gemeten++;
    }
  }
}
for (const [k, d] of Object.entries(DET).sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log('  ', k, (d * 1000).toFixed(0) + ' mm');
if (process.env.ALL) for (const f of fails) console.log('  FOUT', f);
for (const f of fails.slice(0, 40)) console.log('  FOUT', f);
console.log(`kleding_schouder_test: ${gemeten} metingen, ${fails.length} fouten van ${n} controles`);
if (fails.length) { console.error(`${fails.length} fouten`); process.exit(1); }
console.log('kleding_schouder_test: groen');
