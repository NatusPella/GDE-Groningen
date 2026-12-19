// Samen boeren: van wie is het erf (#1476, B13). Pure routes en teksten, en de bedrading bij het erf van de bijbaan.
//   node scripts/farmyardroute_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { erfRoute, erfTekst, strookBeloning, ERF_ROUTE } from '../game/js/farmyardroute.js';
import { gastMagStarten, BIJBAAN_REGELS } from '../game/js/coopbijbaan.js';

let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL ' + naam + ': ' + e.message.split('\n')[0]); } };

t('wie het spel opende of solo speelt start het loonwerk zelf', () => {
  assert.equal(erfRoute({ rol: 'host', heeftPerceel: true }), ERF_ROUTE.START);
  assert.equal(erfRoute({}), ERF_ROUTE.START);
});
t('een gast heeft altijd een route: eigen akker, de vaste akker of meedoen', () => {
  assert.equal(erfRoute({ rol: 'gast', heeftPerceel: true }), ERF_ROUTE.EIGEN_AKKER);
  assert.equal(erfRoute({ rol: 'gast', heeftPerceel: false }), ERF_ROUTE.VASTE_AKKER);
  assert.equal(erfRoute({ rol: 'gast', heeftPerceel: true, anderDraait: true }), ERF_ROUTE.MEEDOEN);
});
t('de teksten zijn Nederlands, zijn niet leeg voor een gastroute en wijzen een weg (geen dood spoor)', () => {
  for (const r of [ERF_ROUTE.EIGEN_AKKER, ERF_ROUTE.VASTE_AKKER, ERF_ROUTE.MEEDOEN]) {
    const s = erfTekst(r);
    assert.ok(s.length > 20 && !/undefined|NaN|\{|\}/.test(s), r);
    assert.match(s, /E|J/, 'zegt welke toets');
    assert.match(s, /akker|meedoen|Doe mee/i);
  }
  assert.equal(erfTekst(ERF_ROUTE.START), '');
  assert.match(erfTekst(ERF_ROUTE.VASTE_AKKER), /Hoogkerk/);
});
t('de oogst blijft van de eigenaar, de werker krijgt loon als nieuw geld en zijn eigen punten', () => {
  assert.deepEqual(strookBeloning({ eigenaarSlot: 0, werkerSlot: 2 }), { oogstNaar: 0, loonNaar: 2, loonUitEigenaar: false, puntenNaar: 2 });
  assert.equal(strookBeloning({ eigenaarSlot: 1, werkerSlot: 1 }).loonNaar, null, 'op je eigen erf geen loon van jezelf');
});
t('de boerderijbaan blijft voor een gast niet zelf te starten (de trekker staat in de wereld van de eigenaar); meedoen kan wel', () => {
  assert.equal(gastMagStarten('boerderij'), false);
  assert.equal(BIJBAAN_REGELS.boerderij.actie, true);
});
t('coopbijbaan geeft bij het erf de eigen route in plaats van alleen "start wie het spel opende"', () => {
  const src = fs.readFileSync(new URL('../game/js/coopbijbaan.js', import.meta.url), 'utf8');
  assert.match(src, /spot\.id === 'boerderij'\) boerderijErfMelding\(world/);
  assert.match(src, /import\('\.\/boerderijlive\.js'\)/);
  const gast = fs.readFileSync(new URL('../game/js/boerderijgast.js', import.meta.url), 'utf8');
  assert.match(gast, /interact: \(w\) => start\(w\)/, 'de eigen akker blijft de gastroute (Boerenwerk)');
});

console.log(fails ? `farmyardroute_test: ${fails} FOUT` : `farmyardroute_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
