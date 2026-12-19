// De gastlijst (#1652): wie een systeem aan of uit de gastlus haalt, doet dat bewust (basislijn bijwerken).
// Sinds stap 2 komt de lijst uit het systeemregister (framesystems.js); main.js loopt erover met runLoop.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { leesLijst, staatInGastlijst, ongekoppeld, BASIS_PAD, MAIN_PAD } from './gastlijst.mjs';
import { checkRegistry, systemNames, allSystems } from '../../game/js/systemregistry.js';

let ok = 0;
const t = (naam, f) => { f(); ok++; console.log('  ok ' + naam); };
const nu = leesLijst();
const basis = JSON.parse(fs.readFileSync(BASIS_PAD, 'utf8'));
const main = fs.readFileSync(MAIN_PAD, 'utf8');

t('de gastlijst van het register is gelijk aan de basislijn, in dezelfde volgorde (zo niet: node scripts/coop/gastlijst.mjs --schrijf)', () => {
  assert.deepEqual(nu, basis);
});
t('de vaste systemen staan erin: de host-gegevens, het eigen lichaam, de radio, het weer, de garages en de bussen', () => {
  for (const n of ['syncHostEntities', 'syncExtra', 'updateGastLokaal', 'updateRadio', 'updateWeather', 'updateGarages', 'busHalteKind.tick', 'updateStationLife']) assert.ok(staatInGastlijst(n, nu), n);
});
t('wat alleen de host draait staat er niet in (verkeer, politie, opdrachten)', () => {
  for (const n of ['updateCars', 'updateMissions', 'updateMuggings', 'updateFlitspaal']) assert.ok(!staatInGastlijst(n, nu), n);
});
t('de volgorde: eerst het eigen lichaam (updateGastLokaal), pas daarna de wereld van de gastheer (weer, garages, stations)', () => {
  const l = nu.updateGameplay;
  assert.equal(l[0], 'updateGastLokaal');
  assert.ok(l.indexOf('updateWeather') < l.indexOf('updateGarages') && l.indexOf('updateGarages') < l.indexOf('updateStationLife'));
});
t('elke afhankelijkheid (after) draait eerder in dezelfde lus en modus', () => {
  assert.deepEqual(checkRegistry(), []);
});
t('main.js koppelt elk geregistreerd systeem en loopt over het register in frameBody en updateGameplay', () => {
  assert.deepEqual(ongekoppeld(main), []);
  assert.match(main, /runLoop\('frame', world\.coopRole === 'client' \? 'guest' : \(world\.coopNet \? 'host' : 'solo'\), world, dt, fg\)/);
  assert.match(main, /world\.coopRole === 'client' && world\.coopNet && world\.coopNet\.joined\) \{ runLoop\('gameplay', 'guest', world, dt, fg\); return; \}/);
  assert.ok(!/\{ fg\('syncHostEntities'/.test(main), 'geen tweede, handgeschreven gastlijst meer');
});
t('host en solo ruimen in frameBody op wat een gastsessie achterliet', () => {
  assert.deepEqual(systemNames('frame', 'host'), ['clearHostEntities', 'clearExtra', 'clearSirenUnits']);
  assert.deepEqual(systemNames('frame', 'solo'), systemNames('frame', 'host'));
});
t('elk systeem in frameBody loopt via de frameguard (P28: een fout legt het beeld niet stil)', () => {
  assert.deepEqual(allSystems().filter((s) => s.loop === 'frame' && s.errors !== 'guard').map((s) => s.name), []);
});
console.log(`gastlijst_test: ${ok}/${ok} ok`);
