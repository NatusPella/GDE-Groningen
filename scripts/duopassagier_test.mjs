// F3k (kwaliteitsronde 0.70): de duopassagier schrijlings achterop (motor, brommer, fatbike, paard) met een modulaire mens. De
// 'hug'-houding van seating3d.js werd op een modulaire mens nooit toegepast: de handen gingen naar de gespreide dijen en de armen
// stonden wijd. Nu: armen om het middel van de bestuurder, benen nog schrijlings. Ook via placeSeatedLocal (Samen spelen: een gast
// achterop, coopzitten3d.js) en zonder de andere houdingen (passagier in de auto, zijzit op de bagagedrager) te raken.
//   node scripts/duopassagier_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const THREE = await import('three');
const M = await import('../game/js/modularpeople.js');
const S = await import('../game/js/seating3d.js');

let fails = 0, n = 0;
const ok = (c, msg, info = '') => { n++; if (!c) { fails++; console.log('FAIL', msg + (info ? ` (${info})` : '')); } };
for (const r of ['man', 'vrouw']) M.registerModularRig(r, JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))), fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)));

const f2 = (v) => `${v.x.toFixed(2)},${v.y.toFixed(2)},${v.z.toFixed(2)}`;
// zet een modulaire mens op stoel `seat` van voertuig v als kind van een voertuiggroep (zoals coopzitten3d.js) en geef de botten in
// de assen van het voertuig (x voor, y op, z opzij)
function seated(v, seat, female, seed = 4321) {
  const veh = new THREE.Group();
  veh.rotation.y = 0.7; veh.position.set(12, 0.3, -5); // een willekeurige stand: alles moet in de assen van het voertuig kloppen
  const m = M.buildModularPerson(seed, { female });
  veh.add(m);
  for (let i = 0; i < 3; i++) S.placeSeatedLocal(m, seat, 1 + i * 0.02);
  veh.updateMatrixWorld(true);
  const B = m.userData.qBones, by = m.userData.qIdxBy;
  const at = (name) => { const p = new THREE.Vector3(); B[by[name]].getWorldPosition(p); return veh.worldToLocal(p); };
  return { at, m };
}

const VEH = {
  motor: { isScooter: true, model: { motorbike: true, kind: 'motor', len: 2.1 } },
  brommer: { isScooter: true, model: { moped: true, kind: 'brommer', len: 1.8 } },
  fatbike: { isBike: true, model: { fat: true, kind: 'fatbike', len: 2 } },
  paard: { isBike: true, _mount: 'horse', model: { kind: 'paard', len: 2.6 } },
};
for (const [naam, v] of Object.entries(VEH)) {
  const seat = S.vehicleSeat(v, false), rider = S.vehicleSeat(v, true);
  ok(seat.pose && seat.pose.arms === 'hug' && seat.pose.splay > 0, `${naam}: de duoplek is schrijlings met de armen om de bestuurder`);
  for (const female of [true, false]) {
    const tag = `${naam} (${female ? 'vrouw' : 'man'})`;
    const { at } = seated(v, seat, female);
    const hips = at('Hips'), wl = at('WristL'), wr = at('WristR'), fl = at('FootL'), fr = at('FootR'), el = at('LowerArmL'), er = at('LowerArmR');
    const all = [hips, wl, wr, fl, fr, el, er];
    ok(all.every((p) => Number.isFinite(p.x + p.y + p.z)), `${tag}: geen ongeldige botstand`);
    // de handen voor de heup en boven de zitting, naast elkaar om het middel: niet gespreid langs de dijen (voor: z ±0,33, x achter de heup)
    for (const [k, w] of [['links', wl], ['rechts', wr]]) {
      ok(w.x - hips.x > 0.15, `${tag}: hand ${k} voor de heup`, `${(w.x - hips.x).toFixed(2)} m`);
      ok(w.y - hips.y > 0.1 && w.y - hips.y < 0.45, `${tag}: hand ${k} op middelhoogte van de bestuurder`, `${(w.y - hips.y).toFixed(2)} m boven de heup`);
      ok(Math.abs(w.z) < 0.25, `${tag}: hand ${k} om het middel, niet wijd`, `z ${w.z.toFixed(2)}`);
      ok(Math.abs(w.x - rider.x) < 0.22, `${tag}: hand ${k} bij de bestuurder`, `pols x ${w.x.toFixed(2)}, bestuurder x ${rider.x.toFixed(2)}`);
    }
    ok(wl.z < 0 && wr.z > 0, `${tag}: de linkerhand links, de rechter rechts (geen gekruiste armen)`, `${f2(wl)} / ${f2(wr)}`);
    // de ellebogen naar buiten, niet door de romp
    ok(Math.abs(el.z) > Math.abs(wl.z) - 0.02 && Math.abs(er.z) > Math.abs(wr.z) - 0.02, `${tag}: de ellebogen naar buiten`);
    // de benen blijven schrijlings: de voeten aan weerszijden van het voertuig, onder de heup
    ok(fl.z < -0.12 && fr.z > 0.12, `${tag}: de benen schrijlings`, `voeten z ${fl.z.toFixed(2)} en ${fr.z.toFixed(2)}`);
    ok(fl.y < hips.y - 0.25 && fr.y < hips.y - 0.25, `${tag}: de voeten onder de heup`);
  }
}

