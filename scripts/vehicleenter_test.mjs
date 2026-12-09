// #497: de instap- en vindregels die uit vehicle.js zijn getild (vehicle/enter.js): afstand tot de
// carrosserie, wie mag instappen, welk voertuig binnen bereik staat. Puur, zonder THREE of wereld.
//   node scripts/vehicleenter_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../game/js/vehicle/enter.js';

const bron = (p) => fs.readFileSync(new URL('../game/js/' + p, import.meta.url), 'utf8');
let n = 0, fails = 0;
const t = (name, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', e.message.split('\n')[0]); } };
const auto = (x, y, extra = {}) => ({ x, y, angle: 0, halfLen: 2, halfWid: 1, speed: 0, ...extra });

t('#497: de afstand tot de carrosserie is nul binnen de doos en groeit erbuiten', () => {
  const v = auto(0, 0);
  assert.equal(E.distToVehicleBody(v, 0, 0), 0, 'midden');
  assert.equal(E.distToVehicleBody(v, 1.5, 0.5), 0, 'binnen de omtrek');
  assert.ok(Math.abs(E.distToVehicleBody(v, 3, 0) - 1) < 1e-6, '1 m voor de neus');
  assert.ok(Math.abs(E.distToVehicleBody(v, 0, 1.5) - 0.5) < 1e-6, '0,5 m naast de zijkant');
});

t('#497: wie mag instappen (#436): leeg of stilstaand, geen speler, scène of missie', () => {
  assert.equal(E.canEnterVehicle(auto(0, 0)), true, 'leeg voertuig');
  assert.equal(E.canEnterVehicle(auto(0, 0, { driver: 'player' })), false, 'de speler zelf');
  assert.equal(E.canEnterVehicle(auto(0, 0, { wrecked: true })), false, 'wrak');
  assert.equal(E.canEnterVehicle(auto(0, 0, { driver: 'civil', speed: 10 })), false, 'rijdend verkeer');
  assert.equal(E.canEnterVehicle(auto(0, 0, { driver: 'civil', speed: 0.5 })), true, 'stilstaand verkeer');
  assert.equal(E.canEnterVehicle(auto(0, 0, { driver: 'civil', parked: true })), true, 'geparkeerd');
  assert.equal(E.canEnterVehicle(auto(0, 0, { driver: 3 })), false, 'medespeler');
  for (const d of ['cine', 'owner', 'mission', 'jelle', 'twins', 'moored', 'racer', 'cast']) assert.equal(E.canEnterVehicle(auto(0, 0, { driver: d })), false, d);
  assert.equal(E.canEnterVehicle(null), false);
});

t('#497: het dichtstbijzijnde instapbare voertuig binnen bereik wint', () => {
  const dicht = auto(0, 1.5), ver = auto(0, 8);
  assert.equal(E.findEnterableVehicle(0, 0, [ver, dicht]), dicht);
  assert.equal(E.findEnterableVehicle(0, 0, [ver]), null, 'te ver');
  const metBestuurder = auto(0, 1.5, { driver: 'civil', speed: 10 });
  assert.equal(E.findEnterableVehicle(0, 0, [metBestuurder]), null, 'rijdend verkeer telt niet');
  const boot = auto(0, 3, { isBoat: true });
  assert.equal(E.findEnterableVehicle(0, 0, [boot]), boot, 'een boot mag vanaf de kade (extra bereik)');
  assert.equal(E.findNearestVehicle(0, 0, [auto(0, 8), auto(0, 2)]).y, 2);
  assert.equal(E.findNearestVehicle(0, 0, [auto(0, 8)]), null, 'buiten maxDist');
});

t('#497: vehicle.js her-exporteert de namen en heeft geen tweede kopie', () => {
  const v = bron('vehicle.js');
  assert.match(v, /from '\.\/vehicle\/enter\.js'/);
  assert.match(v, /export \{ ENTER_REACH, STILL_SPEED, distToVehicleBody, canEnterVehicle, findEnterableVehicle, findBlockedVehicle, enterBlockReason, findNearestVehicle, lookAngles, facingOffBody \}/);
  assert.doesNotMatch(v, /function distToVehicleBody/);
  assert.doesNotMatch(v, /function canEnterVehicle/);
  assert.doesNotMatch(v, /function findEnterableVehicle/);
  assert.doesNotMatch(v, /function findNearestVehicle/);
  assert.ok(fs.readFileSync(new URL('../game/js/vehicle.js', import.meta.url), 'utf8').split('\n').length < 2450, 'vehicle.js blijft onder 2450 regels');
});

// Kwaliteitsronde 0.70 (S11b, #1478): in 5 van 15 pogingen pakte Y een geparkeerd busje dat dichterbij
// stond terwijl de speler naar de fiets keek. De kijkrichting telt nu mee.
t('#1478: de kijkrichting raakt de romp (0), ook schuin bij een lange bus; achter je is PI', () => {
  const bus = auto(0, 3, { halfLen: 6, halfWid: 1.2 });
  assert.equal(E.facingOffBody(bus, 0, 0, Math.PI / 2), 0, 'recht ernaar');
  assert.equal(E.facingOffBody(bus, 0, 0, Math.PI / 2 + 0.9), 0, 'schuin naar de achterkant van de bus');
  assert.ok(E.facingOffBody(bus, 0, 0, -Math.PI / 2) > Math.PI / 2, 'erachter: meer dan een kwartslag, ook al loopt de bus om je heen');
  assert.ok(E.facingOffBody(auto(0, 3), 0, 0, -Math.PI / 2) > 2.2, 'een korte auto erachter: ruim een kwartslag');
  assert.equal(E.facingOffBody(bus, 0, 3, -Math.PI / 2), 0, 'in de romp telt elke richting');
  const naast = auto(0, 2);
  const zij = E.facingOffBody(naast, 0, 0, 0); // langs de auto kijken: de hoek naar de neus
  assert.ok(zij > 0.3 && zij < 1.2, 'langs de romp kijken is een halve afwijking: ' + zij.toFixed(2));
});

t('#1478: het voertuig waar je naar kijkt wint van een dichterbij geparkeerd busje achter je', () => {
  const fiets = auto(0, 1.6, { halfLen: 0.9, halfWid: 0.3, isBike: true });
  const busje = auto(0, -1.7, { halfLen: 2.6, halfWid: 1.0, driver: 'civil', parked: true });
  assert.equal(E.findEnterableVehicle(0, 0, [busje, fiets]), busje, 'zonder kijkrichting: het dichtstbijzijnde (oud gedrag)');
  assert.equal(E.findEnterableVehicle(0, 0, [busje, fiets], E.ENTER_REACH, Math.PI / 2), fiets, 'kijkt naar de fiets');
  assert.equal(E.findEnterableVehicle(0, 0, [busje, fiets], E.ENTER_REACH, -Math.PI / 2), busje, 'kijkt naar het busje');
  // de camera kijkt naar de fiets, het lijf staat nog naar het busje: allebei telt, de fiets raakt de kijklijn
  assert.equal(E.findEnterableVehicle(0, 0, [busje, fiets], E.ENTER_REACH, [-Math.PI / 2, Math.PI / 2]).y, busje.y, 'gelijkspel: afstand beslist');
  assert.equal(E.findEnterableVehicle(0, 0, [busje, fiets], E.ENTER_REACH, [Math.PI / 2 + 0.5, Math.PI / 2]), fiets, 'lijf en camera allebei ongeveer naar de fiets');
});

t('#1478: vlak naast de romp blijft het voertuig ook als je wegkijkt (een enkel voertuig)', () => {
  const a = auto(0, 1.5);
  assert.equal(E.findEnterableVehicle(0, 0, [a], E.ENTER_REACH, -Math.PI / 2), a);
  assert.equal(E.findEnterableVehicle(0, 0, [auto(0, 8)], E.ENTER_REACH, Math.PI / 2), null, 'kijken maakt het bereik niet groter');
});

t('#1478: E, de hint en de focusregel kiezen met dezelfde kijkrichting; de markering hangt aan de hint', () => {
  const pl = bron('player.js'), pr = bron('prompts.js'), bf = bron('boardfocusrun.js');
  assert.equal((pl.match(/findEnterableVehicle\(this\.x, this\.y, this\.sameLevel\([^)]*\), ENTER_REACH, lookAngles\(this, world\)\)/g) || []).length, 2, 'tryEnterExit en interact');
  assert.equal((pr.match(/ENTER_REACH, (look|lookAngles\(p, world\))\)/g) || []).length, 2, 'hint en focus-hint');
  assert.match(bf, /ENTER_REACH, look\)/);
  assert.match(pr, /veh: v \}/, 'de hint draagt het voertuig');
  assert.match(pr, /updateEnterMarker\(/, 'de markering volgt de hint');
  const m = bron('vehicle/entermarker.js');
  assert.match(m, /export function updateEnterMarker\(scene, v, dt\)/);
  assert.doesNotMatch(m, /v\._marker/, 'de markering schrijft niets op het voertuig (saves en Samen spelen)');
  const lk = E.lookAngles({ angle: 1 }, { camYaw: 2 });
  assert.deepEqual(lk, [1, 2]);
  assert.deepEqual(E.lookAngles({ angle: NaN }, null), []);
});

console.log(`vehicleenter_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
