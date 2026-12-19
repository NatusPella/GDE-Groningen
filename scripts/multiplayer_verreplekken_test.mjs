// Host en gast op verre plekken (#1661, Samen spelen): twee spelers meer dan 5 km uit elkaar. Pure coöp-test zonder netwerk en zonder scène:
//  - de breekmelding (kapotlijst en kapotslag, coopextra.js) gaat per gast alleen over wat bij die gast in de buurt kapotging;
//  - elke gast heeft zijn eigen geheugen (een verandering bij de ene speler ververst de lijst van de andere niet);
//  - de voetgangers en de bomen stromen rond elke speler en niet ertussen (kiesVoetgangers, streamTreeProps);
//  - een gast breekt alleen wat bij hem is ingeladen (breakPropByKey), de rest volgt bij de volgende melding.
//   node scripts/multiplayer_verreplekken_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import * as X from '../game/js/coopextra.js';
import { kiesVoetgangers } from '../game/js/coopworld.js';
import { leesKapotslag } from '../game/js/kapotrichting.js';

const B = await import('../game/js/breakables.js');
const { streamTreeProps } = await import('../game/js/treeprops.js');
let n = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { console.log('FAIL', naam, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join('\n  ')); process.exitCode = 1; } };

const HOST = { x: 100, y: 100 };           // de speler van wie het spel opende
const GAST = { x: 7100, y: 100 };          // een gast, 7 km verderop (meer dan 5 km)
assert.ok(Math.hypot(GAST.x - HOST.x, GAST.y - HOST.y) > 5000);
const world = { player: { ...HOST }, coopPartners: [{ slot: 1, ...GAST }], time: 1, vehicles: [], particles: [], audioEvents: [], pedestrians: [], wildlife: [], addMessage() {} };

const keyA = 'bin@1000,1000', keyB = 'bin@71000,1000';
B.addProp(B.makeProp('bin', HOST.x, HOST.y, { key: keyA }));
B.addProp(B.makeProp('bin', GAST.x, GAST.y, { key: keyB }));
B.resolvePropCollisions([], world);
const stuk = (key, x, y) => { const p = B.findProps(x, y, 2).find((q) => q.key === key); assert.ok(p, 'prop bestaat ' + key); try { B.breakProp(p, { vx: 3, vy: 0, nx: 1, ny: 0, speed: 8, lift: 0.5, byPlayer: false }); } catch (e) { /* geen scène in node */ } };
stuk(keyA, HOST.x, HOST.y); stuk(keyB, GAST.x, GAST.y);
const DEPS = { gebroken: B.brokenKeysNear };
const lijst = (u) => (u.kapot || []).map((k) => `${X.KAPOT_SOORTEN[k.soort]}@${k.x10},${k.y10}`);

t('beide bakken zijn kapot', () => { assert.ok(B.isPropBroken(keyA) && B.isPropBroken(keyB)); });

t('de breekmelding voor de gast gaat alleen over zijn eigen buurt; die voor de host ook', () => {
  const g = X.nieuwGeheugen(), h = X.nieuwGeheugen();
  const vanGast = X.verzamelExtra(world, [GAST], g, DEPS), vanHost = X.verzamelExtra(world, [HOST], h, DEPS);
  assert.deepEqual(lijst(vanGast), [keyB], 'de gast hoort alleen over zijn eigen bak');
  assert.deepEqual(lijst(vanHost), [keyA], 'de host alleen over de zijne');
});

t('een bericht dat beide spelers dekt (bij = twee lichamen) noemt beide breuken', () => {
  const u = X.verzamelExtra(world, [HOST, GAST], X.nieuwGeheugen(), DEPS);
  assert.deepEqual(lijst(u).sort(), [keyA, keyB].sort());
});

t('elke gast heeft zijn eigen geheugen: verandering bij de ene ververst de andere niet', () => {
  const g1 = X.nieuwGeheugen(), g2 = X.nieuwGeheugen();
  X.verzamelExtra(world, [GAST], g1, DEPS); X.verzamelExtra(world, [HOST], g2, DEPS);
  assert.equal(X.verzamelExtra(world, [GAST], g1, DEPS).kapot, null, 'niets nieuws bij de gast');
  assert.equal(X.verzamelExtra(world, [HOST], g2, DEPS).kapot, null, 'niets nieuws bij de host');
  const keyC = 'bin@1500,1000';
  B.addProp(B.makeProp('bin', 150, 100, { key: keyC })); stuk(keyC, 150, 100);
  world.time += 0.5;
  assert.ok(X.verzamelExtra(world, [HOST], g2, DEPS).kapot, 'een nieuwe breuk bij de host verandert zijn lijst');
  assert.equal(X.verzamelExtra(world, [GAST], g1, DEPS).kapot, null, 'de gast ver weg krijgt geen nieuwe lijst');
});

