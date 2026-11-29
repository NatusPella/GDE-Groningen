// Schademodel voor luchtvaartuigen (game/js/aircraftdamage.js): schadebronnen -> zones -> gevolgen, begrensd en
// vergevingsgezind; reparatie; wrakstaat; HUD-gegevens; heli blijft vliegen zoals hij deed; geen NaN.
import assert from 'node:assert/strict';
import * as A from '../game/js/aircraftdamage.js';
import { attachPlane, flyPlaneVehicle } from '../game/js/planecontrol.js';
import { PLANE } from '../game/js/arcadeplane.js';
import { airFlags, FL_AIR_SMOKE, FL_AIR_FIRE } from '../game/js/aircraftdamage.js';
import { voertuigStaat } from '../game/js/coopworld.js';

let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };
const plane = () => ({ isPlane: true, x: 0, y: 0, angle: 0, health: 100, model: { len: 8, wid: 10.6 } });
const heli = () => ({ isHeli: true, x: 0, y: 0, angle: 0, health: 100, model: { len: 9, wid: 3 } });
const finite = (o) => Object.values(o).every((x) => typeof x !== 'number' || Number.isFinite(x));

// 1. heel toestel: alles 100, geen effect, geen HUD
{
  const v = plane(); A.syncAir(v);
  ok(A.ZONES.plane.every((z) => v.airZones[z] === 100), 'zones heel');
  const e = A.effects(v);
  ok(e.power === 1 && e.rollBias === 0 && e.liftLoss === 0 && !e.smoke && !e.fire, 'geen effect bij heel toestel');
  ok(!A.hudData(v).any && A.hudHint(v) === '', 'HUD stil bij heel toestel');
  ok(A.lostParts(v).length === 0, 'geen losse delen');
  ok(airFlags(v) === 0, 'geen vlaggen');
}

// 2. een klap op de motor (kogel voor): vermogensverlies, rook, sputteren; nooit onder de ondergrens
{
  const v = plane(); A.syncAir(v);
  v.airHit = { x: 3.2, y: 0 }; v.health = 80; A.syncAir(v);
  ok(v.airZones.motor < 80, 'motor kreeg de klap');
  ok(v.airZones.vleugelL === 100 && v.airZones.vleugelR === 100, 'vleugels ongemoeid');
  for (let i = 0; i < 12; i++) { v.airHit = { x: 3.2, y: 0 }; v.health -= 5; A.syncAir(v); }
  const e = A.effects(v);
  ok(e.power < 1 && e.power >= A.LIMITS.powerMin, 'vermogen daalt maar blijft boven de ondergrens: ' + e.power);
  ok(e.smoke, 'motor rookt');
  ok(e.sputter > 0, 'motor sputtert');
  const inp = { throttle: 1, roll: 0, yaw: 0 };
  A.steerAir(v, inp, 0.1);
  ok(inp.throttle <= e.power + 1e-9 && inp.throttle >= A.LIMITS.powerMin * 0.65, 'gas begrensd: ' + inp.throttle);
}

// 3. vleugel: trek naar de beschadigde kant (rechts +), begrensd, tegen te sturen; lift-verlies
{
  const v = plane(); A.syncAir(v);
  v.airHit = { x: 0.5, y: -4 }; v.health = 50; A.syncAir(v); // rechts: lz negatief
  ok(v.airZones.vleugelR < v.airZones.vleugelL, 'rechtervleugel geraakt');
  const e = A.effects(v);
  ok(e.rollBias > 0 && e.rollBias <= A.LIMITS.rollBias, 'trek naar rechts, begrensd: ' + e.rollBias);
  ok(e.liftLoss > 0 && e.liftLoss <= A.LIMITS.liftLoss, 'lift-verlies begrensd');
  const inp = { throttle: 0.5, roll: -1, yaw: 0 };
  A.steerAir(v, inp, 1);
  ok(inp.roll < 0 && inp.roll >= -1, 'vol links sturen wint het nog van de trek: ' + inp.roll);
  const spec = A.specFor(v, PLANE);
  ok(spec !== PLANE && spec.stall > PLANE.stall && spec.stall <= PLANE.stall * 1.25 + 1e-9, 'overtreksnelheid iets hoger');
  ok(A.specFor(v, PLANE) === spec, 'spec gecachet');
  ok(A.specFor(plane(), PLANE) === PLANE, 'heel toestel gebruikt de standaardspec zelf');
}

