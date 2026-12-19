import assert from 'node:assert/strict';
import { profielVoorWijk, winkelProfielen, stukkenInStijl, pastBijPlek, plekCompliment, PAST_STUKKEN, COMPLIMENT_KANS } from '../game/js/plekkleding.js';
import { wijkNamen } from '../game/js/wijkstem.js';
import { PROFILES, ITEMS } from '../game/js/clothingdata.js';
import { shopProfiles, shopStock } from '../game/js/clothing.js';
let n = 0; const ok = (t, f) => { f(); n++; console.log('ok', t); };
ok('elke wijk met een stem heeft een geldige stijl', () => { for (const w of wijkNamen()) { const p = profielVoorWijk(w); assert.ok(p && PROFILES[p], `${w}: ${p}`); } assert.equal(profielVoorWijk('Nergens'), null); assert.equal(profielVoorWijk(null), null); });
ok('winkelprofielen: de stijl van de wijk vooraan, anders de eigen afdelingen', () => {
  assert.deepEqual(winkelProfielen(['sport', 'chic'], 'Professorenbuurt'), ['chic', 'sport']);
  assert.deepEqual(winkelProfielen(['chic', 'sport'], 'Professorenbuurt'), ['chic', 'sport']);
  assert.deepEqual(winkelProfielen(['werk'], 'Zuiderpark'), ['sport']);
  assert.deepEqual(winkelProfielen(['werk', 'feest'], null), ['werk', 'feest']); assert.deepEqual(winkelProfielen(['werk'], 'Nergens'), ['werk']); assert.deepEqual(winkelProfielen(null, 'Zuiderpark'), ['sport']);
  assert.equal(winkelProfielen(['strand', 'sport'], 'Westerhaven')[0], 'strand');
});
ok('clothing.js: zonder wijk precies het oude aanbod, met wijk een aanbod uit de stijl van de wijk', () => {
  const oud = shopProfiles('Kledingzaak|10,20'); assert.deepEqual(shopProfiles('Kledingzaak|10,20', null), oud);
  const nieuw = shopProfiles('Kledingzaak|10,20', 'Zuiderpark'); assert.equal(nieuw[0], 'sport');
  const stock = shopStock('Kledingzaak|10,20', 3, undefined, 'Zuiderpark');
  assert.ok(stock.length > 0);
  const inSport = stock.filter((p) => ITEMS.find((i) => i.id === p.split('.')[0]).profiles.includes('sport')).length;
  assert.ok(inSport / stock.length > 0.5, 'het meeste is sport: ' + inSport + '/' + stock.length);
  assert.deepEqual(shopStock('Kledingzaak|10,20', 3), shopStock('Kledingzaak|10,20', 3, undefined, null), 'zonder wijk onveranderd');
});
ok('past bij de plek: genoeg stukken in de stijl, hair en body tellen niet', () => {
  const sport = ITEMS.filter((i) => i.profiles.includes('sport') && !i.npc);
  const worn = { top: `${sport.find((i) => i.slot === 'top').id}.${sport.find((i) => i.slot === 'top').colors[0]}`, shoes: `${sport.find((i) => i.slot === 'shoes').id}.${sport.find((i) => i.slot === 'shoes').colors[0]}`, hair: 'x', body: 'gemiddeld' };
  assert.ok(stukkenInStijl(worn, 'Zuiderpark') >= PAST_STUKKEN); assert.ok(pastBijPlek(worn, 'Zuiderpark'));
  assert.equal(pastBijPlek({ hair: 'a', body: 'b' }, 'Zuiderpark'), false); assert.equal(pastBijPlek(worn, 'Nergens'), false); assert.equal(pastBijPlek(null, 'Zuiderpark'), false);
  assert.match(plekCompliment(worn, 'Zuiderpark', 0), /Sportief/); assert.equal(plekCompliment(worn, 'Zuiderpark', COMPLIMENT_KANS), ''); assert.equal(plekCompliment({}, 'Zuiderpark', 0), '');
});
console.log(n + ' tests ok');
