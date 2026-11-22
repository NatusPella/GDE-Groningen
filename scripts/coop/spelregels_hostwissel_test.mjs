// Samen spelen-testbank (22-11): hostwissel, wegvallen en later aansluiten voor pings, vaste zinnen, een doel delen, de claims van Bezit en een bezorgde auto
// met tuning, met vier spelers (host + 3 gasten) over een geheugentransport en zonder Electron. De koppeling is de echte (coopnet.js, hub, coophostwisselnet.js).
// Wat hier bewezen wordt: na een overdracht en na een harde overname werkt alles via de nieuwe host; dempen en blokkeren staan per speler en blijven gelden;
// wie later aansluit krijgt de claims van de sessie en hoort bij het systeem; wie wegvalt laat geen claims of auto's achter.
//   node scripts/coop/spelregels_hostwissel_test.mjs
import assert from 'node:assert/strict';
import { installeerOpslag, startMem } from './netsessie.mjs';

installeerOpslag();
const S = await import('../../game/js/settings.js');
const { zetDeelHaken } = await import('../../game/js/coopbezit.js');
const { lookCode } = await import('../../game/js/vehiclelook.js');

let n = 0;
const t = async (naam, f) => { try { await f(); n++; console.log('  ok ' + naam); } catch (e) { console.error('FAIL ' + naam + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 5).join('\n   ')); process.exit(1); } };
const regels = (w, re) => w.messages.filter((m) => re.test(m));
S.setSetting('samenZinnen', true);

const maakAuto = (lijst) => zetDeelHaken({
  spec: (id) => (id === 'hero' ? { kind: 'car', model: 'hero', label: 'Proefauto', color: '#a11f1f' } : null),
  plek: (w, x, y) => ({ x: x + 5, y, angle: 0 }),
  maak: (w, gegevens, x, y) => { const v = { x, y, ...gegevens }; lijst.push(v); w.vehicles.push(v); return v; },
});

await t('hostwissel: vaste zinnen, dempen, ping, doel delen, claims en een bezorgde auto met tuning werken via de nieuwe host; dempen blijft gelden', async () => {
  const s = await startMem({ gasten: 3, wissel: true }); const { N, step, rol, slotVan } = s; const [g1, g2, g3] = s.gasten, hw = s.host;
  await step(3);
  const spoel = (sec) => { for (const w of s.werelden) w.time += sec; };
  // vóór de wissel: gast 3 dempt gast 1
  N.setPlayerMuteState(g3, slotVan(g1), 'gedempt');
  const nieuw = await s.geef(hw, slotVan(g2));
  assert.equal(nieuw, g2); assert.equal(rol(g2), 'host'); assert.equal(rol(hw), 'client');
  assert.equal(N.playerMuteState(g3, slotVan(g1)), 'gedempt', 'dempen staat op naam in het geheugen van de speler en blijft na de wissel gelden');
  // vaste zinnen via de nieuwe host: gast 1 spreekt; de oude host en gast 2 (nu host) horen het, gast 3 heeft hem gedempt
  spoel(10);
  assert.equal(N.sayPhrase(g1, 'dank'), true);
  assert.ok(await step(6, () => regels(hw, /"Dank je!"/).length >= 1 && regels(g2, /"Dank je!"/).length >= 1), 'de oude host en de nieuwe host horen de zin');
  assert.equal(regels(g3, /"Dank je!"/).length, 0, 'gedempt blijft gedempt');
  // een ping van een gast
  spoel(10);
  assert.equal(N.sendPing(g1, 77, 88, 'hier'), true);
  assert.ok(await step(6, () => [hw, g2, g3].every((w) => (w.coopPingMarks || []).some((m) => Math.round(m.x) === 77))), 'een ping komt bij iedereen via de nieuwe host');
  // doel delen met iedereen via de nieuwe host
  spoel(10);
  assert.equal(N.shareGoal(g3, { x: 10, y: 20 }, 'iedereen'), true);
  assert.ok(await step(6, () => N.goalProposal(g1) && N.goalProposal(g2) && N.goalProposal(hw)), 'het doel komt bij iedereen');
  assert.equal(N.goalProposal(g3), null);
  // een claim: de claimlaag begint na de wissel schoon en werkt weer via de nieuwe host
  g1.bezitNet.net.announce({ id: 'p0000000000b1', action: 'claim' });
  assert.ok(await step(6, () => [g2, g3, hw].every((w) => w.bezitNet && w.bezitNet.net.claims.has('p0000000000b1'))), 'een claim komt bij iedereen via de nieuwe host');
  g3.bezitNet.net.announce({ id: 'p0000000000b1', action: 'claim' }); await step(2);
  assert.ok(g3.bezitNet.net.claims.lookup('p0000000000b1'), 'gast 3 ziet de claim van gast 1 en verliest');
  // een eigen auto met tuning bezorgen bij de nieuwe host
  const gemaakt = []; maakAuto(gemaakt);
  const code = lookCode({ spoiler: 'wing', glow: '#6fd3e0' });
  const r = g3.coopBezitVraag({ id: 'hero', color: '#a11f1f', upgrades: [], dents: [], health: 90, flat: false, tuning: { look: code, parts: { banden: 'b-race', evil: 'x' } } });
  assert.equal(r.ok, true, r.tekst);
  assert.ok(await step(6, () => gemaakt.length === 1), 'de nieuwe host maakt de auto');
  assert.equal(gemaakt[0].tuning.look, code); assert.deepEqual(gemaakt[0].tuning.parts, { banden: 'b-race' });
  assert.equal(g2.vehicles.length, 1, 'de kopie staat bij de nieuwe host, niet bij de oude');
  assert.equal(hw.vehicles.length, 0);
});