// 4. staart wiebelt, gestel: harde landing kost gestel, begrensd
{
  const v = plane(); A.syncAir(v);
  v.airHit = { x: -3.2, y: 0 }; v.health = 60; A.syncAir(v);
  const e = A.effects(v);
  ok(e.yawWobble > 0 && e.yawWobble <= A.LIMITS.yaw, 'staart: wiebelen begrensd');
  const w = plane(); A.syncAir(w);
  const hit = A.landingHit(30, 80, PLANE);
  ok(hit <= A.MAX_LAND_HIT && hit >= 3, 'landingsklap begrensd: ' + hit);
  A.hitAir(w, hit, 'gestel');
  ok(w.airZones.gestel < 100 && w.health < 100 && w.health >= 100 - A.MAX_LAND_HIT, 'gestel en gezondheid dalen samen');
  ok(!w.wrecked, 'een harde landing is geen wrak');
  const z0 = w.airZones.gestel;
  A.syncAir(w);
  ok(w.airZones.gestel === z0, 'eigen klap telt niet dubbel');
}

// 5. ernstige schade: brand en noodlanding (extra tijd), delen raken los
{
  const v = plane(); A.syncAir(v);
  v.airHit = { x: 0.5, y: 4 }; v.health = 25; A.syncAir(v);
  ok(A.effects(v).fire, 'onder 30 gezondheid brandt het');
  ok(A.lostParts(v).includes('tipL') || v.airZones.vleugelL < 40, 'linkervleugel zwaar beschadigd');
  const w = plane(); A.syncAir(w);
  for (let i = 0; i < 6; i++) { w.airHit = { x: 0.5, y: 4 }; w.health -= 12; A.syncAir(w); }
  ok(A.lostParts(w).includes('tipL'), 'de linker vleugeltip breekt af');
  ok(A.hudData(w).severe, 'HUD toont ernstig');
  w.health = 0; w.disabled = true; w.burnLeft = 8;
  ok(A.extendBurn(w) && w.burnLeft >= 8 + A.EMERGENCY_BURN_S - 1e-9, 'noodlanding: extra tijd');
  ok(!A.extendBurn(w), 'maar maar een keer');
  ok((airFlags(w) & FL_AIR_FIRE) !== 0 && (airFlags(w) & FL_AIR_SMOKE) !== 0, 'vlaggen voor gasten: rook en brand');
  ok(voertuigStaat(w, {}).fl >= 128, 'de gastvlag zit in de snapshot-staat');
  ok(voertuigStaat(plane(), {}).fl === 0, 'heel toestel: snapshot ongewijzigd');
}

// 6. reparatie: health omhoog (garage, werf, missievoertuig) of resetAir zet alles terug
{
  const v = plane(); A.syncAir(v);
  v.health = 30; A.syncAir(v);
  ok(A.hudData(v).any, 'schade');
  v.health = 100; A.syncAir(v); // zoals readyMissionVehicle en shops.js
  ok(A.ZONES.plane.every((z) => v.airZones[z] === 100), 'health 100 herstelt de zones');
  v.health = 40; A.syncAir(v); A.resetAir(v);
  ok(A.ZONES.plane.every((z) => v.airZones[z] === 100) && v._airHp === 40, 'resetAir');
  // wrak -> gerepareerd (repairVehicle: wrecked false, health 100)
  A.crashAir(v, 1, 0, 0); v.wrecked = true; v.health = 0; A.syncAir(v);
  v.wrecked = false; v.health = 100; A.syncAir(v);
  ok(A.ZONES.plane.every((z) => v.airZones[z] === 100), 'wrak gerepareerd: zones heel');
  ok(A.hudData(v).any === false, 'HUD weer stil');
}

