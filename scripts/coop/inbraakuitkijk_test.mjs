// Inbreken (#1401): een medespeler als uitkijk. Pure regels, de route over het net (gast als inbreker, host als uitkijk en andersom) en de bedrading.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createLink } from '../../game/js/net/memtransport.js';
import * as N from '../../game/js/coopnet.js';
import { figures } from '../../game/js/coopclient.js';
import { maakBewoner, bewonerTik, REACTIE_S } from '../../game/js/inbraakregels.js';
import { noteInbreker, kiesInbrekers, uitkijkHost, uitkijkEffect, bewonerAfgeleid, UITKIJK_REACH, UITKIJK_WACHT_S, UITKIJK_GELDIG_S, AFLEID_S, UITKIJK_TEKST } from '../../game/js/inbraakuitkijk.js';
import { verwerkInbraak, inbraakEvent, wisInbraak } from '../../game/js/multiplayerinbraak.js';

let n = 0;
const t = (name, f) => { try { f(); n++; } catch (e) { console.log('FAIL ' + name); throw e; } };

t('kiesInbrekers: recent en dichtbij, nooit de uitkijk zelf', () => {
  const w = {}; noteInbreker(w, 0, 11, 100); noteInbreker(w, 2, 22, 100); noteInbreker(w, 3, 33, 100);
  const pos = (s) => ({ 1: { x: 0, y: 0 }, 0: { x: 5, y: 0 }, 2: { x: UITKIJK_REACH + 1, y: 0 }, 3: { x: 10, y: 10 } }[s] || null);
  assert.deepEqual(kiesInbrekers(w, 1, pos, 110).map((r) => r.slot), [0, 3], 'te ver telt niet');
  assert.deepEqual(kiesInbrekers(w, 0, pos, 110).map((r) => r.slot), [2, 3], 'de uitkijk is zelf geen doelwit');
  assert.deepEqual(kiesInbrekers(w, 1, pos, 100 + UITKIJK_GELDIG_S + 1), [], 'een oude inbraak telt niet meer');
  assert.deepEqual(kiesInbrekers({}, 1, pos, 0), []); assert.deepEqual(kiesInbrekers(w, 9, pos, 0), [], 'een uitkijk zonder plek');
});
t('uitkijkHost: stuurt naar gasten, past lokaal toe voor de host, meldt aan de uitkijk, en is begrensd', () => {
  const w = { time: 50 }; noteInbreker(w, 0, 11, 50); noteInbreker(w, 2, 22, 50);
  const verstuurd = [], lokaal = [], meldingen = [];
  const deps = { pos: () => ({ x: 0, y: 0 }), stuur: (s, b) => verstuurd.push([s, b]), lokaal: (s, a) => lokaal.push([s, a]), meld: (s, tekst) => meldingen.push([s, tekst]) };
  assert.equal(uitkijkHost(w, 1, { a: 'af' }, deps), 2);
  assert.deepEqual(verstuurd, [[2, { k: 'uitkijkant', s: 22, a: 'af' }]]); assert.deepEqual(lokaal, [[11, 'af']]);
  assert.deepEqual(meldingen, [[1, UITKIJK_TEKST.gestuurd]]);
  assert.equal(uitkijkHost(w, 1, { a: 'af' }, deps), -1, 'te snel achter elkaar');
  w.time += UITKIJK_WACHT_S + 0.1; assert.equal(uitkijkHost(w, 1, { a: 'rommel' }, deps), -1, 'onbekend seintje');
  assert.equal(uitkijkHost({ time: 1 }, 1, { a: 'waar' }, { ...deps, meld: (s, tekst) => meldingen.push([s, tekst]) }), 0);
  assert.equal(meldingen.at(-1)[1], UITKIJK_TEKST.niemand, 'niemand in de buurt');
  assert.equal(uitkijkHost(w, -1, { a: 'af' }, deps), -1); assert.equal(uitkijkHost(w, 1, null, deps), -1);
});
t('verwerkInbraak onthoudt wie opende; wisInbraak vergeet het', () => {
  const w = { time: 7 };
  verwerkInbraak(w, 2, inbraakEvent('open', 77), {});
  assert.equal(w.inbraakDoor.get(2).seed, 77);
  wisInbraak(w); assert.equal(w.inbraakDoor.size, 0);
});
t('het effect: afleiden houdt de bewoner van het zien af; te laat als hij al belt; waarschuwen noemt zijn stand', () => {
  const b = maakBewoner(5, 12); b.fase = 'wakker'; b.zietT = 0.8;
  assert.equal(uitkijkEffect(b, 'af'), UITKIJK_TEKST.af); assert.equal(b.zietT, 0); assert.equal(b.afgeleid, AFLEID_S);
  let verstreken = 0; while (bewonerAfgeleid(b, 0.5)) verstreken += 0.5;
  assert.ok(verstreken >= AFLEID_S - 0.5 && verstreken <= AFLEID_S + 0.5, 'hij is zo lang afgeleid als bedoeld');
  const belt = maakBewoner(5, 12); belt.fase = 'belt';
  assert.equal(uitkijkEffect(belt, 'af'), UITKIJK_TEKST.afTelaat); assert.ok(!(belt.afgeleid > 0), 'bellen stop je niet');
  assert.equal(uitkijkEffect(belt, 'waar'), UITKIJK_TEKST.waar);
  const slaap = maakBewoner(5, 3); slaap.fase = 'slaap'; assert.equal(uitkijkEffect(slaap, 'waar'), UITKIJK_TEKST.waarRust);
  assert.equal(uitkijkEffect(null, 'af'), null); assert.equal(uitkijkEffect(b, 'iets'), null);
  // zonder de afleiding wordt hij na REACTIE_S ziende bellend: zo doet de test het verschil zien
  const z = maakBewoner(5, 12); z.fase = 'wakker';
  const inp = { lawaai: 0, afstand: 4, zicht: true, beweegt: false, sluipt: false };
  for (let i = 0; i < 40; i++) bewonerTik(z, inp, REACTIE_S / 20); assert.equal(z.fase, 'belt');
});

