// Voorwerpen in handen en bovenlijflagen op de modulaire mensen (#1403, ADR 0051): gedrag, geen bronregex.
//  - de handhouder links en rechts heeft dezelfde assen en zit in de hand, bij staan, lopen en rennen, op beide rigs en alle maten
//  - wapens: loop waterpas bij het richten, tweehandige wapens met de steunhand op de voorste greep, wapens in de hand bij richten en schieten
//  - dragen: de handen aan het voorwerp (zijn doos), ook voor smalle voorwerpen
//  - lagen: lopen + telefoneren, rennen + richten, staan + zwaaien, lopen + dragen, drinken en eten: geen sprongen, voorwerp in de hand, prioriteit
//  - Samen spelen: de laag over het netwerk, achterwaarts compatibel
//   node scripts/handheld_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const P = await import('../game/js/models3d_people.js');
const S = await import('../game/js/streetlife3d.js');
const A = await import('../game/js/animstate.js');
const { itemOf } = await import('../game/js/handprops.js');
const { SPECS, consumptie } = await import('../game/js/propgrips.js');
const cs = {};
const C = await import('../game/js/net/codec.js');

let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));

const V = () => new THREE.Vector3();
const bone = (m, nme) => m.userData.qBones[m.userData.qIdxBy[nme]];
const bw = (m, nme) => bone(m, nme).getWorldPosition(V());
const frame = (m, steps, speed = 0, each = null) => { for (let f = 0; f < steps; f++) { P.animatePersonWalk(m, speed, 1 / 60); if (each) each(f); } m.updateMatrixWorld(true); };
// de hoekpunten van de hand (dominant gewicht op de pols) in de wereld
function handVerts(m, side) {
  const ud = m.userData, b = ud.body, g = b.geometry, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, wi = ud.qIdxBy['Wrist' + side], out = [];
  for (let i = 0; i < g.attributes.position.count; i++) {
    let best = 0, w = 0;
    for (let k = 0; k < 4; k++) if (SW.getComponent(i, k) > w) { w = SW.getComponent(i, k); best = SI.getComponent(i, k); }
    if (best !== wi) continue;
    const v = V().fromBufferAttribute(g.attributes.position, i); b.applyBoneTransform(i, v); v.applyMatrix4(b.matrixWorld); out.push(v);
  }
  return out;
}
const near = (pts, p) => { let d = 1e9; for (const q of pts) d = Math.min(d, q.distanceTo(p)); return d; };
const meshDir = (m, x, y, z) => V().set(x, y, z).transformDirection(m.matrixWorld);
const palm = (m, side) => M.modularHandPoint(m, side, V());
// het midden van de vuist: een handlengte van de pols langs de vingers (de hand staat niet altijd in het verlengde van de onderarm, bijvoorbeeld om een loop)
const fist = (m, side) => { const x = V(), y = V(), z = V(); M.modularHandAxes(m, side, x, y, z); return bw(m, 'Wrist' + side).addScaledVector(y, -M.HAND_PALM * m.scale.y); };
const segDist = (p, a, b) => { const ab = b.clone().sub(a), t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq())); return p.distanceTo(a.clone().addScaledVector(ab, t)); };

