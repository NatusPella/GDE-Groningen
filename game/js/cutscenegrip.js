// Vasthouden in cutscenes (29-11): één plek voor hoe een personage een voorwerp vasthoudt.
//
// Eerder zette de host elk gedragen voorwerp met de oorsprong (de grond onder het ding) op een geschatte hand, met een
// vaste hoogte per soort: een tas hing boven de hand, een brief hing langs de heup, een duif sloeg met zijn vleugels, en
// de arm bleef gewoon langs het lijf. Nu bepaalt de GRIP-tabel per soort de manier van vasthouden (aan de hengsel, lezend,
// in één hand, met twee handen) en komt het greeppunt van het voorwerp (uit zijn eigen afmetingen) in de handpalm. De handen
// gaan met de IK van de modulaire mens naar dat punt; het oude eigen model valt terug op de elleboog-hand.
//
// Samen spelen: puur lokaal, per speler berekend uit de scènetoestand; een gast ziet dezelfde scène dezelfde plekken.
import * as THREE from 'three';
import { modularReach, modularHoldPose, modularHandPoint, setModularGrip } from './modularpeople.js';

// Hoe een soort wordt vastgehouden:
//   hang  één hand langs het lijf aan een hengsel of bovenrand (tas, koffer, jas)
//   read  één hand voor de borst, schuin omhoog zodat een plat ding leesbaar is (brief, klembord, tablet)
//   hold  één hand op borsthoogte (stempel, glas, kop, horloge)
//   two   twee handen aan de zijkanten voor de buik (doos, krat, schaal, radio, vat)
const STYLES = {
  hang: { at: [0.06, 0.92, 0.22], anchor: 'top' },
  read: { at: [0.3, 1.22, 0.14], anchor: 'center' },
  hold: { at: [0.27, 1.08, 0.16], anchor: 'bottom' },
  two: { at: [0.4, 1.0, 0], anchor: 'center' },
};

// soort -> stijl (en eventueel een eigen anker of kanteling); onbekende soorten houden 'hold'
export const GRIP = {
  tas: { style: 'hang' }, koffer: { style: 'hang' }, aktetas: { style: 'hang' }, jas: { style: 'two' }, hesjes: { style: 'hang' },
  deken: { style: 'two' },
  doos: { style: 'two' }, krat: { style: 'two' }, bal: { style: 'two' }, pan: { style: 'two' }, soepketel: { style: 'two' }, vuurwerk: { style: 'two' }, koelbox: { style: 'two' },
  vetvat: { style: 'two' }, broodtrommel: { style: 'two' }, radio: { style: 'two' }, dienblad: { style: 'two' }, matras: { style: 'two' },
  klembord: { style: 'read' }, briefje: { style: 'read' }, map: { style: 'read' }, kaart: { style: 'read', lift: 0.02 }, tablet: { style: 'read' },
  fotolijst: { style: 'read' }, bierviltje: { style: 'read' }, sticker: { style: 'read' },
  stempel: { style: 'hold', anchor: 'center' }, pinpas: { style: 'hold', anchor: 'center' }, zakhorloge: { style: 'hold', anchor: 'center' },
  handschoen: { style: 'hold', anchor: 'center' }, klomp: { style: 'hold', anchor: 'center' },
  theekop: { style: 'hold' }, wijnglas: { style: 'hold' }, kaars: { style: 'hold' }, wielklem: { style: 'two' }, bierglas: { style: 'hold' }, jeneverglas: { style: 'hold' }, mosterdpot: { style: 'hold' },
  beker: { style: 'hold' },
  duif: { style: 'hold' },
};

// Houdingsregel per voorwerp (#1532): een vat met een opening (beker, glas, kop, pot, pan, ketel) blijft in de wereld rechtop, met de
// opening naar boven, wat de pols, de onderarm of de animatie (praten, wijzen, zwaaien, lopen) ook doen. Het voorwerp heeft een eigen
// wereldoriëntatie (alleen de draai om de hoogteas van de mens), dus het kantelt niet mee met de hand: de hand en de arm passen zich aan
// via de IK naar het greeppunt (de tegenrotatie zit in die vaste oriëntatie), en een kanteling uit de stijl (lezen) geldt hier nooit.
export const UPRIGHT = new Set(['beker', 'theekop', 'wijnglas', 'bierglas', 'jeneverglas', 'mosterdpot', 'soepketel', 'pan']);
export const isUpright = (kind) => UPRIGHT.has(kind);

