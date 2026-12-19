// De oogstwedstrijd tegen elkaar (#1380) over de echte netcode: host en twee gasten over TCP, geen Electron.   node scripts/oogstwedstrijd_test.mjs
// Bewijst: een gast start, iedereen ziet het, de kilo's tellen alleen zolang het loopt, elke speler boekt zijn eigen prijs een keer als nieuw geld, een gast die wegvalt houdt zijn kilo's
// en wordt niet afgewacht, een vervalste afzender en een tweede start doen niets, en dat de host niets rekent.
import assert from 'node:assert/strict';
import { zetInloop } from '../game/js/jnvraag.js'; zetInloop(0);
import './node3d.mjs';
import { installeerOpslag, startTcp, until } from './coop/netsessie.mjs';

installeerOpslag();
const W = await import('../game/js/wedstrijdnet.js');
const BH = await import('../game/js/bezithooks.js');

let n = 0;
const t = async (naam, f) => { try { await f(); n++; console.log('  ok ' + naam); } catch (e) { console.error('FAIL ' + naam + '\n  ' + String((e && e.stack) || e).split('\n').slice(0, 7).join('\n   ')); process.exitCode = 1; } };
const slot = (w) => (w.coopNet && w.coopNet.role === 'client' ? w.coopNet.session.slot : 0);
const kijk = (w) => W.wedView(w);

await t('een gast start, de anderen zien het, de kilo\'s tellen, de uitslag deelt nieuw geld uit en niemand verliest iets', async () => {
  const s = await startTcp({ gasten: 2 });
  try {
    const [g1, g2] = s.gasten, hw = s.host;
    const geld = [hw.money, g1.money, g2.money];
    assert.equal(BH.oogstKg.length, 2); BH.oogstKg(g1, 50); assert.equal(g1.wed, undefined, 'zonder wedstrijd telt niets');
    const r = W.startWedstrijd(g1, 30);
    assert.ok(r.ok, r.text);
    assert.equal(W.startWedstrijd(g1, 30).ok, false, 'een tweede start tijdens de wedstrijd kan niet');
    await until(() => hw.wed && g2.wed, 5000, 'iedereen weet het');
    assert.equal(hw.wed.id, g1.wed.id); assert.equal(g2.wed.id, g1.wed.id);
    BH.oogstKg(g1, 120); BH.oogstKg(g2, 300); BH.oogstKg(hw, 40);
    await until(() => [hw, g1, g2].every((w) => kijk(w).rijen.length === 3 && kijk(w).rijen.reduce((a, x) => a + x.kg, 0) === 460), 6000, 'de standen gaan rond');
    assert.equal(kijk(g1).rijen[0].kg, 300); assert.equal(kijk(g1).rijen.find((x) => x.ik).kg, 120);
    for (const w of [hw, g1, g2]) w.time += 400;                       // de tijd is om
    await until(() => [hw, g1, g2].every((w) => w.wed.fase === 'klaar'), 8000, 'de uitslag is er');
    const u = g2.wed.uitslag.uitslag;
    assert.deepEqual(u.map((x) => x.kg), [300, 120, 40]);
    assert.equal(g2.money, geld[2] + 60, 'plek 1: 60 euro nieuw geld'); assert.equal(g1.money, geld[1] + 35); assert.equal(hw.money, geld[0] + 20);
    for (const w of [hw, g1, g2]) { const ok = w.money; W.wedTik(w); assert.equal(w.money, ok, 'een keer boeken'); }
    assert.equal(g2.coopVerdiend || 0, 60, 'de save van een gast boekt zijn verdienste');
    BH.oogstKg(g2, 999); assert.equal(g2.wed.uitslag.uitslag[0].kg, 300, 'na afloop telt niets meer');
  } finally { await s.stop(); }
});

await t('een vervalste afzender en een rommelbericht doen niets; wie wegvalt wordt niet afgewacht en houdt zijn kilo\'s in de stand', async () => {
  const s = await startTcp({ gasten: 2 });
  try {
    const [g1, g2] = s.gasten, hw = s.host;
    assert.ok(W.startWedstrijd(hw, 30).ok);
    await until(() => g1.wed && g2.wed, 5000, 'iedereen weet het');
    BH.oogstKg(g1, 100); BH.oogstKg(hw, 10);
    await until(() => kijk(g2).rijen.length >= 2, 5000, 'stand rond');
    assert.equal(W.wedEvent(g2, { k: 'wed', a: 'stand', id: 'ongeldig', kg: 9e9 }, 0), false, 'een slecht id wordt geweigerd');
    assert.equal(W.wedEvent(hw, { k: 'wed', a: 'stand', id: hw.wed.id, kg: 5000, from: 2 }, 0), true);
    assert.ok(kijk(hw).rijen.every((x) => x.kg < 5000), 'een bericht met from van de host zelf (van 0) telt niet');
    await s.valWeg(g1, { netjes: true });
    for (const w of [hw, g2]) w.time += 400;
    await until(() => hw.wed.fase === 'klaar' && g2.wed.fase === 'klaar', 20000, 'de uitslag komt ook zonder de weggevallene');
    assert.ok(hw.wed.uitslag, 'er is een uitslag'); assert.equal(hw.wed.uitslag.uitslag.find((x) => x.kg === 100).plek, 1, 'de weggevallene stond er nog in');
  } finally { await s.stop(); }
});

await t('competitieronde: een gast start, wedstrijden tellen punten en doelsaldo, de prijs is nieuw geld en gelijk is dezelfde plek', async () => {
  const s = await startTcp({ gasten: 2 });
  try {
    const [g1, g2] = s.gasten, hw = s.host;
    const geld = [hw.money, g1.money, g2.money];
    assert.equal(W.compWedstrijd(g1, 2, 0), null, 'zonder ronde telt niets');
    assert.ok(W.startCompetitie(g2, 60).ok);
    await until(() => hw.wed && g1.wed && hw.wed.soort === 'competitie' && g1.wed.soort === 'competitie', 5000, 'iedereen weet het');
    assert.equal(W.startWedstrijd(g1, 30).ok, false, 'tijdens een ronde geen tweede wedstrijd');
    W.compWedstrijd(g1, 3, 0); W.compWedstrijd(g1, 1, 1);        // 4 punten, +3
    W.compWedstrijd(g2, 2, 1);                                    // 3 punten, +1
    W.compWedstrijd(hw, 0, 2);                                    // 0 punten, -2: speelde wel, maar verloor
    await until(() => [hw, g1, g2].every((w) => kijk(w).rijen.length === 3 && kijk(w).rijen.reduce((a, x) => a + x.kg, 0) === 7), 6000, 'de standen gaan rond');
    for (const w of [hw, g1, g2]) w.time += 1000;
    await until(() => [hw, g1, g2].every((w) => w.wed.fase === 'klaar'), 8000, 'de uitslag is er');
    const u = hw.wed.uitslag.uitslag;
    assert.deepEqual(u.map((x) => [x.punten, x.saldo]), [[4, 3], [3, 1], [0, -2]]);
    assert.equal(g1.money, geld[1] + 50); assert.equal(g2.money, geld[2] + 30); assert.equal(hw.money, geld[0] + 15);
    W.wedTik(g1); assert.equal(g1.money, geld[1] + 50, 'een keer boeken');
  } finally { await s.stop(); }
});

console.log(`${n} ok`);
