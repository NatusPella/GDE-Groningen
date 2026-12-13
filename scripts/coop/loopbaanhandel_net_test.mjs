// Samen spelen-testbank (#1380, deel 3): handel tussen spelers in een echte sessie, zonder Electron (host en twee gasten met echte werelden over TCP).
// Wat bewezen wordt: twee kassen (de koper betaalt, de verkoper ontvangt, de goederen wisselen), de host die alleen doorgeeft, een vervalste afzender die niets doet, een herhaald
// bericht dat niets dubbel boekt, te weinig geld dat niets verandert, wegvallen voor de betaling dat alles terugzet, en dat het totaal aan geld en goederen in de sessie nooit verandert.
//   node scripts/coop/loopbaanhandel_net_test.mjs
import assert from 'node:assert/strict';
import { zetInloop } from '../../game/js/jnvraag.js'; zetInloop(0); // J en N tellen meteen: deze test antwoordt direct na het openen (B058, INLOOP_MS geldt in het spel)
import '../node3d.mjs';
import { installeerOpslag, startTcp, until, sleep } from './netsessie.mjs';

installeerOpslag();
const H = await import('../../game/js/loopbaanhandelnet.js');

let n = 0;
const t = async (naam, f) => { try { await f(); n++; console.log('  ok ' + naam); } catch (e) { console.error('FAIL ' + naam + '\n  ' + String((e && e.stack) || e).split('\n').slice(0, 6).join('\n   ')); process.exitCode = 1; } };
const slot = (w) => (w.coopNet && w.coopNet.role === 'client' ? w.coopNet.session.slot : 0);
const voorraad = (w) => ({ ...(w.handelVoorraad || {}) });
const totaal = (ws) => ({ geld: ws.reduce((a, w) => a + w.money, 0), zaad: ws.reduce((a, w) => a + ((w.handelVoorraad || {}).zaad || 0), 0) });
// een aanbod dat bij de koper staat, na het doorgeven door de host
const wachtVraag = (w) => until(() => w.handel && w.handel.vraag, 5000, 'aanbod bij de koper');
const klaar = (w, id) => until(() => w.handel && w.handel.P.journaal[id] && w.handel.P.journaal[id].fase === 'klaar', 8000, 'koper heeft de bevestiging');

await t('een gast verkoopt aan een andere gast via de host: twee kassen, goederen wisselen, het totaal klopt, de host raakt niets', async () => {
  const s = await startTcp({ gasten: 2 });
  try {
    const [g1, g2] = s.gasten, hw = s.host;
    g1.handelVoorraad = { zaad: 10 }; g1.money = 100; g2.money = 300; hw.money = 1000;
    const voor = totaal([hw, g1, g2]), hostVoor = hw.money, hostVoorraad = voorraad(hw);
    const a = H.handelBied(g1, slot(g2), { id: 'a1', goed: 'zaad', aantal: 4, prijs: 80 });
    assert.ok(a, 'het aanbod bestaat'); assert.equal(g1.handelVoorraad.zaad, 10, 'aanbieden reserveert nog niet');
    await wachtVraag(g2);
    assert.match(g2.messages.join(' | '), /biedt 4x zaad voor €80/, 'de koper leest het aanbod');
    assert.equal(H.handelNeem(g2), true);
    await klaar(g2, a.id);
    await until(() => g1.money === 180, 5000, 'verkoper ontvangt');
    assert.equal(g2.money, 220, 'de koper betaalde 80'); assert.equal(g1.money, 180, 'de verkoper kreeg 80');
    assert.equal(g1.handelVoorraad.zaad, 6, 'de verkoper leverde 4'); assert.equal(g2.handelVoorraad.zaad, 4, 'de koper kreeg 4');
    assert.deepEqual(totaal([hw, g1, g2]), voor, 'er is geld noch zaad bijgekomen of verdwenen');
    assert.equal(hw.money, hostVoor, 'de host raakte niets'); assert.deepEqual(voorraad(hw), hostVoorraad);
    assert.equal(g1.coopVerdiend || 0, 80, 'de save van een gast boekt zijn verdienste'); assert.equal(g2.coopVerdiend || 0, 0, 'een aankoop trekt de verdienteller niet onder nul (audit 13-12)');
  } finally { await s.stop(); }
});

await t('de host koopt van een gast (J-toets) en de gast van de host; elke kant boekt zijn eigen opslag', async () => {
  const s = await startTcp({ gasten: 1 });
  try {
    const [g1] = s.gasten, hw = s.host;
    g1.handelVoorraad = { mest: 5 }; g1.money = 50; hw.money = 500;
    const a = H.handelBied(g1, 0, { id: 'm1', goed: 'mest', aantal: 5, prijs: 120 });
    await wachtVraag(hw);
    hw.input.s.add('j'); // J = kopen
    await until(() => g1.money === 170, 8000, 'de gast is betaald');
    assert.equal(hw.money, 380); assert.equal((hw.handelVoorraad || {}).mest, 5); assert.ok(!g1.handelVoorraad.mest);
    await klaar(hw, a.id);
    const b = H.handelBied(hw, slot(g1), { id: 'o1', goed: 'mest', aantal: 2, prijs: 30 });
    assert.ok(b, 'de host biedt aan'); await wachtVraag(g1); g1.input.s.add('j');
    await until(() => hw.money === 410, 8000, 'de host is betaald');
    assert.equal(g1.money, 140);
  } finally { await s.stop(); }
});