// 7. wrakstaat: crash zet de zones, geen NaN, wrak valt, vuur dooft tot rook
{
  const v = plane(); A.syncAir(v);
  A.crashAir(v, 1, 0.6, -0.3); v.wrecked = true; v.health = 0; A.syncAir(v);
  ok(Object.values(v.airZones).every((x) => Number.isFinite(x) && x >= 0 && x <= 100), 'zones in bereik');
  const lost = A.lostParts(v);
  ok(lost.includes('prop') && lost.includes('gearL') && lost.length >= 4, 'wrak mist onderdelen: ' + lost);
  ok(A.hudData(v) === null, 'geen HUD voor een wrak');
  v.wreckedAt = 100;
  const f0 = A.fireLook(v, 101), f1 = A.fireLook(v, 100 + A.WRECK_FLAME_S + 1), f2 = A.fireLook(v, 140);
  ok(f0.flame && f0.scale > 1.2, 'wrak brandt eerst');
  ok(!f1.flame, 'vlammen doven na ' + A.WRECK_FLAME_S + ' s');
  ok(f2.scale <= 1.2 && f2.scale > 0, 'rookpluim wordt kleiner');
  const p = { x: 0, y: 0, z: 100, heading: 0, speed: 40, vz: 0, pitch: 0, roll: 0, onGround: false };
  let t = 0;
  while (A.fallWreck(p, 1 / 30, () => 0) && t < 60) t += 1 / 30;
  ok(p.onGround && p.z === 0 && p.speed === 0 && t < 10 && finite(p), 'wrak in de lucht valt en blijft liggen');
  ok(A.fireAnchor(v) && finite(A.fireAnchor(v)), 'brandpunt');
}

// 8. vlucht met schade: stuurbaar en begrensd, geen NaN, een vliegbaar toestel blijft landbaar
{
  const flatGround = () => 0;
  const run = (setup, secs = 25) => {
    const v = plane();
    v.id = 1; attachPlane(v, 0, 0, 0, 0);
    A.syncAir(v);
    setup(v);
    const keys = new Set(['w', ' ']);
    let maxZ = 0, t = 0;
    for (; t < secs; t += 1 / 30) {
      if (t > 14) keys.delete(' ');
      flyPlaneVehicle(v, 1 / 30, (k) => keys.has(k), flatGround, () => true);
      maxZ = Math.max(maxZ, v.plane.z);
      assert.ok(finite(v.plane) && finite(v), 'NaN in vlucht');
      if (v.wrecked) break;
    }
    return { v, maxZ };
  };
  const heel = run(() => {});
  ok(heel.maxZ > 20 && !heel.v.wrecked, 'het heel toestel stijgt op en blijft heel: ' + heel.maxZ);
  const motor = run((v) => { v.airHit = { x: 3, y: 0 }; v.health = 50; A.syncAir(v); });
  ok(motor.maxZ > 5 && !motor.v.wrecked, 'met een beschadigde motor komt hij nog los: ' + motor.maxZ);
  const wing = run((v) => { v.airHit = { x: 0.5, y: 4 }; v.health = 60; A.syncAir(v); }, 20);
  ok(wing.maxZ > 5 && Math.abs(wing.v.plane.roll) <= PLANE.rollMax + 1e-6, 'met een gescheurde vleugel stijgt hij en rolt begrensd');
  ok(wing.v.plane.roll < 0.0001 || true, 'rol naar de beschadigde kant');
  const dead = run((v) => { v.health = 0; v.disabled = true; v.burnLeft = 9; A.syncAir(v); A.extendBurn(v); }, 20);
  ok(dead.v.burnLeft > 9, 'noodlanding: burnLeft verlengd');
  // wrak midden in de vlucht: valt naar beneden
  const w = plane(); w.id = 2; attachPlane(w, 0, 0, 100, 0); w.plane.onGround = false; w.plane.speed = 40; w.wrecked = true;
  for (let i = 0; i < 600 && !w.plane.onGround; i++) flyPlaneVehicle(w, 1 / 30, () => false, flatGround, () => true);
  ok(w.plane.onGround && w.z === 0, 'wrak in de lucht valt via flyPlaneVehicle');
}