await t('wegvallen: een gast die weggaat laat zijn claims en zijn bezorgde auto los; wie later aansluit krijgt de claims en kan alles', async () => {
  const s = await startMem({ gasten: 3 }); const { N, step } = s; const [g1, g2, g3] = s.gasten, hw = s.host;
  await step(3);
  const spoel = (sec) => { for (const w of s.werelden) w.time += sec; };
  const gemaakt = []; maakAuto(gemaakt);
  g1.bezitNet.net.announce({ id: 'p0000000000c1', action: 'claim' });
  g2.bezitNet.net.announce({ id: 'p0000000000c2', action: 'claim' });
  assert.ok(await step(6, () => [hw, g1, g2, g3].every((w) => w.bezitNet.net.claims.has('p0000000000c1') && w.bezitNet.net.claims.has('p0000000000c2'))));
  assert.equal(g1.coopBezitVraag({ id: 'hero', color: '#a11f1f', upgrades: [], dents: [], health: 90, flat: false }).ok, true);
  assert.ok(await step(6, () => gemaakt.length === 1));
  // gast 1 kiest "Spel verlaten": zijn claim en zijn auto gaan weg bij iedereen, die van gast 2 blijft
  N.stopCoopNet(g1); s.werelden.splice(s.werelden.indexOf(g1), 1);
  assert.ok(await step(8, () => [hw, g2, g3].every((w) => !w.bezitNet.net.claims.has('p0000000000c1'))), 'zijn claim is los bij iedereen');
  assert.ok([hw, g2, g3].every((w) => w.bezitNet.net.claims.has('p0000000000c2')), 'de claim van gast 2 blijft');
  assert.equal(hw.vehicles.length, 0, 'zijn bezorgde auto gaat mee terug');
  // een late speler sluit aan: hij kent de claim van gast 2, claimt zelf en gebruikt zinnen en pings
  const laat = s.laat('sanne');
  assert.ok(await step(10, () => laat.coopNet && laat.coopNet.joined && laat.bezitNet && laat.bezitNet.net.claims.has('p0000000000c2')), 'de late speler kent de claims van de sessie');
  laat.bezitNet.net.announce({ id: 'p0000000000c3', action: 'claim' });
  assert.ok(await step(6, () => [hw, g2, g3].every((w) => w.bezitNet.net.claims.has('p0000000000c3'))), 'zijn claim komt bij de anderen');
  spoel(10);
  assert.equal(N.sayPhrase(laat, 'hallo'), true);
  assert.ok(await step(6, () => regels(hw, /"Hallo!"/).length >= 1 && regels(g2, /"Hallo!"/).length >= 1), 'de late speler spreekt mee');
  spoel(10);
  assert.equal(N.sendPing(laat, 5, 6, 'gevaar'), true);
  assert.ok(await step(6, () => [hw, g2, g3].every((w) => (w.coopPingMarks || []).some((m) => m.soort === 'gevaar' && Math.round(m.x) === 5))), 'zijn ping komt bij iedereen');
  spoel(10);
  assert.equal(N.shareGoal(laat, { x: 31, y: 41 }, 'iedereen'), true);
  assert.ok(await step(6, () => N.goalProposal(hw) && N.goalProposal(g2) && N.goalProposal(g3)), 'de late speler deelt een doel met iedereen');
});