// de soorten die een scène draagt maar die (nog) geen eigen regel hebben, krijgen 'hold': gedekt door gripFor
function gripFor(kind) {
  const g = GRIP[kind] || {};
  const s = STYLES[g.style || 'hold'];
  return { style: g.style || 'hold', anchor: g.anchor || s.anchor, at: s.at, lift: g.lift || 0, known: !!GRIP[kind] };
}

// een duif (wereldmodel) heeft geen decor-bouwer: vaste afmetingen (m)
const FALLBACK_BOX = { duif: { min: [-0.17, 0, -0.07], max: [0.17, 0.22, 0.07] } };
const _box = new THREE.Box3(), _bb = new THREE.Box3(), _inv = new THREE.Matrix4(), _m4 = new THREE.Matrix4();
// de maat van het voorwerp in zijn eigen assen (oorsprong op de grond, +x voor), los van waar en hoe het nu staat
export function propBounds(obj, kind) {
  if (obj) {
    obj.updateMatrixWorld(true);
    _inv.copy(obj.matrixWorld).invert();
    _box.makeEmpty();
    obj.traverse((o) => {
      const g = o.geometry;
      if (!o.isMesh || !g || o.visible === false) return;
      if (!g.boundingBox) g.computeBoundingBox();
      _bb.copy(g.boundingBox).applyMatrix4(_m4.multiplyMatrices(_inv, o.matrixWorld));
      _box.union(_bb);
    });
    if (!_box.isEmpty()) return { min: _box.min.toArray(), max: _box.max.toArray() };
  }
  return FALLBACK_BOX[kind] || { min: [-0.1, 0, -0.1], max: [0.1, 0.2, 0.1] };
}

// de hoogte van de heup van een staande modulaire mens in de eigen assen (m)
const STAND_HIPS = 0.88;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Het plan voor één voorwerp, puur in de assen van de mens (x voor, y omhoog, z naar rechts; de oorsprong op de voeten):
//   hands: [{ side, at }]  de handen en hun greeppunt (links met negatieve z)
//   grip: het punt in de mens waar het greeppunt van het voorwerp komt
//   tilt: kanteling om z (rad) van het voorwerp; origin: waar de oorsprong van het voorwerp dan staat (de voeten van het ding)
//   anchorLocal: het greeppunt in het voorwerp zelf (voor de wereldplaats)
function carryPlan(kind, box, { left = false, seated = false, drop = 0 } = {}) {
  const g = gripFor(kind);
  let style = g.style;
  if (seated && style === 'hang') style = 'hold';
  const base = STYLES[style];
  const sx = box.max[0] - box.min[0], sy = box.max[1] - box.min[1], sz = box.max[2] - box.min[2];
  const cx = (box.min[0] + box.max[0]) / 2, cz = (box.min[2] + box.max[2]) / 2, cy = (box.min[1] + box.max[1]) / 2;
  const anchor = style === g.style ? g.anchor : base.anchor;
  const anchorLocal = anchor === 'top' ? [cx, box.max[1], cz] : anchor === 'bottom' ? [cx, box.min[1], cz] : [cx, cy, cz];
  let tilt = 0;
  if (style === 'read' && sy < 0.45 * Math.max(sx, sz) && !UPRIGHT.has(kind)) tilt = 0.9;   // plat ding: voorkant omhoog, de bovenkant naar de lezer
  let at = base.at.slice();
  at[1] += g.lift || 0;   // een eigen hoogtecorrectie per soort (de kaart raakte anders net de heup)
  at[1] -= drop;   // zittend: de romp zit lager in de eigen assen van de mens (de heup zakt naar de zitting)
  if (style === 'hang') at[1] = clamp(sy + 0.05, 0.92, 1.05);           // hoog ding: hand hoger, zodat de onderkant niet in de vloer hangt
  if (style === 'two') { at[0] = clamp(0.2 + sx / 2, at[0], 0.5); at[1] = Math.max(at[1], sy / 2 + 0.05); at[2] = clamp(sz / 2 + 0.01, 0.1, 0.23); }
  if (style === 'hold' && anchor === 'bottom') at = [at[0], at[1] - 0.04, at[2]];  // de hand onder het glas, het glas staat erop
  const side = left ? 'L' : 'R', k = left ? -1 : 1;
  const hands = style === 'two'
    ? [{ side: 'R', at: [at[0], at[1], at[2]] }, { side: 'L', at: [at[0], at[1], -at[2]] }]
    : [{ side, at: [at[0], at[1], k * at[2]] }];
  const grip = style === 'two' ? [at[0], at[1], 0] : hands[0].at;
  return { style, hands, grip, tilt, anchorLocal, size: [sx, sy, sz], upright: UPRIGHT.has(kind) };
}

