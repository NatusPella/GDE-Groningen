// Samen spelen-testbank (#1502, G48): de figuurkeuze in een echte sessie, zonder Electron.
//   - over echte TCP (startTcp: host en twee gasten met echte werelden): nooit twee keer dezelfde verhaalfiguur in de lijst van wie dan ook;
//     wisselen naar een bezette figuur kan niet, naar een vrije wel; wie weggaat geeft zijn figuur vrij.
//   - over de geheugentransport met hostwissel (startMem, wissel: true): na de overdracht staat er nog steeds nooit twee keer dezelfde
//     figuur, ieders keuze is gebleven en een nieuwe aansluiter krijgt een vrije figuur van de NIEUWE host.
//   node scripts/coop/figuur_net_test.mjs
import assert from 'node:assert/strict';
import '../node3d.mjs';
import { installeerOpslag, startTcp, startMem, until } from './netsessie.mjs';

installeerOpslag();
const F = await import('../../game/js/multiplayerfigure.js');
const N = await import('../../game/js/coopnet.js');

let n = 0;
const t = async (naam, f) => { try { await f(); n++; console.log('  ok ' + naam); } catch (e) { console.error('FAIL ' + naam + '\n  ' + String((e && e.stack) || e).split('\n').slice(0, 6).join('\n   ')); process.exitCode = 1; } };
const figuren = (w) => (w.coopRoster || []).map((r) => [r.slot, F.figureOf(r)]);
const verhaalFiguren = (w) => figuren(w).map((x) => x[1]).filter(F.isStoryFigure);
const nooitDubbel = (w, wat) => { const f = verhaalFiguren(w); assert.equal(new Set(f).size, f.length, `${wat}: nooit twee keer dezelfde figuur (${JSON.stringify(figuren(w))})`); };

await t('TCP: de lijst van host en gasten is overal gelijk en zonder dubbele verhaalfiguur', async () => {
  const s = await startTcp({ gasten: 2 });
  try {
    const [g1, g2] = s.gasten; const hw = s.host;
    await until(() => hw.coopRoster.length === 3 && figuren(g2).length === 3 && figuren(g1).length === 3, 8000, 'lijst bij iedereen');
    nooitDubbel(hw, 'host'); nooitDubbel(g1, 'gast 1'); nooitDubbel(g2, 'gast 2');
    assert.deepEqual(figuren(g1), figuren(hw), 'gast 1 ziet dezelfde lijst als de host');
    assert.deepEqual(figuren(g2), figuren(hw), 'gast 2 ziet dezelfde lijst als de host');
  } finally { await s.stop(); }
});

await t('TCP: bezet kan niet (met reden), vrij wel, en wie weggaat geeft zijn figuur vrij', async () => {
  const s = await startTcp({ gasten: 2 });
  try {
    const [g1] = s.gasten; const hw = s.host;
    await until(() => hw.coopRoster.length === 3, 8000, 'drie spelers');
    const mijn = (w) => F.figureOf(hw.coopRoster.find((r) => r.slot === w.coopNet.session.slot));
    const andere = mijn(g1) === 'anita' ? 'tammo' : 'anita';
    if (hw.coopRoster.some((r) => F.figureOf(r) === andere)) {
      const r = N.requestFigure(g1, andere);
      assert.equal(r.ok, false, 'bezet kan niet'); assert.match(r.reason, /al van/);
    }
    assert.equal(N.requestFigure(hw, 'own').ok, true);
    await until(() => figuren(g1).find((x) => x[0] === 0)[1] === 'own', 5000, 'de gast ziet de nieuwe lijst');
    const vrij = verhaalFiguren(hw).includes('tammo') ? 'anita' : 'tammo';
    const vraag = N.requestFigure(g1, vrij);
    assert.ok(vraag.ok || vraag.pending, 'de vrije figuur kan nu wel: ' + JSON.stringify(vraag));
    await until(() => mijn(g1) === vrij, 5000, 'de host zet de keuze van de gast');
    nooitDubbel(hw, 'host na wissel');
    await s.valWeg(g1, { netjes: true });
    await until(() => hw.coopRoster.length === 2, 8000, 'de gast is uit de lijst');
    assert.ok(!verhaalFiguren(hw).includes(vrij) || mijn(hw) === vrij, 'zijn verhaalfiguur is vrij');
    nooitDubbel(hw, 'host na vertrek');
  } finally { await s.stop(); }
});

