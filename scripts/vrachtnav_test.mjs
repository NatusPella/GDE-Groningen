// Vrachtnavigatie (#1574): routevolging, afslagen, afwijking en aankomst. Pure test.
//   node scripts/vrachtnav_test.mjs
import assert from 'node:assert/strict';
import * as N from '../game/js/vrachtnav.js';

let n = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); process.exitCode = 1; } };
// 1000 m naar het oosten, dan 800 m naar het noorden (linksaf, y omhoog), dan 600 m naar het oosten (rechtsaf)
const r = N.makeRoute([{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 800 }, { x: 1600, y: 800 }]);

t('route: lengte, dubbele en kapotte punten genegeerd', () => {
  assert.equal(r.length, 2400);
  assert.equal(N.makeRoute([{ x: 0, y: 0 }, { x: 0.1, y: 0 }, { x: NaN, y: 3 }, null, { x: 10, y: 0 }]).pts.length, 2);
  assert.equal(N.makeRoute(null).length, 0);
});
t('afslagen: links en rechts herkend, rechtdoor niet, keren wel', () => {
  const tn = N.turnsOf(r);
  assert.deepEqual(tn.map((x) => x.dir), ['links', 'rechts']);
  assert.equal(N.turnsOf(N.makeRoute([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 200, y: 5 }])).length, 0);
  assert.equal(N.turnsOf(N.makeRoute([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 4 }]))[0].dir, 'keren');
});
t('volgen: voortgang, rest, aanwijzing', () => {
  const f = N.follow(r, { x: 500, y: 2 });
  assert.equal(f.ok, true); assert.ok(Math.abs(f.s - 500) < 1);
  assert.ok(Math.abs(f.remaining - 1900) < 2);
  assert.equal(f.next.dir, 'links'); assert.ok(Math.abs(f.next.dist - 500) < 2);
  assert.match(f.text, /^Over 500 m sla linksaf/);
  assert.equal(f.offRoute, false); assert.equal(f.arrived, false);
});
t('vlak voor de afslag: Nu', () => {
  assert.match(N.follow(r, { x: 985, y: 0 }).text, /^Nu: sla linksaf/);
});
t('eerste afslag voorbij: de tweede is de volgende', () => {
  assert.equal(N.follow(r, { x: 1000, y: 400 }).next.dir, 'rechts');
});
t('van de route af en herberekenen na drie seconden', () => {
  const f = N.follow(r, { x: 500, y: 200 });
  assert.equal(f.offRoute, true); assert.match(f.text, /nieuwe uit/);
  assert.equal(N.needsReroute(f, 1), false); assert.equal(N.needsReroute(f, 3), true);
});
t('aankomst', () => {
  const f = N.follow(r, { x: 1590, y: 802 });
  assert.equal(f.arrived, true); assert.equal(f.text, 'Je bent er.');
});
t('voortgang loopt niet terug', () => {
  assert.ok(N.follow(r, { x: 100, y: 0 }, { lastS: 900 }).s >= 900);
});
t('ongeldige route of positie breekt niet', () => {
  assert.equal(N.follow(null, { x: 0, y: 0 }).arrived, true);
  assert.equal(N.follow(N.makeRoute([]), { x: 0, y: 0 }).ok, false);
  assert.doesNotThrow(() => N.follow(r, { x: NaN, y: NaN }));
});
t('aankondigingsniveaus', () => {
  assert.deepEqual([700, 450, 150, 50, NaN].map(N.announceLevel), [0, 1, 2, 3, 0]);
});
t('routekeuze: tolvrij is langer en gratis', () => {
  const [snel, vrij] = N.routeOptions(40);
  assert.ok(snel.toll > 0 && vrij.toll === 0 && vrij.km > snel.km && vrij.etaS > snel.etaS);
  assert.equal(N.routeOptions(3)[0].toll, 0);
  assert.equal(N.routeOptions(NaN)[0].km, 0);
});
t('bordtekst', () => {
  assert.equal(N.signLabel('Assen', 32000), 'Assen 32 km');
  assert.equal(N.signLabel('Haren', 800), 'Haren 800 m');
});
// De route over het wegennet (truckpathing.js): een klein net met een afslag, daarna volgen met vrachtnav.
import * as RG from '../game/js/roadgraph.js';
import { routeBetween } from '../game/js/truckpathing.js';
t('zonder wegennet: een rechte lijn', () => {
  const r = routeBetween(0, 0, 500, 0);
  assert.equal(r.real, false); assert.equal(r.route.length, 500);
});
t('met een wegennet: de route volgt de weg om de hoek en vrachtnav ziet de afslag', () => {
  // een L-vormig net: 600 m naar het oosten, daarna 400 m naar het noorden (y omhoog)
  RG.setRoadNet([{ pts: [[0, 0], [600, 0]], kind: 5, w: 6 }, { pts: [[600, 0], [600, 400]], kind: 5, w: 6 }]);
  const r = routeBetween(5, 3, 598, 395);
  assert.equal(r.real, true);
  assert.ok(r.route.length > 950 && r.route.length < 1100, String(r.route.length));
  const tn = N.turnsOf(r.route);
  assert.equal(tn.length >= 1 && tn[0].dir, 'links');
  assert.match(N.follow(r.route, { x: 300, y: 1 }).text, /linksaf/);
  assert.equal(N.follow(r.route, { x: 598, y: 394 }).arrived, true);
});
t('een punt ver van elke weg: terugval op de rechte lijn', () => {
  const r = routeBetween(5, 3, 90000, 90000);
  assert.equal(r.real, false);
});
t('de afslagstem: een zin per niveau en richting, getallen uitgeschreven, en de lijst heeft elke zin precies een keer (#1574)', () => {
  assert.equal(N.spreekZin({ level: 1, dir: 'rechts' }), 'Over vijfhonderd meter: sla rechtsaf.');
  assert.equal(N.spreekZin({ level: 3, dir: 'keren' }), 'Over zestig meter: keer om.');
  assert.equal(N.spreekZin({ nu: true, dir: 'links' }), 'Nu: sla linksaf.');
  assert.equal(N.spreekZin({ level: 0 }), '', 'geen niveau, geen zin');
  assert.equal(N.spreekZin({ arrived: true }), 'Je bent er.');
  const alle = N.alleSpreekZinnen();
  assert.equal(new Set(alle).size, alle.length); assert.equal(alle.length, 14);
  assert.ok(alle.every((z) => !/\d/.test(z)), 'een stem krijgt geen cijfers');
  assert.ok(!alle.some((z) => /\b(host|tomtom|google)\b/i.test(z)));
});
console.log(`vrachtnav_test: ${n} tests`);
