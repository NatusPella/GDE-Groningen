// Economie per geldbron (S1 kwaliteitsronde 0.70, #1475): elke bron in euro per uur tegen één norm (scripts/lib/economiesim.mjs NORM).
// Actief werk 1.500-2.500 per uur, een herhaalbare bron hoogstens 3.000, een bijbaan minstens 800, passief hoogstens de helft van actief;
// geen bron betaalt voor niets doen; wat per speldag begrensd is, telt echt per speldag. Puur: geen wereld, geen opslag.
//   node scripts/economie_bronnen_test.mjs          (met --tabel: de tabel per bron)
import assert from 'node:assert/strict';
import * as S from './lib/economiesim.mjs';
import * as E from '../game/js/economy.js';
import { createLedger, quotumNeem, quotumVandaag, syncLedger, ledgerSave, ledgerLoad } from '../game/js/finance.js';

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + e.message.split('\n')[0]); } };
const euro = (v) => '€' + Math.round(v).toLocaleString('nl-NL');
const uur = Object.fromEntries(Object.entries(S.BRON_NORM).map(([id, b]) => [id, S.bronPerUur(b)]));

if (process.argv.includes('--tabel')) {
  for (const [id, b] of Object.entries(S.BRON_NORM)) console.log(`${b.soort.padEnd(9)} ${id.padEnd(14)} ${euro(uur[id]).padStart(9)} per uur  (${b.naam}; ${b.bron})`);
}

t('de sim kent elke bron uit de kwaliteitsronde: carbid, Kroketkoning, Fjord, geldwagen, revanches en de heler', () => {
  for (const id of ['carbid', 'kroketkoning', 'fjord', 'fjordpassief', 'geldwagen', 'revanche', 'heler', 'kantoor', 'snackbar', 'cabaret', 'boa', 'hogelandrit', 'vluchtdienst', 'kart', 'regatta', 'skate', 'waterski', 'bezit']) {
    assert.ok(S.BRON_NORM[id], `${id} mist in BRON_NORM`);
    assert.ok(Number.isFinite(uur[id]), `${id}: geen bedrag per uur`);
  }
});

t('plafond: geen herhaalbare bron betaalt meer dan €3.000 per uur bij goed spel', () => {
  const te = Object.entries(uur).filter(([id]) => S.BRON_NORM[id].soort !== 'passief').filter(([id, v]) => v > (S.BRON_NORM[id].plafond || S.NORM.plafond));
  assert.deepEqual(te.map(([id, v]) => `${id} ${euro(v)}`), []);
});

t('een bron met een eigen plafond heeft er een reden bij en blijft binnen 20 procent boven de norm (besluit 15)', () => {
  for (const [id, b] of Object.entries(S.BRON_NORM)) if (b.plafond) { assert.ok(b.plafondReden, `${id}: reden ontbreekt`); assert.ok(b.plafond <= S.NORM.plafond * 1.2, `${id}: plafond te hoog`); }
});

t('de banen met een keuzepaneel en de vluchtdienst liggen in de norm voor actief werk (€1.500-2.500 per uur)', () => {
  const buiten = ['kantoor', 'snackbar', 'cabaret', 'boa', 'vluchtdienst'].filter((id) => !(uur[id] >= S.NORM.actief[0] && uur[id] <= S.NORM.actief[1]));
  assert.deepEqual(buiten.map((id) => `${id} ${euro(uur[id])}`), []);
});

t('ondergrens: elke bijbaan levert minstens €800 per uur', () => {
  for (const [id, b] of Object.entries(S.BRON_NORM)) if (b.soort === 'bijbaan') assert.ok(uur[id] >= S.NORM.bijbaanMin, `${id}: ${euro(uur[id])}`);
});

t('passief: wat vanzelf binnenkomt is hoogstens de helft van actief werk', () => {
  const max = S.NORM.actief[1] * S.NORM.passiefDeel;
  // een bron met openBij hoort bij een andere squad: die meldt de test als open, en zodra hij binnen de norm valt moet de vlag weg
  const open = Object.entries(S.BRON_NORM).filter(([id, b]) => b.soort === 'passief' && b.openBij);
  for (const [id, b] of open) {
    if (uur[id] > max) console.log(`  OPEN bij ${b.openBij}: ${id} €${uur[id].toLocaleString('nl-NL')} per uur (norm €${max.toLocaleString('nl-NL')})`);
    else throw new Error(`${id} valt nu binnen de norm: haal openBij weg in economiesim.mjs`);
  }
  const te = Object.entries(S.BRON_NORM).filter(([id, b]) => b.soort === 'passief' && !b.openBij && uur[id] > max);
  assert.deepEqual(te.map(([id]) => `${id} ${euro(uur[id])}`), [], `max ${euro(max)} per uur`);
});