// ---- 1. handhouders links en rechts -----------------------------------------------------------------------------------------------
for (const [rig, female] of [['man', false], ['vrouw', true]]) for (const seed of [1001, 1037, 2222, 3141]) {
  const m = M.buildModularPerson(seed, { female }), tag = `${rig} ${seed}`;
  for (const [label, speed, steps] of [['staan', 0, 20], ['lopen', 1.4, 60], ['rennen', 5, 60]]) {
    frame(m, steps, speed);
    const R = M.modularHandSocket(m, 'R'), L = M.modularHandSocket(m, 'L');
    m.updateMatrixWorld(true);
    ok(R !== L && R.name === 'handR' && L.name === 'handL', `${tag}: twee houders`);
    for (const [side, sock] of [['R', R], ['L', L]]) {
      const fingers = meshDir(m, 0, 0, 0).set(0, -1, 0).transformDirection(sock.matrixWorld);
      const fa = bw(m, 'Wrist' + side).sub(bw(m, 'LowerArm' + side)).normalize();
      ok(fingers.dot(fa) > 0.98, `${tag} ${label} ${side}: -y van de houder wijst naar de vingers (${fingers.dot(fa).toFixed(2)})`);
      // dezelfde assen in de mens bij beide handen als de arm langs het lijf hangt (staan): x voor, z naar rechts
      if (label === 'staan') {
        const fx = V().set(1, 0, 0).transformDirection(sock.matrixWorld), fz = V().set(0, 0, 1).transformDirection(sock.matrixWorld);
        ok(fx.dot(meshDir(m, 1, 0, 0)) > 0.8 && fz.dot(meshDir(m, 0, 0, 1)) > 0.8, `${tag} ${side}: x voor en z naar rechts in de mens (${fx.dot(meshDir(m, 1, 0, 0)).toFixed(2)}, ${fz.dot(meshDir(m, 0, 0, 1)).toFixed(2)})`);
      }
      const grip = V().fromArray(M.MODULAR_GRIP_AT); sock.localToWorld(grip);
      const d = near(handVerts(m, side), grip);
      ok(d < 0.05, `${tag} ${label} ${side}: de greep zit in de hand (${(d * 100).toFixed(1)} cm van de hand)`);
    }
  }
}

// ---- 2. wapens ----------------------------------------------------------------------------------------------------------------------
const RANGED = ['pistol', 'uzi', 'shotgun', 'jachtgeweer', 'waterpistool', 'carbidbus', 'vuurwerk'];
const TWO = ['uzi', 'shotgun', 'jachtgeweer'];
for (const [rig, female, seed] of [['man', false, 1001], ['vrouw', true, 4242]]) {
  for (const key of RANGED) {
    const m = M.buildModularPerson(seed, { female });
    frame(m, 10);
    P.setHeldWeapon(m, key);
    const ud = m.userData;
    for (const mode of ['richten', 'schieten']) {
      frame(m, 30, 0, () => P.applyAttackPose(m, mode === 'schieten' ? { type: 'muzzle', start: 1.0, weapon: key } : null, mode === 'schieten' ? 1.2 : 5, true));
      const g = ud.guns[key], gp = g.getWorldPosition(V()), tp = ud.muzzle.getWorldPosition(V());
      const gripP = g.userData.gripLocal ? g.localToWorld(V().fromArray(g.userData.gripLocal)) : gp;   // een wapen met eigen greep (de oren van de carbidbus): de hand zit daar
      const dir = tp.clone().sub(gp).transformDirection(m.matrixWorld);
      const local = tp.clone().sub(gp); local.applyMatrix4(new THREE.Matrix4().copy(m.matrixWorld).setPosition(0, 0, 0).invert()); local.normalize();
      ok(Math.abs(local.y) < 0.08 && local.x > 0.95, `${rig} ${key} ${mode}: de loop wijst waterpas vooruit (hoek ${local.y.toFixed(2)}, vooruit ${local.x.toFixed(2)})`);
      const d = near(handVerts(m, 'R'), gripP);
      ok(d < 0.06, `${rig} ${key} ${mode}: het wapen zit in de rechterhand (${(d * 100).toFixed(1)} cm)`);
      ok(dir.length() > 0.9, 'richting eindig');
      if (TWO.includes(key)) {
        const dl = segDist(fist(m, 'L'), gp, tp);
        ok(dl < 0.07, `${rig} ${key} ${mode}: de linkerhand ligt aan de loop (${(dl * 100).toFixed(1)} cm van de as)`);
        // #1403: de steunhand ligt van onderen om de loop: de knokkellijn langs de loop, de handpalm omhoog (was een rechtopstaande vuist boven de loop)
        const bx = V(), by = V(), bz = V(); M.modularHandAxes(m, 'L', bx, by, bz);
        const barrel = tp.clone().sub(gp).normalize();
        ok(Math.abs(bx.dot(barrel)) > 0.9, `${rig} ${key} ${mode}: de vuist ligt langs de loop (${bx.dot(barrel).toFixed(2)})`);
        ok(bz.y > 0.7, `${rig} ${key} ${mode}: de handpalm kijkt omhoog naar de loop (${bz.y.toFixed(2)})`);
        ok(dl < 0.04, `${rig} ${key} ${mode}: het midden van de vuist ligt aan de loop (${(dl * 100).toFixed(1)} cm)`);
        const arm = (a, b) => bw(m, a).distanceTo(bw(m, b));
        ok(Math.abs(arm('UpperArmL', 'LowerArmL') - arm('LowerArmL', 'WristL')) < 0.12, `${rig} ${key} ${mode}: de arm is niet uitgerekt of dichtgeklapt`);
        ok(fist(m, 'L').sub(palm(m, 'R')).dot(tp.clone().sub(gp).normalize()) > -0.04, `${rig} ${key} ${mode}: de linkerhand ligt voor de rechterhand op het wapen`);
      }
    }
  }
}
// een tweehandig slagwapen (polsstok): bij het begin van de stoot ligt de steunhand op de stok; op de heup (te ver van de schouder) blijft hij vrij
{
  const m = M.buildModularPerson(1001, {}); frame(m, 10); P.setHeldWeapon(m, 'polsstok');
  const ud = m.userData;
  frame(m, 30, 0, () => P.applyAttackPose(m, null, 5, null));
  const idleL = bw(m, 'WristL').clone();
  frame(m, 30, 0, () => P.applyAttackPose(m, null, 5, null));
  ok(bw(m, 'WristL').distanceTo(idleL) < 0.02, 'polsstok op de heup: de linkerhand blijft rustig (geen gerek naar de stok)');
  for (const u of [0.05, 0.15]) {
    P.applyAttackPose(m, { type: 'melee', swing: 'thrust', start: 5 }, 5 + u * 0.9, null);
    const gp = ud.guns.polsstok.getWorldPosition(V()), tp = ud.muzzle.getWorldPosition(V());
    const dl = segDist(fist(m, 'L'), gp, tp);
    ok(dl < 0.08 || near([fist(m, 'L')], idleL) < 0.02, `polsstok (stoot ${u}): de linkerhand op de stok of vrij (${(dl * 100).toFixed(1)} cm van de as)`);
  }
}

