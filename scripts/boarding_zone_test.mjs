// Instapzones (29-11, "soms kun je niet in de auto instappen"): pure simulatie van de instapbeslissing.
// Voor elk voertuigtype uit vehicle.js en een raster van spelerposities rond de romp (alle zijden, 0 tot 2 m)
// meet hij of het voertuig te vinden is, of er een deur voor de hint is en wie de E-toets wint. Hij zet de
// oude regel (deur binnen 1,4 m, bereik 1,8 m) naast de nieuwe en lijst de overgebleven dode zones.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findEnterableVehicle, canEnterVehicle, enterBlockReason, findBlockedVehicle, ENTER_REACH, STILL_SPEED, distToVehicleBody } from '../game/js/vehicle/enter.js';
import { deurBijSpeler, instapDeurRuim, heeftInstapdeur } from '../game/js/vehicledoors.js';
import { vehicleWinsFocus, vehicleCanTakeFocus, FOCUS_ADJACENT } from '../game/js/boardfocus.js';

// de modellen uit vehicle.js, zonder THREE te laden (de bron is de waarheid)
// (29-11: escort en foodtruck staan nu in vehicle_identity.js, naast vehicle.js)
const src = ['vehicle.js', 'vehicle_identity.js'].map((f) => readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8')).join('\n');
const models = new Map();
for (const m of src.matchAll(/name: '(\w+)'[^}]*?len: ([\d.]+), wid: ([\d.]+)/g)) if (!models.has(m[1])) models.set(m[1], { name: m[1], len: +m[2], wid: +m[3] });
for (const n of ['hatch', 'sedan', 'wagon', 'van', 'sport', 'escort', 'police', 'tractor', 'bus', 'foodtruck']) assert.ok(models.has(n), 'model ' + n + ' gevonden in vehicle.js');
const extra = { taxi: ['sedan', { isTaxi: true }], truck: [null, { model: { name: 'truck', len: 8, wid: 2.5 } }], midibus: [null, { isBus: true, model: { name: 'midibus', len: 8.4, wid: 2.4 } }],
  ambulance: ['van', { isAmbulance: true }], cashvan: ['van', {}] };
const flags = { bike: { isBike: true }, scooter: { isScooter: true }, bus: { isBus: true }, boat: { isBoat: true } };

function make(name, o = {}) {
  const base = models.get(name) || (extra[name] && extra[name][0] && models.get(extra[name][0])) || { name, len: 4, wid: 1.8 };
  const model = (extra[name] && extra[name][1].model) || { ...base, name: extra[name] && extra[name][0] ? name : base.name };
  const v = { id: name, x: 0, y: 0, angle: 0, speed: 0, driver: null, model, ...(flags[name] || {}), ...((extra[name] && extra[name][1]) || {}), ...o };
  v.halfLen = model.len / 2; v.halfWid = model.wid / 2;
  return v;
}
const names = [...new Set([...models.keys(), ...Object.keys(extra)])].filter((n) => !['quad'].includes(n) || true);

// de oude regel (vóór 29-11): bereik 1,8 vanaf de romp en een deur binnen 1,4 m van het deurpunt
function oldCan(v, x, y) {
  if (!canEnterVehicle(v)) return false;
  const r = (v.isBike || v.isScooter ? 1.8 * 0.7 : v.isBoat ? 1.8 + 1.2 : 1.8) + Math.min(1, Math.abs(v.speed) * 0.1);
  if (distToVehicleBody(v, x, y) > r) return false;
  return !heeftInstapdeur(v) || !!deurBijSpeler(v, x, y);
}
function newCan(v, x, y) {
  const f = findEnterableVehicle(x, y, [v]);
  if (!f) return false;
  return !heeftInstapdeur(v) || !!instapDeurRuim(v, x, y);
}