t('nul invoer betaalt niets: geen punten, geen medaille, verlies of stilzitten levert €0', () => {
  const wel = Object.entries(S.BRON_NORM).filter(([, b]) => b.nul !== null && b.nul !== 0);
  assert.deepEqual(wel.map(([id, b]) => `${id} ${euro(b.nul)}`), []);
  assert.equal(E.carbidPrize(0, true), 0);
  assert.equal(E.HOGELAND_PRIZE[0], 0, 'de Hogelandrit zonder medaille');
});

t('revanches (#1469): elke medailletrede één keer, verliezen van Jelle en herhalen betalen niets', () => {
  assert.equal(E.revanchePrize(1, 0, false), 0, 'brons bij verlies');
  assert.equal(E.revanchePrize(3, 0, false), 0);
  assert.equal(E.revanchePrize(2, 0, true), E.PG_PRIZE[2], 'eerste keer zilver');
  assert.equal(E.revanchePrize(3, 2, true), E.PG_PRIZE[3] - E.PG_PRIZE[2], 'daarna alleen het verschil naar goud');
  assert.equal(E.revanchePrize(3, 3, true), 0, 'nog een keer goud');
  assert.equal(E.revanchePrize(2, 3, true), 0, 'een lagere trede na goud');
  // over alle treden samen nooit meer dan één keer goud
  let paid = 0, som = 0;
  for (const m of [1, 1, 2, 1, 3, 3, 2]) { const p = E.revanchePrize(m, paid, true); som += p; paid = Math.max(paid, m); }
  assert.equal(som, E.PG_PRIZE[3]);
});

t('carbid: alleen het eerste goud van een speldag betaalt vol, daarna een kleine premie', () => {
  assert.equal(E.carbidPrize(3, true), E.CARBID_PRIZE[3]);
  assert.equal(E.carbidPrize(3, false), E.CARBID_REPEAT);
  assert.ok(E.carbidPrize(1, false) <= E.CARBID_REPEAT && E.carbidPrize(2, true) <= E.CARBID_REPEAT);
});

t('geldwagen: €150 plus €100 per ster, hoogstens drie zakken per speldag', () => {
  assert.equal(E.cashVanLoot(0), 150); assert.equal(E.cashVanLoot(3), 450); assert.equal(E.cashVanLoot(9), 650);
  assert.equal(E.CASHVAN_PER_DAY, 3);
});

t('per speldag: de teller loopt met het kasboek mee, telt tot de limiet, begint na middernacht opnieuw en gaat mee in de save', () => {
  const l = createLedger();
  syncLedger(l, 100, 10);
  assert.equal(quotumNeem('pand', 3, l), true); assert.equal(quotumNeem('pand', 3, l), true); assert.equal(quotumNeem('pand', 3, l), true);
  assert.equal(quotumNeem('pand', 3, l), false, 'de vierde op dezelfde dag');
  assert.equal(quotumNeem('geldwagen:0', 3, l), true, 'een andere sleutel telt apart');
  const terug = ledgerLoad(JSON.parse(JSON.stringify(ledgerSave(l))));
  assert.equal(quotumVandaag('pand', terug), 3, 'na laden staat de teller er nog');
  assert.equal(quotumNeem('pand', 3, terug), false, 'laden is geen nieuwe dag');
  terug.speel += 300; syncLedger(terug, 100, 23); syncLedger(terug, 100, 1); // middernacht
  assert.equal(quotumVandaag('pand', terug), 0);
  assert.equal(quotumNeem('pand', 3, terug), true);
  assert.equal(quotumVandaag('pand', ledgerLoad({ day: 0 })), 0, 'een oude save zonder teller');
});

t('neergaan met sterren kost de boete van een arrest; zonder sterren de ziekenhuisrekening (G40); een geleende missieauto niets', () => {
  assert.equal(E.deathFine(0, 5000, null), E.hospitalBill(5000)); // G40 (11-12): 10 % van je contant geld, hoogstens HOSPITAL_MAX
  assert.equal(E.deathFine(2, 5000, null), E.bustFine(2, 5000));
  assert.equal(E.deathFine(3, 100, null), E.bustFine(3, 100), 'hoogstens een vijfde van je geld');
  assert.equal(E.deathFine(2, 5000, { missionCar: true }), 0);
});

t('overspuiten kost €60 plus €40 per ster; de flitspaal kost €45', () => {
  assert.equal(E.paintCost(0), 60); assert.equal(E.paintCost(5), 260);
  assert.deepEqual(E.SPEED_FINE, [45, 45]);
});

console.log(`economie_bronnen_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