// ---- 3. dragen: de handen aan het voorwerp -------------------------------------------------------------------------------------------
for (const [female, seed] of [[false, 1001], [true, 1037], [false, 2222], [true, 3141]]) for (const kind of ['sofa', 'matras', 'plant', 'eend']) {
  const m = M.buildModularPerson(seed, { female });
  S.attachCarry(m, kind);
  const cm = m.userData.carryMesh;
  cm.geometry.computeBoundingBox();
  const bb = cm.geometry.boundingBox.clone(); bb.min.add(cm.position); bb.max.add(cm.position);   // in de assen van de mens
  frame(m, 60, 1.4, () => S.carryPose(m, kind));
  const inv = new THREE.Matrix4().copy(m.matrixWorld).invert();
  for (const side of ['L', 'R']) {
    const p = palm(m, side).applyMatrix4(inv);
    const d = bb.clampPoint(p, V()).distanceTo(p);
    ok(d < 0.06, `${kind} (${female ? 'vrouw' : 'man'} ${seed}) ${side}: de palm ligt aan het voorwerp (${(d * 100).toFixed(1)} cm)`);
  }
  ok(M.modularUpperName(m) === 'carry', `${kind}: laag carry actief`);
}

// ---- 4. lagen: geen sprongen, voorwerp in de hand, prioriteit ----------------------------------------------------------------------
// grootste verplaatsing van de pols per beeld (m)
function maxStep(m, side, steps, speed, each) {
  let prev = bw(m, 'Wrist' + side), worst = 0;
  frame(m, steps, speed, (f) => { if (each) each(f); const c = bw(m, 'Wrist' + side); worst = Math.max(worst, c.distanceTo(prev)); prev = c; });
  return worst;
}
const wristMeshLocal = (m, side) => bw(m, 'Wrist' + side).applyMatrix4(new THREE.Matrix4().copy(m.matrixWorld).invert());
{
  // lopen + telefoneren: de telefoon bij het oor, mengt in en uit
  const m = M.buildModularPerson(1001, { female: false }), ud = m.userData;
  frame(m, 60, 1.4);
  const base = wristMeshLocal(m, 'R');
  const stepIn = maxStep(m, 'R', 90, 1.4, () => M.modularUpper(m, 'phone'));
  const at = wristMeshLocal(m, 'R');
  ok(M.modularUpperName(m) === 'phone', 'lopen + telefoneren: laag phone actief');
  ok(at.y > base.y + 0.3 && at.y > 1.3, `lopen + telefoneren: de hand komt bij het oor (y ${base.y.toFixed(2)} -> ${at.y.toFixed(2)})`);
  const ph = ud.qProps && ud.qProps['up-phone'];
  ok(ph && ph.visible && ph.getWorldPosition(V()).distanceTo(palm(m, 'R')) < 0.1, 'lopen + telefoneren: de telefoon zit in de hand');
  ok(stepIn < 0.06, `lopen + telefoneren: geen sprong in de pols (max ${(stepIn * 100).toFixed(1)} cm per beeld)`);
  const stepOut = maxStep(m, 'R', 90, 0.0, null);   // geen aanvraag meer: de lease loopt af, de laag mengt uit; ook stilstaan
  ok(M.modularUpperName(m) === 'none' && !ph.visible, 'telefoneren stopt zonder aanvraag: laag weg, voorwerp weg');
  ok(stepOut < 0.06, `telefoneren uit: geen sprong (max ${(stepOut * 100).toFixed(1)} cm per beeld)`);
  // doorlopen van lopen naar rennen terwijl de telefoon aan staat: de laag blijft staan op lopen en rennen niet (telefoon past niet op sprint)
  frame(m, 5, 1.4, () => M.modularUpper(m, 'phone'));
  frame(m, 120, 7.5, () => M.modularUpper(m, 'phone'));
  ok(M.modularUpperName(m) === 'none', 'rennen: telefoneren valt weg (de laag past niet op sprint)');
}
{
  // richten rechtop (#1403, scorekaart personages punt 6): de richtclip boog de romp 10 graden voorover en het hoofd 25 graden omlaag
  for (const female of [false, true]) for (const key of ['pistol', 'shotgun', 'jachtgeweer']) {
    const m = M.buildModularPerson(1037, { female });
    frame(m, 30, 0); P.setHeldWeapon(m, key);
    frame(m, 60, 0, () => P.applyAttackPose(m, null, 5, true));
    const L = M.modularLean(m);
    ok(L && L.trunk <= M.AIM_TRUNK + 3 && L.trunk > -6, `${female ? 'vrouw' : 'man'} ${key} richten: romp rechtop (${L && L.trunk.toFixed(1)} graden voorover)`);
    ok(L && L.head <= M.AIM_HEAD + 4, `${female ? 'vrouw' : 'man'} ${key} richten: hoofd niet omlaag (${L && L.head.toFixed(1)} graden)`);
  }
}
{
  // rennen + richten (pistool): mengt in zonder sprong, met de loop waterpas
  const m = M.buildModularPerson(1037, { female: true });
  frame(m, 60, 5); P.setHeldWeapon(m, 'pistol');
  let prev = null, worst = 0;
  frame(m, 60, 5, () => { P.applyAttackPose(m, null, 5, true); const c = bw(m, 'WristR'); if (prev) worst = Math.max(worst, c.distanceTo(prev)); prev = c.clone(); });
  const w = wristMeshLocal(m, 'R');
  ok(M.modularUpperName(m) === 'aim' && w.y > 1.2 && w.x > 0.25, `rennen + richten: de pols voor en omhoog (${w.x.toFixed(2)}, ${w.y.toFixed(2)})`);
  ok(worst < 0.15, `rennen + richten: geen sprong (max ${(worst * 100).toFixed(1)} cm per beeld, ook bij de loopcyclus)`);
  const lw = {}; A.layerWeights(m.userData.qSM, lw);
  ok(lw.upper === 1, 'richten: laag op volle sterkte');
}
{
  // staan + zwaaien
  const m = M.buildModularPerson(2222, { female: false });
  frame(m, 30, 0);
  const base = wristMeshLocal(m, 'R');
  const st = Math.max(maxStep(m, 'R', 80, 0, () => P.waveOverlay(m, 5, 1)), 0);
  const hi = Math.max(wristMeshLocal(m, 'R').y, wristMeshLocal(m, 'L').y);   // de zwaaiclip van het pack gebruikt de ene of de andere hand
  ok(M.modularUpperName(m) === 'wave' && hi > 1.2 && hi > base.y + 0.3, `staan + zwaaien: een hand omhoog (y ${base.y.toFixed(2)} -> ${hi.toFixed(2)})`);
  ok(st < 0.12, `staan + zwaaien: geen sprong (max ${(st * 100).toFixed(1)} cm per beeld)`);
}
{
  // lopen + dragen, en prioriteit: richten wint van dragen, dragen mag niet terug zolang er gericht wordt
  const m = M.buildModularPerson(1001, {});
  frame(m, 30, 1.4, () => P.carryOverlay(m));
  ok(M.modularUpperName(m) === 'carry', 'lopen + dragen: carry');
  P.setHeldWeapon(m, 'pistol');
  frame(m, 10, 1.4, () => { P.carryOverlay(m); P.applyAttackPose(m, null, 5, true); });
  ok(M.modularUpperName(m) === 'aim', 'richten wint van dragen (prio)');
  frame(m, 30, 1.4, () => P.carryOverlay(m));
  ok(M.modularUpperName(m) === 'carry', 'na het richten komt het dragen terug');
}
for (const act of ['drink', 'eat', 'bag']) {
  // lopen + drinken, eten, een tas: voorwerp in de hand, geen sprong
  const m = M.buildModularPerson(3141, { female: true }), ud = m.userData;
  frame(m, 45, 1.4);
  let worst = 0, atMouth = 0;
  let prev = bw(m, 'WristR');
  frame(m, 300, 1.4, () => { M.modularUpper(m, act); const c = bw(m, 'WristR'); worst = Math.max(worst, c.distanceTo(prev)); prev = c; atMouth = Math.max(atMouth, wristMeshLocal(m, 'R').y); });
  const pr = ud.qProps && ud.qProps['up-' + act];
  ok(M.modularUpperName(m) === act && pr && pr.visible, `lopen + ${act}: laag actief, voorwerp zichtbaar`);
  ok(pr.getWorldPosition(V()).distanceTo(palm(m, 'R')) < 0.16, `lopen + ${act}: het voorwerp zit bij de hand (${(pr.getWorldPosition(V()).distanceTo(palm(m, 'R')) * 100).toFixed(0)} cm)`);
  if (act !== 'bag') ok(atMouth > 1.25, `${act}: de hand komt naar de mond (hoogste pols ${atMouth.toFixed(2)})`);
  ok(worst < 0.08, `lopen + ${act}: geen sprong (max ${(worst * 100).toFixed(1)} cm per beeld)`);
}
{
  // #1532: het glas in de hand blijft rechtop (opening omhoog) bij staan en lopen; het kantelt alleen tijdens het nippen bij de mond, nooit voorbij 60 graden
  for (const speed of [0, 1.4]) {
    const m = M.buildModularPerson(3141, { female: true });
    let outside = 0, sip = 0;
    frame(m, 300, speed, (f) => {
      M.modularUpper(m, 'drink'); m.updateMatrixWorld(true);
      const pr = m.userData.qProps && m.userData.qProps['up-drink']; if (!pr || !pr.visible) return;
      const a = Math.acos(Math.max(-1, Math.min(1, V().set(0, 1, 0).transformDirection(pr.matrixWorld).y))) * 57.3, c = (f / 60) % 4;
      if (consumptie(SPECS[itemOf(m.userData, 'drink')], m.userData.qUpT || 0, cs).up < 0.01) outside = Math.max(outside, a); else sip = Math.max(sip, a);   // handprops.js: de hand in rust hangt laag en rechtop, alleen omhoog (en bij de mond) kantelt het glas
    });
    ok(outside < 6, `glas bij ${speed ? 'lopen' : 'staan'}: rechtop buiten het nippen (${outside.toFixed(1)} graden)`);
    ok(sip < 60, `glas bij ${speed ? 'lopen' : 'staan'}: tijdens het nippen hooguit 60 graden gekanteld (${sip.toFixed(0)})`);
  }
}
{
  // linkshandig (1 op 10): telefoon in de linkerhand
  let seed = 0; for (let s = 1; s < 400; s++) { const q = M.buildModularPerson(s, {}); if (q.userData.qLeft) { seed = s; break; } }
  ok(seed > 0, 'er bestaan linkshandigen onder de zaden');
  const lefts = []; for (let s = 1; s < 400; s++) lefts.push(M.buildModularPerson(s, {}).userData.qLeft);
  const share = lefts.filter(Boolean).length / lefts.length;
  ok(share > 0.04 && share < 0.2, `ongeveer 1 op 10 is linkshandig (${(share * 100).toFixed(0)}%)`);
  const m = M.buildModularPerson(seed, {}), ud = m.userData;
  frame(m, 120, 1.4, () => M.modularUpper(m, 'phone'));
  const ph = ud.qProps['up-phone'];
  ok(ph.visible && ph.getWorldPosition(V()).distanceTo(palm(m, 'L')) < 0.1 && ph.getWorldPosition(V()).distanceTo(palm(m, 'R')) > 0.2, 'linkshandig: de telefoon zit in de linkerhand');
  const w = wristMeshLocal(m, 'L');
  ok(w.z < 0 && w.y > 1.3, 'linkshandig: de linkerhand bij het linkeroor');
}
{
  // ver weg (LOD 2+, na de vier niveaus; niveau 1 houdt de bovenlijflagen): geen IK, geen voorwerp, wel de toestand
  const m = M.buildModularPerson(1001, {}); M.setModularLod(m, 2);
  frame(m, 30, 1.4, () => M.modularUpper(m, 'phone'));
  const ph = m.userData.qProps && m.userData.qProps['up-phone'];
  ok(!ph || !ph.visible, 'ver weg: geen telefoon en geen IK (alleen dichtbij)');
}