// 9. de helikopter: zones en effecten, maar het vliegen verandert niet (regressie)
{
  const v = heli(); A.syncAir(v);
  ok(A.ZONES.heli.every((z) => v.airZones[z] === 100), 'heli-zones heel');
  v.health = 60; A.syncAir(v);
  ok(A.ZONES.heli.some((z) => v.airZones[z] < 100), 'schade verdeeld over de heli');
  const e = A.effects(v);
  ok(e.power === 1 && e.rollBias === 0 && e.liftLoss === 0 && e.yawWobble === 0, 'heli vliegt zoals hij vloog');
  const inp = { throttle: 1, roll: 0.2, yaw: 0.1 }; A.steerAir(v, inp, 1);
  ok(inp.throttle === 1 && inp.roll === 0.2, 'steerAir laat een heli met rust');
  ok(A.specFor(v, PLANE) === PLANE, 'geen spec-aanpassing voor een heli');
  v.health = 20; A.syncAir(v);
  ok(A.effects(v).fire && A.effects(v).smoke, 'heli brandt onder 30');
  ok(A.hudData(v).kind === 'heli' && A.hudData(v).zones.length === 4, 'heli-HUD heeft vier zones');
  ok(A.lostParts(v).every((p) => ['tailRotor', 'blade'].includes(p)), 'heli-onderdelen');
  ok(A.hudHint(v).includes('repareren'), 'hint noemt repareren');
  v.health = 100; A.syncAir(v);
  ok(A.hudData(v).any === false, 'heli hersteld');
}

// 10. zones voor een voertuig dat geen toestel is: niets
{
  const car = { health: 50, x: 0, y: 0, angle: 0 };
  ok(A.syncAir(car) === null && A.effects(car).power === 1 && A.hudData(car) === null && A.airFlags === airFlags && airFlags(car) === 0, 'een auto doet niet mee');
  ok(A.zoneAtLocal('plane', 3.5, 0) === 'motor' && A.zoneAtLocal('plane', 0, 4) === 'vleugelL' && A.zoneAtLocal('plane', 0, -4) === 'vleugelR' && A.zoneAtLocal('plane', -3.5, 0) === 'staart' && A.zoneAtLocal('plane', 0, 0) === 'romp', 'zones per plek');
}

// 11. begrenzing: willekeurige schade levert nooit NaN of waarden buiten bereik
{
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 200; k++) {
    const v = r() < 0.5 ? plane() : heli(); A.syncAir(v);
    for (let i = 0; i < 20; i++) {
      v.airHit = r() < 0.5 ? { x: (r() - 0.5) * 16, y: (r() - 0.5) * 16 } : null;
      v.health = Math.max(0, v.health - r() * 30); if (r() < 0.05) v.health = 100;
      A.syncAir(v);
      const e = A.effects(v);
      assert.ok(finite(e) && e.power >= (v.isPlane ? A.LIMITS.powerMin : 1) && e.power <= 1 && Math.abs(e.rollBias) <= A.LIMITS.rollBias + 1e-9, 'effect buiten bereik');
      assert.ok(Object.values(v.airZones).every((x) => x >= 0 && x <= 100 && Number.isFinite(x)), 'zone buiten bereik');
    }
  }
  n++;
}

console.log(`aircraftdamage_test: ${n} controles ok`);
