// #812: de pure Kiekdoar-regels — welke gebeurtenis wordt een kop, welke tekst hoort erbij en
// welke opname bestaat er? sikkomfeed.js doet alleen de cooldowns en de telefoonmelding.
//   node scripts/kiekdoarregels_test.mjs
import assert from 'node:assert/strict';
import { soortVan, kopVoor, audioSleutel, KOPPEN, MIN_SNELHEID_KMU } from '../game/js/kiekdoarregels.js';

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };

const base = { wanted: 0, topSpeed: 0, wrecked: 0, copKills: 0, pedKills: 0, kills: 0, missionsDone: 0, heistsDone: 0, racesWon: 0 };

t('een nieuwe ster is nog steeds de eerste kop', () => {
  assert.equal(soortVan(base, { ...base, wanted: 1 }), 'wanted');
  assert.equal(soortVan({ ...base, wanted: 2 }, { ...base, wanted: 3 }), 'wanted');
});

t('ontsnappen na minstens twee sterren is nieuws, een ster die dooft niet', () => {
  assert.equal(soortVan({ ...base, wanted: 2 }, base), 'escape');
  assert.equal(soortVan({ ...base, wanted: 5 }, base), 'escape');
  assert.equal(soortVan({ ...base, wanted: 1 }, base), null, 'één ster is geen achtervolging');
});

t('een nieuw topsnelheidsrecord boven de drempel is nieuws', () => {
  assert.equal(soortVan({ ...base, topSpeed: MIN_SNELHEID_KMU - 1 }, { ...base, topSpeed: MIN_SNELHEID_KMU }), 'speed');
  assert.equal(soortVan({ ...base, topSpeed: 90 }, { ...base, topSpeed: 99 }), null, 'onder de drempel');
  assert.equal(soortVan({ ...base, topSpeed: 120 }, { ...base, topSpeed: 110 }), null, 'geen nieuw record');
});

t('ontsnappen gaat vóór schade in dezelfde tik', () => {
  const prev = { ...base, wanted: 3, wrecked: 1 };
  assert.equal(soortVan(prev, { ...base, wrecked: 2 }), 'escape');
});

t('een overval en een racewinst zijn ook nieuws (#818)', () => {
  assert.equal(soortVan(base, { ...base, heistsDone: 1 }), 'heist');
  assert.equal(soortVan(base, { ...base, racesWon: 1 }), 'race');
  // de overval gaat vóór de race en vóór schade; de race gaat vóór schade
  assert.equal(soortVan(base, { ...base, heistsDone: 1, racesWon: 1, wrecked: 1 }), 'heist');
  assert.equal(soortVan(base, { ...base, racesWon: 1, wrecked: 1 }), 'race');
  const kop = kopVoor('race', 0, () => 0);
  assert.ok(kop && kop.tekst.startsWith('KIEKDOAR:'));
});

t('de oude soorten blijven werken, in dezelfde volgorde', () => {
  assert.equal(soortVan(base, { ...base, wrecked: 1 }), 'wrecked');
  assert.equal(soortVan({ ...base, wrecked: 1 }, { ...base, wrecked: 1, copKills: 1 }), 'copkill');
  assert.equal(soortVan({ ...base, copKills: 1 }, { ...base, copKills: 1, pedKills: 1 }), 'pedkill');
  assert.equal(soortVan({ ...base, pedKills: 1 }, { ...base, pedKills: 1, kills: 1 }), 'kill');
  assert.equal(soortVan({ ...base, kills: 1 }, { ...base, kills: 1, missionsDone: 1 }), 'mission');
  assert.equal(soortVan(base, { ...base }), null);
  assert.equal(soortVan(null, base), null);
});

t('een snelheidskop noemt het aantal km/u', () => {
  const kop = kopVoor('speed', 142, () => 0);
  assert.equal(kop.tekst, 'KIEKDOAR: hardrijder gespot op de ringweg, 142 km/u');
  assert.equal(kop.index, 0);
  assert.equal(kopVoor('speed', 121.4, () => 0.999).tekst.includes('121 km/u'), true);
});

t('elke soort heeft minstens één regel en een onbekende soort geeft niets', () => {
  for (const [soort, lijst] of Object.entries(KOPPEN)) assert.ok(lijst.length >= 1, `${soort} heeft een kop`);
  assert.equal(kopVoor('onbekend', 0), null);
  assert.equal(KOPPEN.escape.length, 2);
  assert.equal(KOPPEN.heist.length, 2);
  assert.equal(KOPPEN.race.length, 2);
});

t('alleen de bestaande koppen hebben een gesproken variant', () => {
  assert.equal(audioSleutel('wanted', 1), 'wanted_up_2');
  assert.equal(audioSleutel('wrecked', 0), 'wrecked_up_1');
  assert.equal(audioSleutel('mission', 2), 'mission_up');
  assert.equal(audioSleutel('escape', 0), null);
  assert.equal(audioSleutel('speed', 0), null);
  assert.equal(audioSleutel('heist', 0), null);
  assert.equal(audioSleutel('race', 0), null);
});

console.log(`kiekdoarregels_test: ${n}/${n} ok`);
