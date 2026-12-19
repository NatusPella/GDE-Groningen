// Handel aan de boerderijvoorraad (#1380): de opslag van de erven als voorraad van de handel, over de echte netcode (host en twee gasten over TCP).
//   node scripts/loopbaanhandelboer_test.mjs
// Geen Electron en geen echte opslag (installeerOpslag). Bewijst: voorraad uit de erven, kopen en verkopen verplaatst kilo's tussen twee boerderijen, een volle opslag zegt nee zonder dat iemand betaalt.
import assert from 'node:assert/strict';
import { zetInloop } from '../game/js/jnvraag.js'; zetInloop(0);
import './node3d.mjs';
import { installeerOpslag, startTcp, until } from './coop/netsessie.mjs';

installeerOpslag();
const PC = await import('../game/js/percelen.js');
const HB = await import('../game/js/loopbaanhandelboer.js');
const H = await import('../game/js/loopbaanhandelnet.js');

let n = 0;
const t = async (naam, f) => { try { await f(); n++; console.log('  ok ' + naam); } catch (e) { console.error('FAIL ' + naam + '\n  ' + String((e && e.stack) || e).split('\n').slice(0, 6).join('\n   ')); process.exitCode = 1; } };
const slot = (w) => (w.coopNet && w.coopNet.role === 'client' ? w.coopNet.session.slot : 0);
const boer = (opslag = {}) => { const bd = PC.nieuwBedrijf(); bd.opslag[bd.thuis] = { ...opslag }; return bd; };
const koppel = (w, bd) => HB.koppelBoerHandel(w, HB.maakBoerOpslag(() => bd, () => {}));

await t('de opslag van de erven is de voorraad: alles, zet naar beneden en naar boven, nooit boven de ruimte', () => {
  const bd = boer({ uien: 50, bieten: 30 });
  const o = HB.maakBoerOpslag(() => bd, () => {});
  assert.deepEqual(o.alles(), { bieten: 30, uien: 50 });
  o.zet('uien', 20); assert.equal(bd.opslag[bd.thuis].uien, 20);
  o.zet('uien', 0); assert.equal(bd.opslag[bd.thuis].uien, undefined, 'leeg is weg');
  o.zet('graan', 15); assert.equal(o.alles().graan, 15);
  o.zet('zand', 5); assert.equal(o.alles().zand, undefined, 'geen gewas, geen opslag');
  const vrij = o.ruimte();
  o.zet('graan', 15 + vrij + 999); assert.equal(HB.ruimteVan(bd), 0, 'wat niet past blijft weg, de opslag loopt niet over');
});

await t('een koper met een volle opslag zegt nee: niemand betaalt, niets verhuist', async () => {
  const s = await startTcp({ gasten: 2 });
  try {
    const [g1, g2] = s.gasten;
    const b1 = boer({ uien: 100 }), b2 = boer();
    b2.opslag[b2.thuis].graan = PC.opslagVrij(b2, b2.thuis); // helemaal vol
    koppel(g1, b1); koppel(g2, b2);
    g1.money = 100; g2.money = 300;
    const r = HB.boerHandelBied(g1, slot(g2), 'uien', 3, b1);
    assert.ok(r.ok, r.text);
    await until(() => /past er niet in je opslag/.test(g2.messages.join('|')), 5000, 'de koper weigert');
    assert.equal(g1.money, 100); assert.equal(g2.money, 300); assert.equal(b1.opslag[b1.thuis].uien, 100); assert.equal(b2.opslag[b2.thuis].uien, undefined);
  } finally { await s.stop(); }
});

await t('een boer verkoopt uien aan een andere boer: kilo\'s en geld wisselen in twee opslagen, het totaal klopt', async () => {
  const s = await startTcp({ gasten: 2 });
  try {
    const [g1, g2] = s.gasten;
    const b1 = boer({ uien: 100 }), b2 = boer({ graan: 10 });
    koppel(g1, b1); koppel(g2, b2);
    g1.money = 100; g2.money = 300;
    const prijs = HB.partijPrijs('uien', 30);
    assert.ok(prijs > 0);
    assert.equal(HB.boerHandelBied(g1, slot(g2), 'uien', 99, b1).ok, false, 'zoveel heb je niet');
    const r = HB.boerHandelBied(g1, slot(g2), 'uien', 3, b1);
    assert.ok(r.ok, r.text);
    assert.equal(HB.boerHandelView(g1, b1).open.length, 1, 'het aanbod staat open in het scherm');
    await until(() => g2.handel && g2.handel.vraag, 5000, 'aanbod bij de koper');
    assert.equal(H.handelNeem(g2), true);
    await until(() => g1.money === 100 + prijs, 8000, 'verkoper ontvangt');
    await until(() => (b2.opslag[b2.thuis].uien || 0) === 30, 8000, 'de koper heeft de uien');
    assert.equal(b1.opslag[b1.thuis].uien, 70); assert.equal(g2.money, 300 - prijs);
    assert.equal(b2.opslag[b2.thuis].graan, 10, 'de rest van de koper bleef');
    assert.equal(g1.money + g2.money, 400, 'geen geld erbij of eraf');
    assert.equal(s.host.money, 1000, 'de host raakte niets');
  } finally { await s.stop(); }
});

await t('het scherm: leeg zonder medespelers, met regels en knoppen met medespelers, en een klik biedt aan', async () => {
  const UI = await import('../game/js/loopbaanhandelboerui.js');
  const bd = boer({ uien: 50 });
  assert.equal(UI.boerHandelHtml({ coopNet: null }, bd), '', 'alleen: geen blok');
  const s = await startTcp({ gasten: 1 });
  try {
    const [g1] = s.gasten; koppel(g1, bd); g1.money = 10;
    const html = UI.boerHandelHtml(g1, bd);
    assert.match(html, /data-bh="bied"/); assert.match(html, /50 kg in je opslag/);
    const knop = /data-goed="uien" data-to="(\d+)"/.exec(html);
    assert.ok(knop, 'een knop per medespeler');
    assert.equal(UI.boerHandelKlik(g1, { bh: 'bied', goed: 'uien', to: knop[1] }, bd).ok, true);
    assert.match(UI.boerHandelHtml(g1, bd), /data-bh="trek"/, 'het open aanbod staat er met Intrekken');
  } finally { await s.stop(); }
});

console.log(`${n} ok`);