// Samen spelen: een gast achterop zit op dezelfde plek (seating3d.js vehicleSeatAt, stoel 1 = achterop) met dezelfde houding
{
  const v = VEH.motor;
  const st = S.vehicleSeatAt(v, 1);
  ok(st.pose && st.pose.arms === 'hug' && st.pose.splay > 0, 'Samen spelen: de gast achterop op de motor heeft de duohouding');
  const { at } = seated(v, st, false, 777);
  const hips = at('Hips'), wl = at('WristL'), wr = at('WristR');
  ok(wl.x - hips.x > 0.15 && wr.x - hips.x > 0.15 && Math.abs(wl.z) < 0.25 && Math.abs(wr.z) < 0.25, 'Samen spelen: de gast achterop houdt de bestuurder vast', `${f2(wl)} / ${f2(wr)}`);
}

// de andere houdingen blijven: een passagier in de auto legt de handen op de dijen, de zijzit op de bagagedrager houdt de rail
{
  const car = { model: { kind: 'hatch', name: 'hatch', len: 4, wid: 1.7 } };
  const seat = S.vehicleSeat(car, false);
  const { at } = seated(car, seat, true, 99);
  const hips = at('Hips'), up = at('UpperLegL'), lo = at('LowerLegL'), wl = at('WristL');
  const thigh = up.clone().lerp(lo, 0.6);
  ok(seat.pose.arms !== 'hug' && wl.distanceTo(thigh) < 0.2, 'autopassagier: de handen nog op de dijen', `${wl.distanceTo(thigh).toFixed(2)} m`);
  ok(wl.y < hips.y + 0.25, 'autopassagier: geen armen omhoog');
  const bike = { isBike: true, model: { kind: 'stad', len: 1.8 } };
  const rack = S.vehicleSeat(bike, false);
  ok(rack.pose.arms === 'rail' && !rack.pose.splay, 'fiets: achterop blijft de zijzit (rail), niet schrijlings');
  const b = seated(bike, rack, true, 55);
  ok([b.at('WristL'), b.at('WristR'), b.at('FootL')].every((p) => Number.isFinite(p.x + p.y + p.z)), 'fiets: de zijzit blijft geldig');
}

// de knop zit in modularpeople.js: alleen schrijlings met arms 'hug' gaat de nieuwe tak in
{
  const src = fs.readFileSync(new URL('../game/js/modularpeople.js', import.meta.url), 'utf8');
  ok(/const hug = astride && pose\.arms === 'hug'/.test(src), 'de duotak hangt aan schrijlings plus hug');
  ok(M.HUG_HANDS && M.HUG_HANDS.x > 0 && M.HUG_HANDS.z > 0 && M.hugBack({ recline: -0.1 }) < 0, 'HUG_HANDS en hugBack: handen voor de heup, rug iets voorover');
}

console.log(fails ? `duopassagier_test: ${fails} van ${n} mislukt` : `duopassagier_test: ${n} controles ok`);
process.exit(fails ? 1 : 0);
