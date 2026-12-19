// Meting van animaties met voorwerpen in node, zonder GPU (#1460, docs/ANIMATIE-OBJECTEN.md). Gedeeld door scripts/animatie_objecten_test.mjs
// (grenzen) en scripts/animatie_objecten_audit.mjs (tabel + json voor de doc en de galerij). Alles wordt gemeten op de echte modulaire mens
// (de rig, de IK en de bovenlijflaag van modularpeople.js) met de skinning van three: de hand, de mond en het voorwerp staan in de wereld
// zoals het spel ze zet, zonder beeld. Wat dit niet ziet (hoe het eruitziet, de nieuwe 3D-kleding op de kleding-branch) staat in de doc.
import '../node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
const M = await import('../../game/js/modularpeople.js');
const H = await import('../../game/js/handprops.js');
const G = await import('../../game/js/propgrips.js');
const A = await import('../../game/js/animstate.js');
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../../game/models/mensen/${r}.bin`, import.meta.url)));

export { THREE, M, H, G, A };
export const LIMITS = { grip: 1.5, axis: 8, lip: 2.0, reach: 1.5, headPen: 3.0, torsoPen: 1.5, sipMin: 1.2, sipMax: 2.5, biteMin: 1.0, biteMax: 2.0, chewMin: 2.0, chewMax: 4.0, tilt: 0.35, stokGrip: 3.0, rollGrip: 2.0, tip: 3.5, leanMin: 10, leanMax: 25 };

// De lichamen van de steekproef: bouw, geslacht, lengte, leeftijd (seed bepaalt kleren, lengte en bouw; scale vervangt de lengte of breedte)
export const BODIES = [
  { id: 'man gemiddeld', seed: 5, female: false },
  { id: 'vrouw gemiddeld', seed: 11, female: true },
  { id: 'kind', seed: 23, female: false, child: true },
  { id: 'oudere man', seed: 42, female: false, old: true },
  { id: 'man lang', seed: 7, female: false, sy: 1.09 },
  { id: 'vrouw breed', seed: 31, female: true, sx: 1.08, nonUniform: true },
];
export function makeFigure(b, left) {
  const m = M.buildModularPerson(b.seed, { female: b.female, child: !!b.child, old: b.old });
  M.setModularLod(m, 0);
  if (b.sy) m.scale.multiplyScalar(b.sy);
  if (b.sx) { m.scale.x *= b.sx; m.scale.z = m.scale.x; }
  m.userData.qLeft = !!left;
  m.updateMatrixWorld(true);
  return m;
}

// Zet de figuur op tijd t van een bovenlijfactie (zonder de menging: gewicht 1) en laat de animatie één stap rekenen
export function poseAt(m, name, t, speed = 0) {
  const ud = m.userData, sm = ud.qSM, idx = A.UPPER.indexOf(name);
  sm.upper = idx; sm.upperPrev = 0; sm.upperW = 1; sm.upperLease = Infinity; sm.upperDur = 0.01; ud.qUpId = idx; ud.qUpT = Math.max(0, t - 1 / 60);
  M.animateModular(m, speed, 1 / 60);
  m.updateMatrixWorld(true);
}
export function release(m) { M.modularUpperRelease(m); const sm = m.userData.qSM; sm.upper = 0; sm.upperPrev = 0; sm.upperW = 1; }

const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), ox = new THREE.Vector3(), oy = new THREE.Vector3(), oz = new THREE.Vector3();
const API = { handAxes: M.modularHandAxes, palm: M.HAND_PALM };
const cm = (x) => Math.round(x * 1000) / 10;   // m -> cm op 0,1
export const deg = (r) => Math.round(r * 18000 / Math.PI) / 100;

// De bolling van het hoofd en de romp van de gepose figuur (uit de gehuide punten) voor de doorsteekcontrole
function bodyHull(m) {
  const ud = m.userData, g = ud.body.geometry, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
  const head = ud.qIdxBy.Head, chest = [ud.qIdxBy.Chest, ud.qIdxBy.Torso, ud.qIdxBy.Abdomen, ud.qIdxBy.Body];
  const hp = [], tp = [];
  for (let i = 0; i < P.count; i++) {
    const b = SI.getX(i);
    if (SW.getX(i) < 0.9 || (b !== head && !chest.includes(b))) continue;
    v1.fromBufferAttribute(P, i); ud.body.applyBoneTransform(i, v1);
    (b === head ? hp : tp).push(v1.x, v1.y, v1.z);
  }
  // hoofd: ellipsoïde in de assen van het hoofdbot
  const hq = new THREE.Quaternion(); ud.qBones[head].getWorldQuaternion(hq); const hqi = hq.clone().invert();
  const sc = new THREE.Vector3(); m.getWorldScale(sc);
  let c = new THREE.Vector3(); for (let i = 0; i < hp.length; i += 3) c.add(v2.set(hp[i], hp[i + 1], hp[i + 2]));
  c.multiplyScalar(3 / hp.length);   // hoofdcentrum in mesh-lokale assen
  const ext = [0, 0, 0];
  for (let i = 0; i < hp.length; i += 3) { v2.set(hp[i] - c.x, hp[i + 1] - c.y, hp[i + 2] - c.z); v2.applyQuaternion(hqi); ext[0] = Math.max(ext[0], Math.abs(v2.x)); ext[1] = Math.max(ext[1], Math.abs(v2.y)); ext[2] = Math.max(ext[2], Math.abs(v2.z)); }
  // romp: capsule van de buik naar de nek met een straal uit de punten
  const a = new THREE.Vector3(), b2 = new THREE.Vector3();
  ud.qBones[ud.qIdxBy.Abdomen].getWorldPosition(a); m.worldToLocal(a); ud.qBones[ud.qIdxBy.Neck].getWorldPosition(b2); m.worldToLocal(b2);
  const ab = b2.clone().sub(a), L2 = ab.lengthSq(), ds = [];
  for (let i = 0; i < tp.length; i += 3) { v2.set(tp[i], tp[i + 1], tp[i + 2]); const t = Math.max(0, Math.min(1, v2.clone().sub(a).dot(ab) / L2)); ds.push(v2.distanceTo(a.clone().addScaledVector(ab, t))); }
  ds.sort((p, q) => p - q);
  return { head: { c, hqi, ext }, torso: { a, ab, L2, r: ds.length ? ds[Math.floor(ds.length * 0.6)] : 0.12 } };
}
// diepte (m, mesh-lokaal) waarmee een punt in de ellipsoïde van het hoofd zit (0 = erbuiten), en in de romp-capsule
function headDepth(h, p) { v2.copy(p).sub(h.c).applyQuaternion(h.hqi); const e = Math.hypot(v2.x / h.ext[0], v2.y / h.ext[1], v2.z / h.ext[2]); return e >= 1 ? 0 : (1 - e) * Math.min(h.ext[0], h.ext[1], h.ext[2]); }
function torsoDepth(t, p) { const k = Math.max(0, Math.min(1, v3.copy(p).sub(t.a).dot(t.ab) / t.L2)); const d = v3.copy(p).sub(t.a).addScaledVector(t.ab, -k).length(); return Math.max(0, t.r - d); }

const gw = (prop, p, side) => v3.set(p[0], p[1], side === 'L' ? -p[2] : p[2]).applyMatrix4(prop.matrixWorld);
// Alles dat een sample meet: greep, hand, boog, doorsteek, reikwijdte. Geeft een plat object (cm en graden).
export function measureSample(m, name, item, side, t, hull) {
  const ud = m.userData, spec = G.SPECS[item], prop = ud.qProps && ud.qProps['up-' + name];
  const r = { t, vis: !!(prop && prop.visible) };
  if (!prop) return r;
  prop.updateWorldMatrix(true, false);
  const pal = H.palmWorld(API, m, ud, side, new THREE.Vector3());
  const Gw = gw(prop, spec.G, side).clone();
  r.grip = cm(pal.distanceTo(Gw)); r.palmW = pal.toArray();
  // de lange as van het voorwerp in de wereld en wat de hand erover denkt
  const q = new THREE.Quaternion(); prop.getWorldQuaternion(q);
  const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(q), mq = new THREE.Quaternion(); m.getWorldQuaternion(mq);
  const ang = (side === 'L' ? -1 : 1);
  r.tiltA = Math.atan2(-new THREE.Vector3(0, 1, 0).applyQuaternion(mq.clone().invert().multiply(q)).x, new THREE.Vector3(0, 1, 0).applyQuaternion(mq.clone().invert().multiply(q)).y);   // kanteling om z in de assen van de mens
  M.modularHandAxes(m, side, ox, oy, oz);
  r.axis = deg(Math.min(Math.acos(Math.min(1, Math.abs(ox.dot(axis)))), 3.2));   // de knokkellijn van de hand langs de lange as van het voorwerp
  const palmDir = (side === 'L' ? oz.clone() : oz.clone().negate());
  const wantPalm = new THREE.Vector3(0, 0, -ang).applyQuaternion(q);
  r.palm = deg(Math.acos(Math.max(-1, Math.min(1, palmDir.dot(wantPalm)))));
  // het lippunt of oorpunt tegen de mond of het oor
  if (spec.lip) {
    const lipW = gw(prop, H.lipFor(spec, item, prop.userData.hpStage ?? 3, [0, 0, 0]), side).clone();
    const mouth = new THREE.Vector3();
    if (spec.act === 'phone') { const e = [0, 0, 0]; H.earLocal(m, ud, side, e); mouth.set(e[0], e[1], e[2]); m.localToWorld(mouth); } else if (ud.mouth) ud.mouth.getWorldPosition(mouth);
    r.lip = cm(lipW.distanceTo(mouth));
    r.lipW = lipW;
  }
  // doorsteken: alle hoekpunten van het voorwerp tegen hoofd en romp (de lipzone van 1,5 cm om het contactpunt telt niet mee)
  if (hull) {
    const P = prop.geometry.attributes.position, lipL = r.lipW ? m.worldToLocal(r.lipW.clone()) : null;
    const base = lipL ? headDepth(hull.head, lipL) : 0;   // het contactpunt zelf ligt op het gezicht: de ellipsoïde is ruimer dan het gezicht, dus tel de diepte erboven
    let hd = 0, td = 0;
    for (let i = 0; i < P.count; i++) {
      v1.fromBufferAttribute(P, i).applyMatrix4(prop.matrixWorld); m.worldToLocal(v1);
      hd = Math.max(hd, headDepth(hull.head, v1) - base); td = Math.max(td, torsoDepth(hull.torso, v1));
    }
    r.headPen = cm(hd); r.torsoPen = cm(td);
  }
  return r;
}

// De samples van een voorwerp: begin, midden en eind van een slok of hap, en de hele cyclus tot en met 'op'
export function sampleTimes(item) {
  const s = G.SPECS[item];
  if (s.act === 'phone') return [0.2, 0.9, 2.2, 6.0];
  if (s.act === 'bag') return [0.5, 2.5, 2.6];
  const cT = s.act === 'eat' ? s.biteT : s.sipT, R = G.roundDur(s), last = (s.n - 1) * R;
  return [0.15, G.UP * 0.5, G.UP, G.UP + 0.2 * cT, G.UP + 0.5 * cT, G.UP + 0.9 * cT, G.UP + cT + 0.5 * G.DOWN, R - 0.3, last + G.UP + 0.5 * cT, s.n * R + 0.3, s.n * R + G.KLAAR - 0.2];
}
// Vul een item voor een actie: maakt de figuur, zet het voorwerp vast (variant) en geeft de metingen
export function measureItem(item, bodies = BODIES, hands = ['R', 'L']) {
  const spec = G.SPECS[item], name = spec.act, rows = [];
  for (const b of bodies) for (const hand of hands) {
    const m = makeFigure(b, hand === 'L');
    m.userData.qUpVariant = G.variantOf(name, item);
    if (!m.userData.qUpVariant && (name === 'drink' || name === 'eat')) m.userData.qUpVariant = 0;
    // 'telefoon' en 'tas' hebben geen variant; de rest wordt vastgezet
    let first = true;
    for (const t of sampleTimes(item)) {
      poseAt(m, name, t);
      if (H.itemOf(m.userData, name) !== item) throw new Error(`voorwerp ${item} niet gekozen (${H.itemOf(m.userData, name)})`);
      const hull = bodyHull(m);
      const r = measureSample(m, name, item, hand, t, hull);
      if (name === 'drink' || name === 'eat') {
        const c = G.consumptie(spec, t);
        r.ph = c.ph; r.fill = c.fill; r.stage = c.stage; r.shown = c.shown; r.jaw = ud_jaw(m);
      }
      if (name === 'phone') r.ph = t >= 0.9 ? 1 : 0;
      r.body = b.id; r.hand = hand; rows.push(r);
      first = false;
    }
    // loslaten: het voorwerp weg, de mond dicht
    release(m); for (let k = 0; k < 40; k++) M.animateModular(m, 0, 1 / 30);
    const prop = m.userData.qProps && m.userData.qProps['up-' + name];
    rows.push({ body: b.id, hand, after: true, propVisible: !!(prop && prop.visible), jaw: ud_jaw(m), gripOn: !!m.userData.qGrip });
  }
  return rows;
}
const ud_jaw = (m) => (m.userData.mouth ? Math.round(m.userData.mouth.scale.y * 100) / 100 : 0);

// Een handedness-steekproef: dezelfde seed geeft dezelfde hand; ongeveer een op de tien links
export function handedness(n = 400) {
  let left = 0, stable = true;
  for (let s = 1; s <= n; s++) {
    const a = M.buildModularPerson(s * 13, { female: s % 2 === 0 }), b = M.buildModularPerson(s * 13, { female: s % 2 === 0 });
    if (a.userData.qLeft !== b.userData.qLeft) stable = false;
    if (a.userData.qLeft) left++;
  }
  return { n, left, share: left / n, stable };
}

// Reikwijdte en greeppunt van de andere lagen (dragen en de tas): hoe dicht komt de handpalm bij het doel van de houding
export function measureCarry(mode, bodies = BODIES) {
  const out = [];
  const at = { front: [0.42, 1.02, 0.2], up: [0.08, 1.98, 0.24], low: [0.3, 0.86, 0.18] }[mode];
  for (const b of bodies) {
    const m = makeFigure(b, false);
    M.modularCarry(m, mode);
    poseAt(m, 'carry', 1);
    let worst = 0;
    for (const side of ['L', 'R']) {
      const tgt = m.localToWorld(new THREE.Vector3(at[0], at[1], side === 'R' ? at[2] : -at[2]));
      const pal = M.modularHandPoint(m, side, new THREE.Vector3());
      worst = Math.max(worst, pal.distanceTo(tgt));
    }
    out.push({ body: b.id, reach: cm(worst) });
  }
  return out;
}

// De weg omhoog (11 punten, hand van laag naar de mond) voor één figuur: afstand van het lippunt tot de mond, de palm
export function arcOf(item, b = BODIES[0], hand = 'R') {
  const spec = G.SPECS[item], name = spec.act, m = makeFigure(b, hand === 'L'), pts = [];
  m.userData.qUpVariant = G.variantOf(name, item);
  for (let k = 0; k <= 10; k++) {
    poseAt(m, name, G.UP * k / 10);
    const r = measureSample(m, name, item, hand, G.UP * k / 10, bodyHull(m));
    pts.push({ k, d: r.lip, palm: r.palmW, headPen: r.headPen });
  }
  return pts;
}

// ---- de samenvatting per voorwerp (voor de test, de doc en de galerij) -------------------------------------------------------------------
const mx = (rows, k, f = () => true) => { const v = rows.filter((r) => r[k] !== undefined && f(r)).map((r) => r[k]); return v.length ? Math.max(...v) : null; };
const bboxH = (g) => { g.computeBoundingBox(); return g.boundingBox.max.y - g.boundingBox.min.y; };
export function auditItem(item) {
  if (G.SPECS[item].act === 'stok' || G.SPECS[item].act === 'rollator') return auditAid(item);
  const spec = G.SPECS[item], act = spec.act, rows = measureItem(item), samples = rows.filter((r) => !r.after), after = rows.filter((r) => r.after);
  const contact = (r) => r.ph === 1;
  const out = { anim: act, item, label: spec.label, samples: samples.length, flags: [] };
  const uni = samples.filter((r) => !BODIES.find((b) => b.id === r.body).nonUniform), wide = samples.filter((r) => BODIES.find((b) => b.id === r.body).nonUniform);
  const sum = (rs) => ({ grip: mx(rs, 'grip'), axis: act === 'bag' ? null : mx(rs, 'axis'), palm: act === 'bag' ? null : mx(rs, 'palm'), lip: spec.lip ? mx(rs, 'lip', contact) : null, headPen: spec.lip ? mx(rs, 'headPen') : null, torsoPen: spec.lip ? mx(rs, 'torsoPen') : null });
  Object.assign(out, sum(uni));   // de grenzen gelden voor de gewone bouwen; de brede bouw (x en z 1,08 maal) staat apart
  out.wide = sum(wide);
  // per lichaam het slechtste contact (om uitschieters te benoemen)
  out.worst = {};
  for (const b of BODIES) { const rs = samples.filter((r) => r.body === b.id); out.worst[b.id] = { lip: spec.lip ? mx(rs, 'lip', contact) : null, axis: act === 'bag' ? null : mx(rs, 'axis'), grip: mx(rs, 'grip') }; }
  // status en timing
  out.after = after.every((r) => !r.propVisible && r.jaw === 0 && !r.gripOn);
  if (act === 'drink' || act === 'eat') {
    const cT = act === 'eat' ? spec.biteT : spec.sipT, R = G.roundDur(spec);
    out.contactS = cT; out.chewS = act === 'eat' ? G.DOWN + G.REST.eat : null; out.roundS = Math.round(R * 100) / 100; out.n = spec.n;
    const ref = samples.filter((r) => r.body === BODIES[0].id && r.hand === 'R');
    const fillMono = G.consumptie(spec, 0).fill === 1 && G.consumptie(spec, spec.n * R + 0.3).fill === 0;
    let mono = true, prev = 2; for (let t = 0; t < G.periodOf(spec); t += 0.1) { const f = G.consumptie(spec, t).fill; if (f > prev + 1e-9 && t > 0.01 && f < 0.999) mono = false; prev = f; }
    out.statusOk = fillMono && mono && !G.consumptie(spec, G.periodOf(spec) - 0.2).shown && G.consumptie(spec, G.periodOf(spec) + 0.1).fill > 0.99;
    out.visibleOk = ref.every((r) => r.vis === r.shown);
    const g3 = H.itemGeometry(item, 3), g0 = H.itemGeometry(item, 0);
    out.visibleChange = g3 !== g0 ? (act === 'eat' ? Math.round((1 - bboxH(g0) / bboxH(g3)) * 100) : 100) : 0;   // % korter bij op (eten) of 100 = ander beeld (drank)
    const jawRows = ref.filter((r) => r.ph === 1 && r.jaw > 0.3);
    out.jawOk = act === 'drink' ? true : jawRows.length > 0;
  } else if (act === 'phone') {
    const a = samples.filter((r) => r.body === BODIES[0].id && r.hand === 'R' && r.t >= 2);
    const d = a.length > 1 ? Math.hypot(a[0].palmW[0] - a[1].palmW[0], a[0].palmW[1] - a[1].palmW[1], a[0].palmW[2] - a[1].palmW[2]) : 0;
    out.restDrift = cm(d);   // de hand staat bij bellen stil
  }
  // de boog omhoog (alleen eten en drinken): de afstand tot de mond neemt af en de hand komt niet door het gezicht
  if (act === 'drink' || act === 'eat') {
    const arc = arcOf(item), d = arc.map((p) => p.d);
    out.arcMonotone = d.every((x, i) => i === 0 || x <= d[i - 1] + 0.7);   // 7 mm marge
    out.arcEnd = d[d.length - 1];
    const a0 = arc[0].palm, a1 = arc[arc.length - 1].palm; let bow = 0;
    for (const p of arc) { const k = p.k / 10; const lx = a0[0] + (a1[0] - a0[0]) * k, ly = a0[1] + (a1[1] - a0[1]) * k, lz = a0[2] + (a1[2] - a0[2]) * k; bow = Math.max(bow, Math.hypot(p.palm[0] - lx, p.palm[1] - ly, p.palm[2] - lz)); }
    out.arcBow = cm(bow);
  }
  // afwijkingen tegen de grenzen
  const L = LIMITS, f = out.flags;
  if (out.grip > L.grip) f.push(`greep ${out.grip} cm`);
  if (out.axis != null && out.axis > L.axis) f.push(`hand-as ${out.axis} graden`);
  if (out.lip != null && out.lip > L.lip) f.push(`lip-mond ${out.lip} cm`);
  if (out.headPen != null && out.headPen > L.headPen) f.push(`hoofd ${out.headPen} cm`);
  if (out.torsoPen != null && out.torsoPen > L.torsoPen) f.push(`romp ${out.torsoPen} cm`);
  if (!out.after) f.push('blijft na afloop aan de hand');
  if (out.statusOk === false) f.push('inhoud klopt niet');
  if (out.visibleOk === false) f.push('verschijnt of verdwijnt op het verkeerde moment');
  if (out.arcMonotone === false) f.push('boog niet vloeiend');
  if (out.jawOk === false) f.push('mond opent niet');
  return out;
}
export const ALL_ITEMS = [...G.ITEMS.drink, ...G.ITEMS.eat, 'telefoon', 'tas', 'stok', 'rollator'];

// Loophulpen: de stok (hand op de greep, de punt op de grond, stilstaand en lopend) en de rollator (beide handen aan de handgrepen, romp voorover, wielen op de grond)
export function auditAid(item) {
  const spec = G.SPECS[item], act = spec.act, out = { anim: act, item, label: spec.label, flags: [], wide: { lip: null, axis: null }, samples: 0, after: true };
  let grip = 0, tip = 0, lean = 99, leanMax = 0;
  const bodies = BODIES.filter((b) => !b.nonUniform), pal = { handAxes: M.modularHandAxes, palm: M.HAND_PALM };
  for (const b of bodies) for (const sp of [0, 1.0]) for (const t of [0.6, 1.3, 2.4]) {
    const m = makeFigure(b, false); poseAt(m, act, t, sp); const ud = m.userData, prop = ud.qProps['up-' + act]; prop.updateWorldMatrix(true, false); out.samples++;
    if (act === 'stok') {
      grip = Math.max(grip, cm(H.palmWorld(pal, m, ud, 'R', new THREE.Vector3()).distanceTo(new THREE.Vector3(...spec.G).applyMatrix4(prop.matrixWorld))));
      tip = Math.max(tip, Math.abs(cm(new THREE.Vector3(0, -0.535, 0).applyMatrix4(prop.matrixWorld).y)));
    } else {
      spec.handles.forEach((hd, i) => { grip = Math.max(grip, cm(H.palmWorld(pal, m, ud, i ? 'L' : 'R', new THREE.Vector3()).distanceTo(new THREE.Vector3(...hd).applyMatrix4(prop.matrixWorld)))); });
      const ln = M.modularLean(m).trunk; lean = Math.min(lean, ln); leanMax = Math.max(leanMax, ln);
      const g = H.itemGeometry(item, 3); g.computeBoundingBox(); tip = Math.max(tip, Math.abs(cm(g.boundingBox.min.y * m.scale.y)));   // de wielen staan op de grond
    }
  }
  out.grip = grip; out.tipY = tip; if (act === 'rollator') { out.lean = Math.round(lean); out.leanMax = Math.round(leanMax); const fo = H.itemGeometry(item, 9); fo.computeBoundingBox(); out.foldedWidth = cm(fo.boundingBox.max.z - fo.boundingBox.min.z); const op = H.itemGeometry(item, 3); op.computeBoundingBox(); out.openWidth = cm(op.boundingBox.max.z - op.boundingBox.min.z); out.tris = op.attributes.position.count / 3; }
  const f = out.flags;
  if (act === 'stok' && grip > LIMITS.stokGrip) f.push(`greep ${grip} cm`);
  if (act === 'rollator' && grip > LIMITS.rollGrip) f.push(`handgreep ${grip} cm`);
  if (tip > LIMITS.tip) f.push(act === 'stok' ? `punt ${tip} cm naast de grond` : `wielen ${tip} cm naast de grond`);
  if (act === 'rollator' && (lean < LIMITS.leanMin || leanMax > LIMITS.leanMax)) f.push(`romphoek ${lean} tot ${leanMax} graden`);
  return out;
}