// over het net
const INFO = N.handshakeInfo({ tiles: 'abc', story: 'oud' });
const toets = () => ({ wasPressed: () => false, isDown: () => false, axis: () => [0, 0], consume: () => false });
const mkWorld = (extra = {}) => ({ player: { x: 0, y: 0, angle: 0, character: 'tammo', vx: 0, vy: 0 }, companion: { x: 1, y: 1, angle: 0, character: 'anita' }, coop: { local: true }, money: 0, wanted: 0, camYaw: 0, time: 0, clock: 12, messages: [], addMessage(m) { this.messages.push(m); }, input: toets(), vehicles: [], ...extra });
function sessie() {
  const hw = mkWorld();
  N.startHost(hw, INFO, { seed: 5, max: 4 });
  const link = createLink({ latency: 0.03, jitter: 0.01, seed: 3 });
  N.addGuest(hw, link.a);
  const gw = mkWorld({ health: 100, player: { x: 0, y: 0, angle: 0, character: 'anita', vx: 0, vy: 0 } });
  N.startClient(gw, link.b, INFO, {});
  const step = (secs) => { for (let k = 0; k < Math.round(60 * secs); k++) { N.tickCoopNet(hw, 1 / 60); N.tickCoopNet(gw, 1 / 60); link.advance(1 / 60); gw.time += 1 / 60; hw.time += 1 / 60; } };
  step(2);
  return { hw, gw, step };
}
t('over het net: de gast breekt in, de host is uitkijk en leidt de bewoner van de gast af; de host beslist niets', () => {
  const { hw, gw, step } = sessie();
  const ontvangen = []; gw.coopUitkijkOntvang = (s, a) => ontvangen.push([s, a]);
  gw.coopInbraakStuur('open', 4242); step(1);
  assert.ok(hw.inbraakDoor && hw.inbraakDoor.get(1).seed === 4242, 'de host weet dat de gast in 4242 zit');
  const lichaam = figures(hw)[1]; lichaam.x = 3; lichaam.y = 3; hw.player.x = 0; hw.player.y = 0;
  assert.equal(N.uitkijkVerwerk(hw, 0, { a: 'af' }), 1); step(1);
  assert.deepEqual(ontvangen, [[4242, 'af']], 'de gast kreeg het seintje voor zijn woning');
  assert.ok(hw.messages.some((m) => m === UITKIJK_TEKST.gestuurd), 'de host kreeg zijn bevestiging');
});
t('over het net: de gast is uitkijk en de host breekt in; ver weg bereikt niemand', () => {
  const { hw, gw, step } = sessie();
  const lokaal = []; hw.coopUitkijkOntvang = (s, a) => lokaal.push([s, a]);
  noteInbreker(hw, 0, 9001, hw.time); figures(hw)[1].x = 2; figures(hw)[1].y = 1;
  assert.ok(gw.coopUitkijkStuur('waar')); step(1);
  assert.deepEqual(lokaal, [[9001, 'waar']], 'de host (als inbreker) kreeg het seintje lokaal');
  step(UITKIJK_WACHT_S + 1); figures(hw)[1].x = 500; assert.ok(gw.coopUitkijkStuur('af')); step(1);
  assert.equal(lokaal.length, 1, 'te ver weg: geen seintje');
  assert.ok(gw.messages.some((m) => m === UITKIJK_TEKST.niemand), 'de gast hoort dat niemand in de buurt inbreekt');
});