await t('hostwissel: na de overdracht en een late aansluiter nog nooit twee keer dezelfde figuur en ieders keuze is gebleven', async () => {
  const s = await startMem({ gasten: 2, wissel: true });
  const { step, rol, geef } = s; const [g1, g2] = s.gasten;
  await step(3);
  nooitDubbel(s.host, 'voor de wissel');
  const voor = figuren(s.host).map((x) => x[1]).sort();
  const nieuwe = await geef(s.host, 1);
  assert.equal(nieuwe, g1, 'gast 1 is nu de host');
  await step(4);
  for (const w of s.werelden) { assert.equal((w.coopRoster || []).length, 3, 'drie spelers bij ' + rol(w)); nooitDubbel(w, 'na de wissel bij ' + rol(w)); }
  assert.deepEqual(figuren(nieuwe).map((x) => x[1]).sort(), voor, 'dezelfde figuren, nu bij de nieuwe host');
  assert.deepEqual(figuren(g2), figuren(nieuwe), 'de andere gast ziet de lijst van de nieuwe host');
  // wie na de wissel aansluit krijgt een vrije figuur van de nieuwe host (nooit een bezette)
  const laat = s.laat('sanne', nieuwe);
  await step(10, () => nieuwe.coopRoster && nieuwe.coopRoster.length === 4 && (laat.coopRoster || []).length === 4);
  assert.equal(nieuwe.coopRoster.length, 4, 'de late speler staat in de lijst');
  nooitDubbel(nieuwe, 'na late aansluiting'); nooitDubbel(laat, 'bij de late speler');
  assert.equal((laat.coopRoster || []).length, 4, 'en ziet de hele lijst');
});

// De wissel hierboven viel in CI om (client,host,niemand): een gast die de oude sessie al verlaten had en bij de nieuwe host aansloot, kreeg
// over de OUDE lijn nog het 'weg' (spel gestopt) van de oude host en zette daarmee zijn nieuwe verbinding uit. Hier zonder toeval nagespeeld.
await t('hostwissel: een laat bericht van de verlaten sessie raakt de nieuwe verbinding niet', async () => {
  const s = await startMem({ gasten: 1 });
  const { createLink } = await import('../../game/js/net/memtransport.js');
  const [g] = s.gasten;
  await s.step(3);
  const oud = g.coopNet.session;
  N.stopCoopNet(g);
  const link = createLink({ latency: 0.04, jitter: 0.01, seed: 77 }); s.links.push(link);
  N.addGuest(s.host, link.a);
  N.startClient(g, link.b, s.INFO, { wens: 'bram' });
  const nieuw = g.coopNet.session;
  assert.notEqual(nieuw, oud);
  assert.equal(oud.onevent({ k: 'weg', reden: 'spel gestopt' }), false, 'de oude sessie heeft hier niets meer te zeggen');
  assert.ok(g.coopNet && g.coopNet.session === nieuw, 'de nieuwe verbinding staat nog');
  assert.ok(await s.step(10, () => g.coopNet && g.coopNet.joined && s.host.coopRoster.length === 2), 'en de gast komt gewoon binnen');
  assert.ok(!g.messages.some((m) => /gestopt/.test(m)), 'geen melding dat het spel gestopt is: ' + JSON.stringify(g.messages));
  // de eigen sessie luistert nog wel: hetzelfde bericht over de nieuwe lijn stopt het spel voor de gast
  assert.equal(nieuw.onevent({ k: 'weg', reden: 'spel gestopt' }), true);
  assert.equal(g.coopNet, null, 'het weg van de eigen host geldt nog');
});

console.log(`figuur_net_test: ${n}/4 ok`);
if (n !== 4) process.exitCode = 1;
