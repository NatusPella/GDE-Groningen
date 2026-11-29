import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// Headphones on a person's head, for every kind of person (procedural and modular rig, any hair or hat).
// The old code hung a band and two cups on `userData.head` with offsets made for the procedural head bone (origin at the neck, +y up).
// The modular head bone has another origin and its axes are turned, so `y = 0.2` went forward and the set sat on the forehead.
// Here the head is measured (the vertices skinned to the head bone, posed, in the person's own frame: x forward, y up, z sideways)
// and the set is built in that same frame; a wrapper under `userData.head` carries the frame along, so the set follows every head turn.
//   headphonesFit(metrics)            pure: where the cups and the band go (person frame)
//   measureHead(person)               the metrics of one person (call in a rest pose, after the look is built)
//   attachHeadphones(person, opts)    builds the set, hangs it on the head, returns the wrapper (or null without a head)

// Per rig: where the ears are and where the middle of the skull is, measured from the head bone origin (person frame).
const RIGS = {
  procedural: { ear: 0.155, cx: 0.0, halfZ: 0.092, crown: 0.283 },
  modular: { ear: 0.1, cx: 0.025, halfZ: 0.104, crown: 0.27 },
};
const CUP_R = 0.047;      // radius of a cup
const CUP_T = 0.034;      // thickness of a cup
const BAND_GAP = 0.012;   // the band floats this high above the crown / hat
const SHELL = 0.008;      // cushion clearance between the cup and the hair at the side

// Pure. metrics: { kind: 'procedural'|'modular', boneX, boneY, zHalf?, crownY? } (person frame; zHalf = half width of the head at ear height,
// crownY = highest point of head, hair and hat). Returns the placement of both cups and the half-ellipse of the band.
export function headphonesFit(metrics) {
  const rig = RIGS[metrics.kind] || RIGS.procedural;
  const earY = metrics.boneY + rig.ear;
  const cx = metrics.boneX + rig.cx;
  const halfZ = Number.isFinite(metrics.zHalf) ? Math.min(Math.max(metrics.zHalf, rig.halfZ * 0.8), rig.halfZ * 1.35) : rig.halfZ;
  const crown = Number.isFinite(metrics.crownY) ? Math.max(metrics.crownY, metrics.boneY + rig.crown * 0.85) : metrics.boneY + rig.crown;
  const cupZ = halfZ + SHELL + CUP_T / 2;               // centre of a cup, sideways; the inner face is SHELL clear of the head
  const top = crown + BAND_GAP;
  return {
    earY, cx, cupZ, cupR: CUP_R, cupT: CUP_T,
    band: { cx, cy: earY, a: cupZ, b: top - earY, top },   // half ellipse over the crown, from cup to cup (a sideways, b up)
  };
}

// Measure the head: the bone origin and the vertices of the head bone, all in the person frame.
export function measureHead(person) {
  const ud = person.userData;
  const head = ud && ud.head;
  if (!head) return null;
  person.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(person.matrixWorld).invert();
  const bone = new THREE.Vector3().setFromMatrixPosition(head.matrixWorld).applyMatrix4(inv);
  const modular = !!ud.qBones;
  const out = { kind: modular ? 'modular' : 'procedural', boneX: bone.x, boneY: bone.y, zHalf: NaN, crownY: NaN };
  const body = ud.body || person.children.find((c) => c.isSkinnedMesh);
  const g = body && body.geometry;
  const hi = modular ? ud.qIdx && ud.qIdx.head : 2;
  if (!g || !g.attributes.skinIndex || !Number.isInteger(hi) || hi < 0) return out;
  const pos = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const rig = RIGS[out.kind], earY = bone.y + rig.ear;
  const v = new THREE.Vector3();
  let crown = -Infinity, zMin = 0, zMax = 0, n = 0;
  for (let i = 0; i < pos.count; i++) {
    let best = 0, bw = 0;
    for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } }
    if (best !== hi) continue;
    v.fromBufferAttribute(pos, i);
    body.applyBoneTransform(i, v);
    v.applyMatrix4(body.matrixWorld).applyMatrix4(inv);
    if (v.y < bone.y + 0.02) continue;                    // neck and long hair below the jaw
    if (v.y > crown) crown = v.y;
    if (Math.abs(v.y - earY) < 0.035) { if (v.z < zMin) zMin = v.z; if (v.z > zMax) zMax = v.z; n++; }
  }
  if (Number.isFinite(crown) && crown > -Infinity) out.crownY = crown;
  // the narrower side: a ponytail or a bun on one side must not push both cups out
  if (n > 8 && zMin < 0 && zMax > 0) out.zHalf = Math.min(-zMin, zMax);
  return out;
}

const _mats = new Map();
function materialFor(color, mk) {
  const key = color + ':' + (mk ? 1 : 0);
  if (!_mats.has(key)) _mats.set(key, mk ? mk(color) : new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1 }));
  return _mats.get(key);
}

// The meshes of one set in the person frame (x forward, y up, z sideways). opts.material(color) makes a material (default: standard).
export function buildHeadphoneMeshes(fit, opts = {}) {
  const group = new THREE.Group();
  group.name = 'headphones';
  const mk = opts.material || null;
  const dark = materialFor(0x1b1d22, mk), shell = materialFor(0x2a2d34, mk), pad = materialFor(0x4a3f3a, mk);
  // band: half ellipse (cup to cup, over the crown) as a thin tube, in the plane x = cx
  const { cx, cy, a, b } = fit.band;
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const t = (i / 24) * Math.PI;
    pts.push(new THREE.Vector3(cx, cy + Math.sin(t) * b, Math.cos(t) * a));
  }
  const band = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 36, 0.011, 6, false), dark);
  band.name = 'headphones-band';
  group.add(band);
  for (const s of [-1, 1]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(fit.cupR, fit.cupR, fit.cupT, 14), shell);
    cup.rotation.x = Math.PI / 2;
    cup.position.set(fit.cx, fit.earY, s * fit.cupZ);
    cup.name = s < 0 ? 'headphones-cup-L' : 'headphones-cup-R';
    group.add(cup);
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(fit.cupR * 0.9, fit.cupR * 0.9, 0.012, 14), pad);
    cushion.rotation.x = Math.PI / 2;
    cushion.position.set(fit.cx, fit.earY, s * (fit.cupZ - fit.cupT / 2 - 0.004));
    cushion.name = 'headphones-pad';
    group.add(cushion);
  }
  return group;
}

// Hang a set on the head of `person` (a rest pose, look finished). Returns the wrapper group, which is a child of userData.head.
export function attachHeadphones(person, opts = {}) {
  const head = person && person.userData && person.userData.head;
  if (!head) return null;
  const metrics = measureHead(person);
  if (!metrics) return null;
  const fit = headphonesFit(metrics);
  const set = buildHeadphoneMeshes(fit, opts);
  // the wrapper turns the head frame back into the person frame (so the set is built in x forward / y up / z sideways) and follows the head
  const wrap = new THREE.Group();
  wrap.name = 'headphones-frame';
  wrap.matrixAutoUpdate = false;
  wrap.matrix.copy(head.matrixWorld).invert().multiply(person.matrixWorld);
  wrap.add(set);
  head.add(wrap);
  wrap.userData.fit = fit;
  wrap.userData.metrics = metrics;
  return wrap;
}