// ---- 5. Samen spelen: de laag over het netwerk, achterwaarts compatibel -------------------------------------------------------------
{
  const base = { slot: 1, x: 10, y: 20, z: 0, angle: 1, alive: true, inVeh: false, driver: false, run: false, crouch: false, down: false, health: 90, vehicle: null, seat: 0, weapon: 0, attack: 0 };
  const dec = (p) => C.decodeSnapshot(C.encodeSnapshot(1, 1, 0, { players: [p], shared: { money: 1, wanted: 0, clock: 0 }, mission: {}, entities: [], looks: [] })).players[0];
  const sizeWith = (p) => C.encodeSnapshot(1, 1, 0, { players: [p], shared: { money: 1, wanted: 0, clock: 0 }, mission: {}, entities: [], looks: [] }).length;
  const ids = Object.fromEntries(A.UPPER.map((u, i) => [u, i]));
  ok(A.UPPER[0] === 'none' && ids.carry === 1 && ids.phone === 2 && ids.talk === 3 && ids.gesture === 4 && ids.wave === 5, 'bestaande ids van de lagen onveranderd (alleen achteraan toegevoegd)');
  for (const name of A.UPPER.slice(1)) {
    const p = dec({ ...base, ub: ids[name] });
    ok(p.ub === ids[name] && p.seat === 0 && p.slot === 1 && p.health === 90 && p.weapon === 0, `een laag (${name}) reist en laat de rest van het record heel`);
  }
  ok(dec({ ...base, ub: 0 }).ub === undefined && dec({ ...base, ub: 0 }).seat === 0, 'zonder laag: geen extra veld, de stoel zoals hij was');
  ok(sizeWith({ ...base, ub: 5 }) === sizeWith(base), 'het snapshot is even lang met en zonder laag (zelfde wireformaat)');
  // een speler in een voertuig houdt zijn stoel, ook als er per ongeluk een laag is
  const v = dec({ ...base, inVeh: true, vehicle: 7, seat: 2, ub: 5 });
  ok(v.seat === 2 && v.ub === undefined, 'in een voertuig blijft de stoel de stoel');
  // een oudere ontvanger: leest alleen de stoel als inVeh; voor een speler te voet negeert hij de byte
  const raw = C.encodeSnapshot(1, 1, 0, { players: [{ ...base, ub: 5 }], shared: { money: 1, wanted: 0, clock: 0 }, mission: {}, entities: [], looks: [] });
  ok(raw.length === C.encodeSnapshot(1, 1, 0, { players: [base], shared: { money: 1, wanted: 0, clock: 0 }, mission: {}, entities: [], looks: [] }).length, 'zelfde lengte als het oude formaat');
  // de machine: een ontvangen laag past alleen op een toestand waarop ze mag, en loopt af zonder pakketten
  const sm = A.createAnimState();
  ok(A.applyRemoteUpper(sm, ids.wave) && A.UPPER[sm.upper] === 'wave', 'ontvangen laag wordt gezet');
  for (let i = 0; i < 60; i++) A.stepAnimState(sm, { speed: 0, dir: 0, turn: 0, grounded: true, vy: 0, jump: false, water: false, climbing: false, seated: false, vehicle: null, cutscene: false, knocked: false, emote: null }, 1 / 60);
  ok(sm.upper === 0, 'zonder nieuw pakket loopt de ontvangen laag af (lease)');
  ok(!A.applyRemoteUpper(sm, 99) && sm.upper === 0, 'een onbekend id van een nieuwere zender wordt genegeerd');
  const sw = A.createAnimState('swim');
  ok(!A.applyRemoteUpper(sw, ids.carry), 'een laag die niet op zwemmen past wordt niet gezet');
}

