// #1316: 49 soorten straatgebeurtenissen en de planner per tijd, plek, weer en weekdag (streetevents.js).
//   node scripts/streetevents_planner_test.mjs
import assert from 'node:assert/strict';
import { EVENT_KINDS, EVENT_IDS, EVENT_LINES, eligibleKinds, pickKind, layout, simulateCount } from '../game/js/streetevents.js';

let n = 0;
const t = (naam, fn) => { fn(); n++; console.log('ok  ' + naam); };
const ctx = (o = {}) => ({ hour: 14, wet: 0, weekend: false, inCity: true, gebied: 'stad', ...o });
const rng = (s) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;

t('er zijn ruim 40 soorten, allemaal met een Nederlandse naam en uren, duur en gewicht', () => {
  assert.ok(EVENT_IDS.length >= 44, String(EVENT_IDS.length));
  for (const id of EVENT_IDS) {
    const k = EVENT_KINDS[id];
    assert.ok(k.nl && /[a-z]/i.test(k.nl), id);
    assert.ok(k.uren.length === 2 && k.duur[0] > 0 && k.duur[1] >= k.duur[0] && k.gewicht > 0, id);
    assert.ok(['stoep', 'plein', 'park', 'auto', 'fietsenrek', 'bezienswaardigheid'].includes(k.plek), id + ' plek ' + k.plek);
  }
});
t('elke rol van de nieuwe soorten heeft eigen regels, zonder echte merken of namen', () => {
  const nieuw = ['schuilen', 'regenfietsers', 'plasmeters', 'krantenlezer', 'bakfietsouders', 'verhuizers', 'straatquiz', 'fotoshoot', 'bruiloftsfoto', 'fietsruzie', 'eendenvoerders', 'schaakspelers', 'yogagroepje', 'autowasser', 'busstop', 'avondwandelaars', 'fietstoeristen'];
  for (const id of nieuw) {
    assert.ok(EVENT_KINDS[id], id);
    for (const r of EVENT_KINDS[id].rollen) assert.ok(EVENT_LINES[id] && EVENT_LINES[id][r.rol] && EVENT_LINES[id][r.rol].length >= 1, `${id}:${r.rol}`);
  }
  const tekst = JSON.stringify(EVENT_LINES).toLowerCase();
  for (const merk of ['google', 'coca', 'albert heijn', 'jumbo', 'ajax', 'fc groningen', 'sneeuw', 'winter', 'ijs op']) assert.ok(!tekst.includes(merk), merk);
});
t('regenscènes alleen bij regen, droge scènes niet', () => {
  assert.ok(eligibleKinds(ctx({ wet: 0 })).every((id) => !EVENT_KINDS[id].regen));
  const nat = eligibleKinds(ctx({ wet: 0.6 }));
  assert.ok(nat.includes('schuilen') && nat.includes('regenfietsers'));
  assert.ok(nat.every((id) => !EVENT_KINDS[id].droog));
});
t('weekendscènes alleen op zaterdag en zondag', () => {
  assert.ok(!eligibleKinds(ctx({ weekend: false })).includes('verhuizers'));
  assert.ok(eligibleKinds(ctx({ weekend: true })).includes('verhuizers'));
  assert.ok(!eligibleKinds(ctx({ weekend: false })).includes('bruiloftsfoto'));
});
t('de planner volgt de tijd: yoga vroeg, avondwandelaars laat, niets van beide midden in de nacht', () => {
  assert.ok(eligibleKinds(ctx({ hour: 7.5 })).includes('yogagroepje'));
  assert.ok(!eligibleKinds(ctx({ hour: 14 })).includes('yogagroepje'));
  assert.ok(eligibleKinds(ctx({ hour: 21 })).includes('avondwandelaars'));
  const nacht = eligibleKinds(ctx({ hour: 3 }));
  assert.ok(!nacht.includes('yogagroepje') && !nacht.includes('avondwandelaars'));
});
t('de planner volgt de plek: zonder park geen parkscènes, zonder gebouwen geen bezienswaardigheden', () => {
  const zonder = eligibleKinds(ctx({ has: { park: false, bezienswaardigheid: false } }));
  for (const id of zonder) assert.ok(!['park', 'bezienswaardigheid'].includes(EVENT_KINDS[id].plek), id);
  assert.ok(eligibleKinds(ctx({ has: { park: true } })).includes('schaakspelers'));
});
t('buiten de stad geen centrumscènes en een gebiedsscène alleen in zijn gebied', () => {
  const dorp = eligibleKinds(ctx({ inCity: false, gebied: 'veen' }));
  assert.ok(!dorp.includes('straatquiz') && dorp.includes('brugwachters') && !dorp.includes('wadgids'));
});
t('de keuze is gewogen en bereikt veel soorten over een lange tijd', () => {
  const r = rng(5), gezien = new Set();
  for (let i = 0; i < 4000; i++) {
    const h = 6 + (i % 18), wet = i % 5 === 0 ? 0.7 : 0, weekend = i % 7 > 4;
    const id = pickKind(ctx({ hour: h, wet, weekend }), r());
    if (id) gezien.add(id);
  }
  assert.ok(gezien.size >= 30, 'verschillende soorten gezien: ' + gezien.size);
});
t('een uur vrij spelen blijft zeldzaam: drie tot vijf scènes gemiddeld, ook met meer soorten', () => {
  let som = 0; const N = 300, r = rng(99);
  for (let i = 0; i < N; i++) som += simulateCount(3600, r);
  const gem = som / N;
  assert.ok(gem >= 3 && gem <= 5.2, 'gemiddeld ' + gem.toFixed(2));
});
t('de opstelling van een nieuwe soort heeft alle verplichte rollen en geen twee figuren op één plek', () => {
  for (const id of EVENT_IDS) {
    const lay = layout(id, 100, 100, 0.7, EVENT_KINDS[id].rollen.map(() => 0));
    assert.ok(lay.rollen.length >= 1, id);
    for (let i = 0; i < lay.rollen.length; i++) for (let j = i + 1; j < lay.rollen.length; j++) {
      assert.ok(Math.hypot(lay.rollen[i].x - lay.rollen[j].x, lay.rollen[i].y - lay.rollen[j].y) > 0.5, `${id}: ${i} en ${j} staan op elkaar`);
    }
  }
});
console.log(`streetevents_planner: alle ${n} checks groen`);
