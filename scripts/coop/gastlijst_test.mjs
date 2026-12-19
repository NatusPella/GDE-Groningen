// De gastlijst van main.js (#1652): wie een systeem aan of uit de gastlus haalt, doet dat bewust (basislijn bijwerken).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { leesLijst, staatInGastlijst, BASIS_PAD } from './gastlijst.mjs';

let ok = 0;
const t = (naam, f) => { f(); ok++; console.log('  ok ' + naam); };
const nu = leesLijst();
const basis = JSON.parse(fs.readFileSync(BASIS_PAD, 'utf8'));

t('de gastlijst in main.js is gelijk aan de basislijn, in dezelfde volgorde (zo niet: node scripts/coop/gastlijst.mjs --schrijf)', () => {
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
console.log(`gastlijst_test: ${ok}/${ok} ok`);