// de host zet zijn eigen laag in het record van slot 0 en de gast leest hem terug uit het snapshot op het lichaam van de gastheer
{
  const CN = await import('../game/js/coopnet.js');
  const CCl = await import('../game/js/coopclient.js');
  const world = { time: 1, health: 100, weapon: 'fists', pendingRespawn: false, ammo: {}, player: null };
  const rec = CN.spelerRecord(world, { x: 1, y: 2, angle: 0, coopUpper: A.UPPER.indexOf('wave') }, 0);
  ok(rec.ub === A.UPPER.indexOf('wave'), 'host: de laag van slot 0 staat in zijn record');
  ok(CN.spelerRecord(world, { x: 1, y: 2, angle: 0 }, 0).ub === 0, 'host zonder laag: 0');
  ok(CN.spelerRecord(world, { x: 1, y: 2, angle: 0, coopUpper: 5, swimming: true }, 0).ub === 0, 'zwemmend: geen laag meegestuurd');
  const wire = C.decodeSnapshot(C.encodeSnapshot(1, 1, 0, { players: [rec], shared: { money: 1, wanted: 0, clock: 0 }, mission: {}, entities: [], looks: [] }));
  ok(wire.players[0].ub === 5, 'over de draad: de gast ziet de laag van de gastheer');
}

// een medespeler die richt (coopfigures3d.js, kw-personages 09-12): zelfde loop en steunhand als bij de speler zelf, niet 50 graden omhoog
{
  const CF = await import('../game/js/coopfigures.js');
  const pitch = (m, key) => { const ud = m.userData, a = ud.guns[key].getWorldPosition(V()), d = ud.muzzle.getWorldPosition(V()).sub(a); return Math.atan2(d.y, Math.hypot(d.x, d.z)); };
  for (const key of ['pistol', 'shotgun', 'jachtgeweer']) {
    const f = { coopWapen: key, coopUpper: A.UPPER.indexOf('aim') };
    const m = M.buildModularPerson(1001, {}); P.setHeldWeapon(m, key);
    frame(m, 40, 0, () => { P.applyAttackPose(m, null, 5, CF.remoteAim(f)); M.modularRemoteUpper(m, f.coopUpper); });
    ok(Math.abs(pitch(m, key)) < 0.15, `medespeler richt ${key}: loop waterpas (${(pitch(m, key) * 57.3).toFixed(0)} gr)`);
  }
}

if (fails) { console.log(`${fails} van ${n} FAILED`); process.exit(1); }
console.log(`handheld: alle ${n} checks groen`);