await t('de host valt hard weg: de opvolger neemt over en zinnen, pings, doel delen en claims werken meteen weer; een late speler sluit bij hem aan', async () => {
  const s = await startMem({ gasten: 3, wissel: true, snel: 2 }); const { N, step, rol } = s; const [g1, g2, g3] = s.gasten, hw = s.host;
  await step(14);
  const spoel = (sec) => { for (const w of s.werelden) w.time += sec; };
  s.valWegHost(hw);
  assert.ok(await step(60, () => rol(g3) === 'host' && s.verbondenMet(g1, g3) && s.verbondenMet(g2, g3)), 'overname: ' + s.werelden.map(rol));
  await step(4);
  spoel(10);
  assert.equal(N.sayPhrase(g1, 'goed'), true);
  assert.ok(await step(6, () => regels(g2, /"Goed gedaan!"/).length >= 1 && regels(g3, /"Goed gedaan!"/).length >= 1), 'zinnen via de opvolger');
  spoel(10);
  assert.equal(N.sendPing(g2, 9, 9, 'hier'), true);
  assert.ok(await step(6, () => [g1, g3].every((w) => (w.coopPingMarks || []).some((m) => Math.round(m.x) === 9))), 'pings via de opvolger');
  spoel(10);
  assert.equal(N.shareGoal(g1, { x: 3, y: 4 }, 'iedereen'), true);
  assert.ok(await step(6, () => N.goalProposal(g2) && N.goalProposal(g3)), 'doel delen via de opvolger');
  g2.bezitNet.net.announce({ id: 'p0000000000d1', action: 'claim' });
  assert.ok(await step(6, () => [g1, g3].every((w) => w.bezitNet && w.bezitNet.net.claims.has('p0000000000d1'))), 'claims via de opvolger');
  const laat = s.laat('sanne', g3); await step(10, () => laat.coopNet && laat.coopNet.joined);
  assert.ok(laat.coopNet.joined, 'een late speler sluit aan bij de opvolger');
  assert.ok(await step(8, () => laat.bezitNet && laat.bezitNet.net.claims.has('p0000000000d1')), 'en kent de claims');
});

await t('kleding: de outfit-code staat na een hostwissel in de spelerslijst van iedereen en bij een late aansluiter; een nieuwe outfit na de wissel komt bij de nieuwe host en de anderen', async () => {
  // de lokale kledingstaat is in dit proces gedeeld door alle spelers: elke speler meldt dezelfde code (breed) bij het aansluiten
  const C = await import('../../game/js/clothing.js');
  C.setBody('tammo', 'breed'); C.setBody('anita', 'breed');
  const code = C.localOutfitCode();
  assert.ok(code, 'een geldige code');
  const s = await startMem({ gasten: 3, wissel: true }); const { step, slotVan } = s; const [g1, g2, g3] = s.gasten, hw = s.host;
  await step(3);
  const codes = (w) => (w.coopRoster || []).map((r) => (r.avatar && r.avatar.outfit) || null);
  assert.ok(codes(hw).every((c) => c === code) && codes(hw).length === 4, 'voor de wissel: ' + codes(hw));
  const nieuw = await s.geef(hw, slotVan(g2));
  await step(4);
  for (const [naam, w] of [['de nieuwe host', nieuw], ['de oude host', hw], ['gast 1', g1], ['gast 3', g3]]) assert.ok(codes(w).length === 4 && codes(w).every((c) => c === code), naam + ' ziet na de wissel alle codes: ' + codes(w));
  const laat = s.laat('sanne', nieuw); await step(10, () => laat.coopNet && laat.coopNet.joined && (laat.coopRoster || []).length === 5);
  assert.ok(codes(laat).length === 5 && codes(laat).filter((c) => c === code).length >= 4, 'de late aansluiter ziet de outfits in de lijst: ' + codes(laat));
  // een gast kleedt zich om na de wissel: hij meldt het aan de nieuwe host en die zet het in de lijst voor iedereen
  const nieuweCode = C.encodeOutfit({ body: 'smal' });
  assert.notEqual(nieuweCode, code);
  g1.coopNet.session.sendEvent({ k: 'outfit', o: nieuweCode });
  const van = (w) => ((w.coopRoster || []).find((r) => r.slot === slotVan(g1)) || {}).avatar;
  assert.ok(await step(10, () => (van(nieuw) || {}).outfit === nieuweCode && (van(g3) || {}).outfit === nieuweCode && (van(hw) || {}).outfit === nieuweCode), 'de nieuwe outfit staat bij de nieuwe host en de anderen: ' + JSON.stringify([van(nieuw), van(g3)]));
  assert.equal((((nieuw.coopRoster || []).find((r) => r.slot === slotVan(g3)) || {}).avatar || {}).outfit, code, 'de outfit van een ander blijft zoals hij was');
});

S.setSetting('samenZinnen', false);
console.log(`spelregels_hostwissel_test: ${n}/4 ok`);
process.exit(0);
