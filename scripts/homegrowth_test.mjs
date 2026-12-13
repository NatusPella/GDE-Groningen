// Thuis groeit mee (#1372): de vier thuisstanden uit het verhaal (game/js/homegrowth.js).
//   node scripts/homegrowth_test.mjs
import assert from 'node:assert/strict';
import { STEPS } from '../game/js/storyarc.js';
import { homeGrowth, GROWTH_STEPS, GROWTH_ITEMS, GROWTH_STAGES } from '../game/js/homegrowth.js';

let n = 0, fails = 0;
const pend = [];
const faal = (naam, e) => { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.message).split('\n').slice(0, 4).join('\n  ')); };
const t = (naam, fn) => { n++; try { const r = fn(); if (r && r.then) pend.push(r.catch((e) => faal(naam, e))); } catch (e) { faal(naam, e); } };
const upTo = (id) => ({ done: STEPS.slice(0, STEPS.findIndex((s) => s.id === id) + 1).map((s) => s.id), completed: [] });

t('elke drempelstap en elk voorwerp-stap bestaat in het verhaal', () => {
  for (const id of Object.values(GROWTH_STEPS)) assert.ok(STEPS.some((s) => s.id === id), id);
  for (const it of GROWTH_ITEMS) { assert.ok(STEPS.some((s) => s.id === it.na), it.id + ' -> ' + it.na); assert.ok(GROWTH_STAGES.includes(it.stand), it.id); assert.ok(it.tekst.length > 10); }
});
t('een lege of vreemde stand is het kale eerste huis (save-migratie)', () => {
  for (const s of [null, undefined, {}, { done: 'x' }, { done: [], completed: null }]) {
    const g = homeGrowth(s);
    assert.equal(g.stand, 'kaal'); assert.equal(g.tweedeHuis, false); assert.equal(g.voorwerpen.length, 0); assert.equal(g.eersteHuisBezoekbaar, true);
  }
});
t('de flat wordt opgeknapt na het werkbewijs en niet eerder', () => {
  assert.equal(homeGrowth(upTo('M02')).stand, 'kaal');
  const g = homeGrowth(upTo('M03'));
  assert.equal(g.stand, 'opgeknapt');
  assert.ok(g.voorwerpen.some((v) => v.id === 'verf') && g.voorwerpen.some((v) => v.id === 'kast'));
});
t('een voorwerp verschijnt pas na de scène die het inleidt', () => {
  const metFoto = homeGrowth(upTo('M03')).voorwerpen.some((v) => v.id === 'foto-beppe');
  const n3 = STEPS.findIndex((s) => s.id === 'N3'), m03 = STEPS.findIndex((s) => s.id === 'M03');
  assert.equal(metFoto, n3 <= m03, 'de foto van Beppe hangt er alleen als N3 voor M03 ligt');
  assert.ok(homeGrowth(upTo('A1')).voorwerpen.some((v) => v.id === 'foto-beppe'));
});
t('de hoeve is een tweede huis, geen vervanger', () => {
  const g = homeGrowth(upTo('A1'));
  assert.equal(g.tweedeHuis, true); assert.equal(g.stand, 'opgeknapt'); assert.equal(g.eersteHuisBezoekbaar, true);
});
t('het museum komt bij het slot', () => {
  const g = homeGrowth(upTo('F5'));
  assert.equal(g.stand, 'museum');
  assert.ok(g.voorwerpen.some((v) => v.id === 'stille-plek'));
});
t('een overgeslagen stap (completed) telt als bereikt', () => {
  const k = STEPS.findIndex((s) => s.id === 'M03');
  assert.equal(homeGrowth({ done: [], completed: [k] }).stand, 'opgeknapt');
});
t('de stand daalt nooit als er een stap bijkomt', () => {
  let vorige = -1;
  for (const s of STEPS) { const i = GROWTH_STAGES.indexOf(homeGrowth(upTo(s.id)).stand); assert.ok(i >= vorige, s.id); vorige = i; }
});

t('elk voorwerp met een model staat op een plek met bekende assets en binnen de flat', async () => {
  const { GROWTH_PLACEMENT, growthDressing } = await import('../game/js/homegrowth.js');
  const { FLAT_DRESSING } = await import('../game/js/akte1sets.js');
  const bekend = new Set(FLAT_DRESSING.map((e) => e.id));
  for (const [id, lijst] of Object.entries(GROWTH_PLACEMENT)) {
    assert.ok(GROWTH_ITEMS.some((x) => x.id === id), id + ' is een voorwerp');
    for (const e of lijst) { assert.ok(bekend.has(e.id), id + ': onbekend model ' + e.id); assert.ok(e.u >= 0 && e.u <= 6 && e.v >= 0 && e.v <= 6, id + ': buiten de flat'); }
  }
  const g = growthDressing(homeGrowth(upTo('F5')));
  assert.ok(g.items.length >= 6 && g.weg.has('dozen'));
  assert.equal(growthDressing(homeGrowth(null)).weg.size, 0);
  assert.equal(growthDressing(homeGrowth(null)).items.length, 0);
});
t('de verhuisdozen verdwijnen via vervangt, en alleen die', async () => {
  const { FLAT_DRESSING } = await import('../game/js/akte1sets.js');
  assert.deepEqual(FLAT_DRESSING.filter((e) => e.vervangt === 'dozen').map((e) => e.id), ['verhuisdozen']);
});

await Promise.all(pend);
console.log(`homegrowth_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
