// Het vee van Bezit in de wereld (epic #1095, #1101; ontwerp docs/BEZIT-21-11.md 5.4): hoogstens twaalf dieren per weide met een kudde, rond het binnenpunt van het
// perceel, alleen binnen de streamstraal en hoogstens vier weiden tegelijk. De planning (herdview.js) is puur en vast per perceel-ID; hier staat alleen de THREE-kant:
// de bestaande koe-, schaap- en kipmodellen van wildlife.js (hun geometrie wordt gedeeld, een dier is alleen een skelet en een materiaalverwijzing) en het opruimen
// via disposeObject. Elke seconde getikt, niet elk beeld; elk dier begint in zijn vaste pose (staan, kijken of grazen) en beweegt dan rustig (herdMotion: kop zakt, kijkt rond, kippen pikken), alleen de dichtstbijzijnde 24 binnen 70 m en 15 keer per seconde; bij Minder beweging staan ze stil. Een gast ziet zijn eigen vee.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { getScene, disposeObject } from './scene3d.js';
import { hoofdspeler } from './players.js';
import { getBezit } from './bezitlive.js';
import { buildCowMesh3D, buildSheepMesh3D, sheepVariantOf, buildChickenMesh3D, KIP_VARIANTEN, poseHerdAnimal } from './wildlife.js';
import { isInWater } from './util.js';
import { herdsVisible, planHerds, diffHerds, herdSig, animalLayout, herdMotion, movingAnimals, MOTION_HZ } from './herdview.js';
import { reducedMotion } from './motion.js';

const TICK_S = 1;
const S = { herds: new Map(), sig: new Map(), t: TICK_S, clock: 0, mt: 0, anim: [] };
const ground = (w, x, y) => (w.map && w.map.groundHeightAt ? w.map.groundHeightAt(x, y, 0) || 0 : 0);

// Een echte kip (vier looks, een op de zes een haan) in plaats van een eend; elk dier krijgt een vaste pose (staan, kijken, grazen) naar zijn zaad.
export function animalMesh(model, a) {
  const m = model === 'cow' ? buildCowMesh3D(a.seed, a.red) : model === 'sheep' ? buildSheepMesh3D(sheepVariantOf(a.seed)) : buildChickenMesh3D(Math.floor(a.seed * KIP_VARIANTEN));
  poseHerdAnimal(m, model, (a.seed * 3.7) % 1);
  return m;
}
// Een plek is goed als er geen water of gebouw staat (anders slaan we hem over; animalLayout geeft daarvoor extra kandidaten).
function spotOk(w, x, y) {
  try { if (isInWater(w.map, x, y)) return false; } catch (e) { /* geen waterlaag: droog */ }
  return !(w.map.buildingsNear && w.map.buildingsNear(x, y, 6).length);
}

function buildHerd(w, h) {
  const g = new THREE.Group();
  g.name = 'bezit-kudde';
  let placed = 0;
  for (const a of animalLayout(h.id, [h.x, h.y], h.ha, h.n)) {
    if (placed >= h.n) break;
    if (!spotOk(w, a.x, a.y)) continue;
    const m = animalMesh(h.model, a);
    m.position.set(a.x, ground(w, a.x, a.y), a.y);
    m.userData.herdSeed = a.seed; m.userData.herdModel = h.model; m.userData.wx = a.x; m.userData.wy = a.y;
    m.rotation.y = -a.angle;
    if (a.size !== 1) m.scale.multiplyScalar(a.size);
    g.add(m);
    placed++;
  }
  return g;
}
function dropHerd(id) {
  const g = S.herds.get(id);
  if (g) { if (g.parent) g.parent.remove(g); disposeObject(g); }
  S.herds.delete(id); S.sig.delete(id); S.anim = [];
}
// Zet de beweging van de dichtstbijzijnde dieren op hun botten. Alleen de kop en de romp: de poten blijven staan (de dieren lopen niet).
function animateHerds(pl, dt) {
  S.clock += dt; S.mt += dt;
  if (S.mt < 1 / MOTION_HZ) return;
  S.mt = 0;
  if (!S.anim.length) for (const g of S.herds.values()) for (const m of g.children) if (m.userData && m.userData.bones) S.anim.push(m);
  const reduced = reducedMotion();
  for (const i of movingAnimals(S.anim.map((m) => ({ x: m.userData.wx, y: m.userData.wy })), pl)) {
    const m = S.anim[i], b = m.userData.bones, mo = herdMotion(m.userData.herdModel, m.userData.herdSeed, S.clock, { dip: m.userData.grazeDip || 0.6, reduced });
    if (!b || !b.head) continue;
    b.head.rotation.set(0, mo.headY, mo.headZ);
    if (b.body) b.body.rotation.z = mo.bodyZ;
    if (b.tail && m.userData.herdModel !== 'hen') b.tail.rotation.z = mo.tailZ;
  }
}

// Elke seconde aangeroepen (main.js): plant de kuddes in beeld en bouwt of ruimt alleen op wat verandert.
export function updateHerds(w, dt) {
  if (!w || !w.map || !(dt > 0)) return;
  if (!herdsVisible(w)) { if (S.herds.size) clearHerds(); return; }
  const pl0 = hoofdspeler(w);
  if (pl0 && S.herds.size) animateHerds(pl0, dt);
  S.t += dt;
  if (S.t < TICK_S) return;
  S.t = 0;
  const sc = getScene(), pl = pl0;
  if (!sc || !pl) return;
  const plan = planHerds(getBezit(), { x: pl.x, y: pl.y }, { current: new Set(S.herds.keys()) });
  const d = diffHerds(S.sig, plan);
  for (const id of d.remove) dropHerd(id);
  for (const h of [...d.change, ...d.add]) {
    dropHerd(h.id);
    const g = buildHerd(w, h);
    S.herds.set(h.id, g); S.sig.set(h.id, herdSig(h)); S.anim = [];
    sc.add(g);
  }
}
function clearHerds() { for (const id of [...S.herds.keys()]) dropHerd(id); S.t = 0; }
export const herdCount = () => S.herds.size;
// De stand voor de beeldrun en de tests (#1101): hoeveel kuddes en dieren er staan, en waar (wereldmeters); het eerste tik na een sprong plant meteen (t begint op TICK_S).
// De beeldrun zet de dierenklok vooruit (s seconden) om de kudde-animatie (#1101) in stilstaande beelden te laten zien: de cyclus duurt 16 tot 28 s.
export const herdAdvance = (s) => { S.clock += Math.max(0, Number(s) || 0); S.mt = 1; };
export const herdStats = () => { let animals = 0; const at = []; for (const g of S.herds.values()) for (const m of g.children) { animals++; at.push({ x: m.userData.wx, y: m.userData.wy, model: m.userData.herdModel, bones: !!m.userData.bones }); } return { herds: S.herds.size, animals, at }; };