let total = 0, oldDead = 0, newDead = 0;
const dead = new Map();
for (const name of names) {
  for (const angle of [0, 0.7, Math.PI / 2, 2.4]) {
    const v = make(name, { angle, x: 3, y: -2 });
    const L = v.halfLen + 3;
    for (let gx = -L; gx <= L; gx += 0.25) for (let gy = -L; gy <= L; gy += 0.25) {
      const x = v.x + gx, y = v.y + gy;
      const d = distToVehicleBody(v, x, y);
      if (d < 0.3 || d > 1.7) continue; // 0 tot 0,3 m ligt in de romp (botsing houdt de speler daar weg); verder dan 1,7 m is bewust te ver
      total++;
      if (!oldCan(v, x, y)) oldDead++;
      if (!newCan(v, x, y)) { newDead++; dead.set(name, (dead.get(name) || 0) + 1); }
    }
  }
}
console.log(`posities 0,3 tot 1,7 m van de romp: ${total}; dode zones oud ${oldDead} (${(100 * oldDead / total).toFixed(1)}%), nieuw ${newDead}`);
if (dead.size) console.log('nog dood per type:', [...dead].map(([k, n]) => `${k}=${n}`).join(' '));
assert.equal(newDead, 0, 'tot 1,7 m van de romp is elk voertuig te betreden');
assert.ok(oldDead > 0, 'de oude regel had dode zones (sanity)');

// snelheid en bestuurder
const car = (o) => make('sedan', o);
assert.ok(canEnterVehicle(car({ driver: null, speed: 9 })), 'een vrij rollend voertuig is te betreden');
assert.ok(canEnterVehicle(car({ driver: { ai: 1 }, speed: 2.5 })), 'rollend met AI-bestuurder (< 3 m/s) kan');
assert.ok(!canEnterVehicle(car({ driver: { ai: 1 }, speed: 8 })), 'rijdend verkeer laat je met rust');
assert.ok(canEnterVehicle(car({ driver: { ai: 1 }, speed: 8, parked: true })), 'geparkeerd met bestuurder kan');
assert.ok(STILL_SPEED >= 3 && ENTER_REACH >= 2.2);
// redenen in plaats van stilte
assert.equal(enterBlockReason(car({ wrecked: true })), 'Kapot');
assert.equal(enterBlockReason(car({ disabled: true })), 'Kapot');
assert.equal(enterBlockReason(car({ driver: 'mission' })), 'Bezet');
assert.equal(enterBlockReason(car({ driver: 2 })), 'Bezet');
assert.equal(enterBlockReason(car({ driver: { ai: 1 }, speed: 9 })), 'Rijdt te hard');
assert.equal(enterBlockReason(car({})), null);
const bl = findBlockedVehicle(0, 1.5, [car({ wrecked: true })]);
assert.ok(bl && bl.reason === 'Kapot', 'een wrak vlak naast je geeft de reden');
assert.equal(findBlockedVehicle(0, 9, [car({ wrecked: true })]), null);

// wie wint E: vlak naast de romp altijd het voertuig, verder weg alleen als je ernaar kijkt
assert.ok(vehicleWinsFocus(0.5, Math.PI), 'vlak naast het voertuig, ook met de rug ernaartoe');
assert.ok(vehicleWinsFocus(1.5, 0.3) && !vehicleWinsFocus(1.5, 2.5) && !vehicleWinsFocus(2.2, 0));
assert.ok(FOCUS_ADJACENT >= 0.8 && !vehicleCanTakeFocus({ isTrain: true }) && vehicleCanTakeFocus(car({})));

// het kiest het dichtstbijzijnde bruikbare voertuig (een bezet voertuig ervoor blokkeert niet)
const a = make('hatch', { id: 'a', x: 0, y: 0, driver: 'mission' }), b = make('sedan', { id: 'b', x: 0, y: 4.6 });
assert.equal(findEnterableVehicle(0, 2.3, [a, b]).id, 'b', 'het bezette voertuig telt niet mee');
console.log('boarding_zone_test: ok');
