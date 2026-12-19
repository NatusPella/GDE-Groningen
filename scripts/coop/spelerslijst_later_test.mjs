// Samen spelen (#1737): een gast die al in de sessie zit krijgt de spelers die LATER aansluiten (of weggaan) in zijn lijst.
// Echte net/hub.js, session.js, codec en memtransport; daarna de echte coopnet.js-kant (startHost, startClient, tickCoopNet).
//   node scripts/coop/spelerslijst_later_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createLink, makeRng } from '../../game/js/net/memtransport.js';
import { HostHub } from '../../game/js/net/hub.js';
import { ClientSession } from '../../game/js/net/session.js';
import { leesLijstEvent } from '../../game/js/coopplayers.js';
import * as N from '../../game/js/coopnet.js';

let n = 0, fails = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL ' + naam + '\n  ' + String(e.stack || e.message).split('\n').slice(0, 7).join('\n  ')); } };
const INFO = { game: 'gde', proto: 2, version: 'x', tiles: '-', story: 'oud' };

function kamer(max = 8) {
  const sim = { applyInput() {}, snapshot: () => ({ players: [], shared: { money: 0, wanted: 0, clock: 0 }, mission: { stage: 0, state: 'none', present: 0 }, entities: [] }), fullState: () => ({}) };
  const hub = new HostHub({ info: INFO, seed: 1, sim, max, caps: [], rand: makeRng(5), onJoin() {}, onLeave() {} });
  const gasten = [], links = [];
  const add = (wish, seed = 40 + gasten.length) => {
    const l = createLink({ latency: 0.03, seed }); hub.accept(l.a);
    const c = new ClientSession(l.b, { info: { ...INFO, char: wish }, caps: [] }, makeRng(seed));
    const lijsten = []; c.onevent = (b) => { const x = leesLijstEvent(b); if (x) lijsten.push(x); };
    gasten.push({ c, lijsten, l }); links.push(l); return gasten[gasten.length - 1];
  };
  const step = (sec, dt = 1 / 30) => { for (let i = 0; i < sec / dt; i++) { hub.tick(dt); for (const g of gasten) g.c.tick(dt); for (const l of links) l.advance(dt); } };
  return { hub, add, step, gasten };
}
const laatste = (g) => g.lijsten.at(-1);

t('gast 1 krijgt gast 2 en gast 3 in zijn lijst als zij later aansluiten', () => {
  const r = kamer(); const g1 = r.add(); r.step(2);
  assert.equal(laatste(g1).spelers.length, 2);
  const g2 = r.add('sanne'); r.step(2);
  assert.equal(laatste(g1).spelers.length, 3, 'gast 1 ziet gast 2: ' + JSON.stringify(laatste(g1).spelers.map((s) => s.char)));
  const g3 = r.add('bram'); r.step(2);
  assert.equal(laatste(g1).spelers.length, 4); assert.equal(laatste(g2).spelers.length, 4); assert.equal(laatste(g3).spelers.length, 4);
});
t('vertrek en wegvallen: gast 1 ziet dat gast 2 weg is (lost, daarna verwijderd)', () => {
  const r = kamer(); const g1 = r.add(); const g2 = r.add('sanne'); r.step(2);
  assert.equal(laatste(g1).spelers.length, 3);
  g2.c.leave(); r.step(2);
  assert.equal(laatste(g1).spelers.length, 2, 'na vertrek: ' + laatste(g1).spelers.length);
});
t('een gast die laat aansluit krijgt de bestaande lijst, ook als de hub al lang draait', () => {
  const r = kamer(); r.add(); r.add('sanne'); r.step(30);
  const laat = r.add('bram'); r.step(2);
  assert.equal(laatste(laat).spelers.length, 4);
});
t('#1737: zit de betrouwbare wachtrij van gast 1 vol op het moment dat gast 2 aansluit, dan komt de lijst alsnog aan zodra de wachtrij leeg raakt', () => {
  const r = kamer(); const g1 = r.add(); r.step(2);
  assert.equal(laatste(g1).spelers.length, 2);
  g1.l.set({ loss: 1 }); // gast 1 hoort even niets (zijn hoofdthread zit vast): niets wordt bevestigd
  for (let i = 0; i < 40; i++) r.hub.announce({ k: 'melding', tekst: 'x' });
  const g2 = r.add('sanne'); r.step(1.5);
  assert.equal(laatste(g2).spelers.length, 3, 'gast 2 krijgt zijn lijst');
  g1.l.set({ loss: 0 }); r.step(6);
  assert.equal(laatste(g1).spelers.length, 3, 'gast 1 krijgt de lijst met gast 2 nadat zijn wachtrij leegloopt: ' + laatste(g1).spelers.length);
  const g3 = r.add('bram'); r.step(2);
  assert.equal(laatste(g1).spelers.length, 4);
});
t('de hub geeft een fout bij het sturen van de lijst niet stil op: begrensd en zichtbaar (geen lege catch)', () => {
  const src = fs.readFileSync(new URL('../../game/js/net/hub.js', import.meta.url), 'utf8');
  const blok = src.slice(src.indexOf('_stuurLijst()'), src.indexOf('tick(dt)'));
  assert.ok(!/catch \(e\) \{\s*(\/\*[^*]*\*\/)?\s*\}/.test(blok), 'geen lege catch in _stuurLijst');
});
console.log(`spelerslijst_later_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