t('de kapotslag (valrichting) gaat alleen naar wie er vlakbij is', () => {
  const nieuw = 'bin@1200,1000';
  B.addProp(B.makeProp('bin', 120, 100, { key: nieuw })); stuk(nieuw, 120, 100);
  const dichtbij = X.verzamelExtra(world, [HOST], X.nieuwGeheugen(), DEPS), ver = X.verzamelExtra(world, [GAST], X.nieuwGeheugen(), DEPS);
  const slag = (u) => u.misc.find((m) => m.tag === X.MISC_KAPOTSLAG);
  assert.ok(slag(dichtbij), 'wie er vlakbij is krijgt de valrichting');
  const verKeys = slag(ver) ? [...leesKapotslag(slag(ver).data, X.KAPOT_SOORTEN).keys()] : [];
  assert.ok(!verKeys.includes(nieuw), 'de gast ver weg krijgt de valrichting van een breuk bij de host niet');
  assert.ok([...leesKapotslag(slag(dichtbij).data, X.KAPOT_SOORTEN).keys()].includes(nieuw), 'en wie er vlakbij is wel');
});

t('voetgangers worden gekozen rond elke speler en niet ertussen', () => {
  const peds = [{ x: 105, y: 100, state: 'wander', health: 30 }, { x: 7105, y: 100, state: 'wander', health: 30 }, { x: 3600, y: 100, state: 'wander', health: 30 }];
  const gekozen = kiesVoetgangers({ time: 1, pedestrians: peds }, [HOST, GAST]).map((k) => k.p);
  assert.ok(gekozen.includes(peds[0]) && gekozen.includes(peds[1]), 'bij elke speler');
  assert.ok(!gekozen.includes(peds[2]), 'halverwege bij niemand');
  assert.deepEqual(kiesVoetgangers({ time: 1, pedestrians: peds }, [GAST]).map((k) => k.p), [peds[1]], 'alleen rond de gast');
});

t('de bomen stromen rond de host en de gast op 7 km, en niet ertussen', () => {
  const bomen = [[100, 100, 'linde', 20], [7100, 100, 'linde', 20], [3600, 100, 'linde', 20]];
  const w = { map: { treesNear: (x, y, r) => bomen.filter((b) => Math.hypot(b[0] - x, b[1] - y) <= r) } };
  streamTreeProps(w, 0, 0, [HOST, GAST]);
  const gevonden = (x) => B.findProps(x, 100, 3).filter((p) => p.kind === 'tree').length;
  assert.equal(gevonden(100), 1); assert.equal(gevonden(7100), 1); assert.equal(gevonden(3600), 0);
  streamTreeProps(w, 0, 0, [HOST]);
  assert.equal(gevonden(7100), 0, 'valt de gast weg, dan ruimt zijn buurt op');
});

t('de gast breekt alleen wat bij hem is ingeladen; de rest volgt bij een volgende melding', () => {
  const key = 'kist@72000,2000';
  assert.equal(B.breakPropByKey(key, 7200, 200), false, 'niet ingeladen: nog niets te breken');
  B.addProp(B.makeProp('bin', 7200, 200, { key: 'bin@72000,2000' }));
  assert.equal(B.breakPropByKey('bin@72000,2000', 7200, 200, 1, 0, 6), true, 'ingeladen: wel');
  assert.ok(B.isPropBroken('bin@72000,2000'));
});

t('een breuk bij een gast blijft staan zolang de gast er is, ook als de opener ver weg is', () => {
  const alsGastWeg = { ...world, coopPartners: [] };
  world.time = 2000; // ruim na het herstellen
  B.respawnCheck(world);
  assert.ok(B.isPropBroken(keyB), 'de gast staat er nog');
  alsGastWeg.time = 3000; B.respawnCheck(alsGastWeg);
  assert.ok(!B.isPropBroken(keyB), 'is de gast weg, dan komt hij terug');
});

console.log('multiplayer_verreplekken_test: ' + n + ' controles' + (process.exitCode ? ' (FOUT)' : ' ok'));