const src = (f) => fs.readFileSync(new URL('../../game/js/' + f, import.meta.url), 'utf8');
t('bedrading: toets, bewoner, host en gast kennen de uitkijk', () => {
  assert.ok(src('main.js').includes('tryUitkijk(world)') && src('coopgastlokaal.js').includes('tryUitkijk(world)'), 'host en gast drukken H');
  assert.ok(src('inbraak.js').includes('bewonerAfgeleid(b, dt)') && src('inbraak.js').includes('!afgeleid &&'), 'een afgeleide bewoner ziet je niet');
  assert.ok(src('inbraak.js').includes('noteInbreker(w, 0, seed, w.time, hoofdspeler(w))'), 'de host als inbreker staat in de lijst');
  assert.ok(src('coopnet.js').includes("'uitkijk': (world, body, van, n) =>") && src('coopnet.js').includes("'uitkijkant': (world, body, van, n) =>"));
});
// golf13: de uitkijk vindt de inbreker ook diep in het pand (binnen een interieur, dezelfde plek in de wereld): de deur telt mee
{
  const w = {}; noteInbreker(w, 2, 22, 100, { x: 0, y: 0 });
  const pos = (s) => ({ 1: { x: 20, y: 0 }, 2: { x: -UITKIJK_REACH + 5, y: 0 } }[s] || null); // 45 m van de inbreker maar 20 m van de deur
  assert.deepEqual(kiesInbrekers(w, 1, pos, 110).map((r) => r.slot), [2], 'de deur van de woning telt: de inbreker staat diep in het pand');
  const w2 = {}; noteInbreker(w2, 2, 22, 100);
  assert.deepEqual(kiesInbrekers(w2, 1, pos, 110), [], 'zonder bekende deur telt alleen de inbreker zelf (zoals voorheen)');
  const w3 = { time: 5 }; verwerkInbraak(w3, 2, inbraakEvent('open', 77), { pos: () => ({ x: 3, y: 4 }) });
  assert.deepEqual([w3.inbraakDoor.get(2).x, w3.inbraakDoor.get(2).y], [3, 4], 'de host onthoudt de deurplek van de gast');
  assert.match(fs.readFileSync(new URL('../../game/js/coopnet.js', import.meta.url), 'utf8'), /verwerkInbraak\(world, van, body, \{ zetWantedVan, wantedVan, pos:/);
  n++;
}
console.log(`inbraakuitkijk_test: ${n} tests ok`);
