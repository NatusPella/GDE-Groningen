// Hostwissel en wegvallen: tijden, meldingen, geen verlies, terugkeer (#1474). Pure laag, geen netwerk.
//   node scripts/multiplayerhandovertiming_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { STILTE_S, BEURT_S, EERSTE_EXTRA_S, rangschik, beurtOp } from '../game/js/coophostwissel.js';
import { failoverBegroting, beurtBij, resterend, beurtWisselTekst, wachtRegel, voortgangVerlies, dubbeleBeloning, terugkeerPlan, beurtDuur } from '../game/js/multiplayerhandovertiming.js';

let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL ' + naam + ': ' + e.message.split('\n')[0]); } };
const rang = (...slots) => slots.map((slot) => ({ slot }));

t('de begroting: eerst de stilte, dan de beurten achter elkaar, de eerste opvolger met extra tijd', () => {
  const b = failoverBegroting(rang(2, 3, 1));
  assert.equal(b.stilte, STILTE_S);
  assert.deepEqual(b.beurten.map((x) => [x.slot, x.van, x.tot]), [[2, 12, 12 + 45], [3, 57, 87], [1, 87, 117]]);
  assert.equal(b.eerste, STILTE_S + BEURT_S + EERSTE_EXTRA_S);
  assert.equal(b.totaal, 117);
  assert.equal(beurtDuur(0), 45); assert.equal(beurtDuur(5), BEURT_S);
});
t('zonder opvolgers of met rommel is de begroting leeg maar geldig', () => {
  for (const x of [[], null, undefined, 'x']) { const b = failoverBegroting(x); assert.equal(b.beurten.length, 0); assert.equal(b.totaal, STILTE_S); assert.equal(resterend(b, 3), null); }
});
t('hooguit acht opvolgers (MAX_RANG)', () => assert.equal(failoverBegroting(rang(1, 2, 3, 4, 5, 6, 7, 8, 9, 10)).beurten.length, 8));
t('de beurt volgt de tijd: stilte, eerste, tweede, voorbij', () => {
  const b = failoverBegroting(rang(2, 3));
  assert.equal(beurtBij(b, 0), -1); assert.equal(beurtBij(b, 11.9), -1);
  assert.equal(beurtBij(b, 12), 0); assert.equal(beurtBij(b, 56.9), 0);
  assert.equal(beurtBij(b, 57), 1); assert.equal(beurtBij(b, 86.9), 1);
  assert.equal(beurtBij(b, 87), 2);
});
t('de begroting is gelijk aan wat valTik doet: beurtOp met dezelfde lijst geeft dezelfde beurt op elk moment', () => {
  const b = failoverBegroting(rang(2, 3, 4));
  const lijst = b.beurten.map((x) => ({ duur: x.duur }));
  for (let s = 0; s < 150; s += 0.5) { const i = beurtBij(b, s); if (i >= 0) assert.equal(i, beurtOp(lijst, s - STILTE_S)); }
});
t('het resterende woord is hooguit en rond af op vijf', () => {
  const b = failoverBegroting(rang(2, 3));
  assert.equal(resterend(b, 0), 60); // tot het einde van de eerste beurt: 57 -> 60
  assert.equal(resterend(b, 50), 10);
  assert.equal(resterend(b, 56.9), 5);
  assert.equal(resterend(b, 60), 30);
  assert.equal(resterend(b, 200), null);
  assert.equal(resterend(b, -1), null);
});
t('de teksten zijn Nederlands, noemen wie het wordt en geven geen nauwkeurigheid die er niet is', () => {
  assert.equal(wachtRegel({ naam: 'Tessa', hooguit: 30 }), 'Tessa neemt het spel over. Nog hooguit 30 seconden.');
  assert.equal(wachtRegel({ ik: true }), 'Jij neemt het spel over.');
  assert.match(beurtWisselTekst({ naam: 'Wout', beurt: 1, totaal: 3 }), /Wout neemt het nu over \(opvolger 2 van 3\)/);
  assert.match(beurtWisselTekst({ ik: true, beurt: 2, totaal: 3 }), /Jij neemt het nu over/);
  for (const s of [wachtRegel({}), beurtWisselTekst({}), terugkeerPlan({ wasHost: true, nieuweHost: 'Tessa' }).tekst]) assert.ok(!/[{}]|undefined|NaN/.test(s), s);
});
t('niemand verliest iets: gelijke of grotere voortgang geeft geen verlies', () => {
  const voor = { Tammo: { geld: 500, missies: ['M01', 'M02'], prestaties: ['a'], beloningen: ['b1'] }, Tessa: { geld: 120, missies: ['M01'], prestaties: [], beloningen: [] } };
  const na = { Tammo: { geld: 530, missies: ['M01', 'M02', 'M03'], prestaties: ['a'], beloningen: ['b1', 'b2'] }, Tessa: { geld: 120, missies: ['M01'], prestaties: [], beloningen: [] } };
  assert.deepEqual(voortgangVerlies(voor, na), []);
});
t('verlies wordt gezien: geld, een missie, een speler die ontbreekt; een bewuste koop mag', () => {
  const voor = { Tammo: { geld: 500, missies: ['M01', 'M02'] }, Tessa: { geld: 120, beloningen: ['x'] } };
  const na = { Tammo: { geld: 400, missies: ['M01'] } };
  const v = voortgangVerlies(voor, na);
  assert.equal(v.length, 3, v.join('|'));
  assert.ok(v.some((x) => /Tammo: 100 geld kwijt/.test(x)) && v.some((x) => /missie M02 kwijt/.test(x)) && v.some((x) => /Tessa: de voortgang ontbreekt/.test(x)));
  assert.deepEqual(voortgangVerlies({ Tammo: { geld: 500 } }, { Tammo: { geld: 400 } }, { geld: { Tammo: 100 } }), [], 'een koop van 100 tijdens de wissel is geen verlies');
});
t('een beloning staat hooguit een keer per speler', () => {
  assert.deepEqual(dubbeleBeloning({ Tammo: { beloningen: ['a', 'b'] } }), []);
  assert.equal(dubbeleBeloning({ Tammo: { beloningen: ['a', 'a'] } }).length, 1);
});
t('terugkeer: altijd gast bij de nieuwe host, nooit een tweede host; zonder iemand het eigen spel', () => {
  const a = terugkeerPlan({ wasHost: true, nieuweHost: 'Tessa' });
  assert.equal(a.rol, 'gast'); assert.match(a.tekst, /Tessa heeft het spel nu/); assert.match(a.tekst, /eigen geld en voortgang/);
  assert.equal(terugkeerPlan({ nieuweHost: 'Wout' }).rol, 'gast');
  assert.equal(terugkeerPlan({ wasHost: true }).rol, 'eigen');
});
t('rangschik blijft de bron van de volgorde: de begroting volgt de lijst zoals de gasten hem delen', () => {
  const lijst = rangschik([{ slot: 3, ping: 40, sinds: 10, kamer: 'k3' }, { slot: 2, ping: 30, sinds: 200, kamer: 'k2' }]);
  assert.deepEqual(failoverBegroting(lijst).beurten.map((x) => x.slot), [2, 3]);
});
t('valTik meldt de wissel van beurt en de net-module gebruikt de gedeelde constante', () => {
  const net = fs.readFileSync(new URL('../game/js/coophostwisselnet.js', import.meta.url), 'utf8');
  assert.match(net, /beurtWisselTekst\(\{ naam: v\.namen\(kand\.slot\)/);
  assert.ok(!/^const EERSTE_EXTRA_S/m.test(net), 'EERSTE_EXTRA_S staat op een plek (coophostwissel.js)');
});

console.log(fails ? `multiplayerhandovertiming_test: ${fails} FOUT` : `multiplayerhandovertiming_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