const _e = new THREE.Euler(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _w = new THREE.Vector3(), _yaw = new THREE.Quaternion(), _tilt = new THREE.Quaternion();
const Y = new THREE.Vector3(0, 1, 0);

// De wereldplaats van de oorsprong van het voorwerp als zijn greeppunt op `gripWorld` zit, met de draai `yaw` (zoals rotation.y van de mens).
function propPlace(plan, gripWorld, yaw, out = new THREE.Vector3()) {
  _tilt.setFromEuler(_e.set(0, 0, plan.tilt));
  _yaw.setFromAxisAngle(Y, yaw);
  _v.set(plan.anchorLocal[0], plan.anchorLocal[1], plan.anchorLocal[2]).applyQuaternion(_tilt).applyQuaternion(_yaw);
  return out.copy(gripWorld).sub(_v);
}

// Het oude eigen model (geen modulaire botten): de hand is het eind van de onderarm op de elleboog (cutscenehost.js handOf)
export function legacyHand(mesh, forearm, out) {
  const ud = mesh && mesh.userData;
  const elbow = ud && (ud.elbowR || ud.elbowL);
  if (!elbow) return null;
  mesh.updateMatrixWorld(true);
  out.set(0, -forearm * 1.25, 0);
  return elbow.localToWorld(out);
}

// Zet de handen van `actor` aan het voorwerp en het voorwerp in de hand. `yaw` is rotation.y van de mens (in de host -a). Na de clips en
// de animatie aanroepen (de IK schrijft over de armen). Geeft het plan terug (of null als er niets te doen is).
export function applyCarry(actor, prop, kind, yaw, { seated = false, forearm = 0.25 } = {}) {
  if (!actor || !prop) return null;
  const ud = actor.userData;
  let plan = prop.userData.carryPlan;
  const left = !!(ud && ud.qLeft);
  if (!plan || plan.seated !== seated || plan.left !== left) {
    let drop = 0;
    if (seated && ud && ud.qRig) { actor.updateMatrixWorld(true); const hp = ud.qBones[ud.qIdxBy.Hips]; drop = clamp(STAND_HIPS - actor.worldToLocal(hp.getWorldPosition(_w)).y, 0, 0.5); }
    plan = carryPlan(kind, propBounds(prop, kind), { left, seated, drop });
    plan.seated = seated; plan.left = left;
    prop.userData.carryPlan = plan;
  }
  actor.updateMatrixWorld(true);
  if (ud && ud.qRig) {
    // #1403: de hand die het voorwerp vasthoudt sluit zich (de grijpvariant van de vingers); twee handen tegen de zijkanten van een doos blijven open
    ud.qCarryGrip = plan.style === 'two' ? null : plan.hands[0].side;
    setModularGrip(actor, ud.qCarryGrip || false);
    if (plan.style === 'two') modularHoldPose(actor, 'low', 1, [plan.hands[0].at[0], plan.hands[0].at[1], plan.hands[0].at[2]]);
    else modularReach(actor, plan.hands[0].side, plan.hands[0].at, 1);
    actor.updateMatrixWorld(true);
    // de plek van het voorwerp volgt de handen zoals ze staan (korte armen halen het mikpunt soms niet): de palm, bij twee handen het midden
    modularHandPoint(actor, plan.hands[0].side, _w);
    if (plan.hands.length > 1) _w.add(modularHandPoint(actor, plan.hands[1].side, _v2)).multiplyScalar(0.5);
  } else {
    const hand = legacyHand(actor, forearm, _w);
    if (!hand) return null;
  }
  propPlace(plan, _w, yaw, prop.position);
  prop.rotation.set(0, yaw, 0);   // alleen de draai om de hoogteas: een vat staat nooit scheef, ook niet als de pols draait (#1532)
  if (plan.tilt && !plan.upright) prop.rotateZ(plan.tilt);
  return plan;
}

// de handpalm van een hand (wereld), voor de test en voor de beeldencontrole
export function palmOf(actor, side, out = new THREE.Vector3()) { return modularHandPoint(actor, side, out); }