await t('te weinig geld, te weinig goederen en N veranderen niets', async () => {
  const s = await startTcp({ gasten: 2 });
  try {
    const [g1, g2] = s.gasten;
    g1.handelVoorraad = { oogst: 3 }; g1.money = 10; g2.money = 20;
    assert.equal(H.handelBied(g1, slot(g2), { id: 'x1', goed: 'oogst', aantal: 99, prijs: 5 }), null, 'meer aanbieden dan je hebt kan niet');
    const a = H.handelBied(g1, slot(g2), { id: 'x2', goed: 'oogst', aantal: 3, prijs: 500 });
    await wachtVraag(g2); H.handelNeem(g2);
    await until(() => g2.handel.P.journaal[a.id].fase === 'afgewezen', 8000, 'te weinig geld wijst af');
    await until(() => g1.handelVoorraad.oogst === 3, 8000, 'de reservering van de verkoper komt terug');
    assert.equal(g1.money, 10); assert.equal(g2.money, 20); assert.ok(!(g2.handelVoorraad || {}).oogst);
    const b = H.handelBied(g1, slot(g2), { id: 'x3', goed: 'oogst', aantal: 1, prijs: 1 });
    await wachtVraag(g2); H.handelWeiger(g2); await sleep(300);
    assert.equal(g1.handelVoorraad.oogst, 3, 'N: de verkoper houdt zijn goederen'); assert.equal(g2.money, 20); assert.ok(b);
  } finally { await s.stop(); }
});

await t('een herhaalde betaling en een vervalste afzender boeken niets extra', async () => {
  const s = await startTcp({ gasten: 2 });
  try {
    const [g1, g2] = s.gasten, hw = s.host;
    g1.handelVoorraad = { zaad: 6 }; g1.money = 0; g2.money = 200; hw.money = 0;
    const a = H.handelBied(g1, slot(g2), { id: 'd1', goed: 'zaad', aantal: 6, prijs: 60 });
    await wachtVraag(g2); H.handelNeem(g2); await klaar(g2, a.id);
    assert.equal(g1.money, 60);
    // de koper herhaalt de betaling (zoals na een verbroken verbinding): de verkoper boekt niet nog eens
    const herhaal = { k: 'handel', a: 'betaald', id: a.id, prijs: 60, to: slot(g1) };
    g2.coopNet.session.sendEvent(herhaal); g2.coopNet.session.sendEvent(herhaal); await sleep(400);
    assert.equal(g1.money, 60, 'niet dubbel geboekt');
    // een gast die zich voor een ander uitgeeft: de host zet de echte afzender in `from`; de verkoper kent die koper niet en boekt niets
    hw.money = 0; g1.coopNet.session.sendEvent({ k: 'handel', a: 'betaald', id: a.id, prijs: 60, to: slot(g2), from: slot(g1) }); await sleep(300);
    hw.coopNet.hub.announce({ k: 'handel', a: 'betaald', id: a.id, prijs: 60, from: slot(g2) }, slot(g1)); await sleep(300);
    assert.equal(g1.money, 60, 'ook een nagemaakt bericht boekt niets'); assert.equal(g2.money, 140);
    assert.deepEqual(totaal([hw, g1, g2]), { geld: 200, zaad: 6 });
  } finally { await s.stop(); }
});

await t('de koper valt weg voor hij betaalt: de verkoper heeft zijn goederen terug en niemand verliest iets', async () => {
  const s = await startTcp({ gasten: 2 });
  try {
    const [g1, g2] = s.gasten;
    g1.handelVoorraad = { zaad: 8 }; g1.money = 5; g2.money = 100;
    const a = H.handelBied(g1, slot(g2), { id: 'w1', goed: 'zaad', aantal: 8, prijs: 40 });
    await wachtVraag(g2);
    // de koper neemt, maar de verbinding gaat dicht voordat de betaling aankomt: de reservering staat dan nog bij de verkoper
    g2.input.s.add('j'); H.handelNeem(g2);
    await s.valWeg(g2, { netjes: true });
    await until(() => { const j = g1.handel.P.journaal[a.id]; return !j || j.fase !== 'gereserveerd'; }, 20000, 'de verkoper zet de reservering terug');
    await sleep(500);
    const j = g1.handel.P.journaal[a.id];
    assert.ok(!j || j.fase === 'teruggezet' || j.fase === 'afgerekend', 'de reservering is teruggezet of netjes afgerekend: ' + (j && j.fase));
    if (!j || j.fase === 'teruggezet') { assert.equal(g1.handelVoorraad.zaad, 8, 'goederen terug'); assert.equal(g1.money, 5); }
    else { assert.equal(g1.money, 45); assert.equal(g1.handelVoorraad.zaad, 0); }
  } finally { await s.stop(); }
});

console.log(`loopbaanhandel_net_test: ${n}/5 ok`);
if (n !== 5) process.exitCode = 1;
