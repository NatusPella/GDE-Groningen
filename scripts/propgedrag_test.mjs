// Gedrag van props bij het breken (wereldfysica, golf5-h1): een gemapte lantaarn heeft twee eigenaars (straatmeubilair en nachtverlichting)
// en valt als paal om; een tweede prop met dezelfde sleutel breekt mee.
//   node scripts/propgedrag_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const B = await import('../game/js/breakables.js');
const JS = fileURLToPath(new URL('../game/js/', import.meta.url));
const bron = (f) => fs.readFileSync(JS + f, 'utf8');
let n = 0;
const lopend = [];
const fout = (naam, e) => { console.log('FAIL', naam, '\n  ', String(e && e.message).split('\n')[0]); process.exitCode = 1; };
const t = (naam, f) => { n++; try { const r = f(); if (r && r.then) lopend.push(r.catch((e) => fout(naam, e))); } catch (e) { fout(naam, e); } };

t('een gemapte lantaarn heeft een vallende paal (furniturePiece kent lamp)', () => {
  const src = bron('streetfurniture3d.js');
  const piece = src.slice(src.indexOf('function furniturePiece')) + src.match(/const PIECE_GEO = \{[^}]*\}/)[0];
  // elke niet-vaste soort die furnitureColliders maakt heeft een losse kopie, of is een bekende uitzondering
  for (const kind of ['vangrail', 'hek', 'bord', 'bench', 'bin', 'rail', 'lamp']) {
    assert.ok(piece.includes(`'${kind}'`) || new RegExp('\\b' + kind + ':').test(piece), `${kind} heeft geen losse kopie`);
  }
});

t('breekt de ene helft van een lantaarn, dan breekt de andere mee (zelfde sleutel)', () => {
  const key = 'lamp@100,100';
  let aanBreak = 0, aanRestore = 0, bBreak = 0, bRestore = 0;
  const a = B.makeProp('lamp', 10, 10, { key, onBreak: () => { aanBreak++; }, onRestore: () => { aanRestore++; } });
  const b = B.makeProp('lamp', 10, 10, { key, onBreak: () => { bBreak++; }, onRestore: () => { bRestore++; } });
  assert.ok(B.addProp(a) && B.addProp(b));
  const world = { player: { x: 10, y: 10 }, time: 1, vehicles: [], particles: [], audioEvents: [], addMessage() {} };
  B.resolvePropCollisions([], world); // zet de wereld voor breakProp
  const gevonden = B.propsNearInto(10, 10, 0.5, []);
  assert.equal(gevonden.length, 2, 'twee props op één plek');
  try { B.breakProp(a, { vx: 3, vy: 0, nx: 1, ny: 0, speed: 8, lift: 0.5, byPlayer: false }); } catch (e) { /* spawnBody heeft geen scène in node */ }
  assert.equal(aanBreak, 1);
  assert.equal(bBreak, 1, 'de tweede eigenaar hoort ook dat het ding kapot is');
  assert.equal(B.propsNearInto(10, 10, 0.5, []).length, 0, 'geen onzichtbare paal over');
  assert.ok(B.restorePropByKey(key));
  assert.equal(aanRestore + bRestore, 2, 'bij het terugkomen herstelt ook de tweede eigenaar');
});

// --- klasse R: een lage heg remt en stopt niet; een hoge heg breekt ---
const { Vehicle } = await import('../game/js/vehicle.js');
const { hedgeEntrySpeed, hedgeDragSpeed, HEDGE_BRAKE } = await import('../game/js/impactclasses.js');
const model = { name: 'auto', len: 4.2, wid: 1.8, maxSpeed: 50, accel: 10, brake: 20, turnRate: 2.5 };
function rijHeg(speed, soft, tag, y) {
  const key = `${tag}@0,${y * 10}`;
  const p = soft ? B.addStaticCollider('heg', 0, y, 0.4, 1.5, Math.PI / 2, false, 0.9) : B.makeProp('heg', 0, y, { half: 1.5, angle: Math.PI / 2, key });
  if (soft) p.soft = true; else B.addProp(p);
  const v = new Vehicle(-3, y, 0, model);
  v.speed = speed;
  const world = { player: { x: 0, y }, time: 1, vehicles: [v], particles: [], audioEvents: [], addMessage() {} };
  for (let i = 0; i < 30; i++) { v.x += Math.cos(v.angle) * v.speed * 0.05; B.resolvePropCollisions([v], world); }
  return { v, p, key };
}
t('een lage heg remt de auto en stopt hem niet', () => {
  const r = rijHeg(12, true, 'hedge', 40);
  assert.ok(r.v.x > 1, 'de auto rijdt erdoorheen, x=' + r.v.x.toFixed(2));
  assert.ok(r.v.hedgeT > 0, 'de rem staat aan voor vehicle.js');
  assert.ok(r.v.speed < 12 * 0.75, 'hij verloor snelheid bij binnenkomst: ' + r.v.speed.toFixed(2));
  assert.ok(!B.isPropBroken(r.key), 'een lage heg breekt niet');
  assert.ok(r.p.cell, 'en blijft staan');
});
t('een lopende speler loopt door een lage heg', () => {
  const p = B.addStaticCollider('heg', 100, 100, 0.4, 1.5, 0, false, 0.9); p.soft = true;
  const [x, y] = B.resolveWalkerProps(100, 100.1, 0.3, 0, 0);
  assert.ok(Math.hypot(x - 100, y - 100.1) < 1e-9, 'niet weggeduwd');
});
t('een hoge heg (klasse M) breekt boven 4 m/s en stopt eronder', () => {
  const hard = rijHeg(9, false, 'hedge', 80);
  assert.ok(B.isPropBroken(hard.key) && hard.v.x > 1, 'op 9 m/s breekt hij en rijdt de auto door');
  const zacht = rijHeg(2, false, 'hedge', 120);
  assert.ok(!B.isPropBroken(zacht.key) && zacht.v.x < 0, 'op 2 m/s stopt de auto');
});
t('de heg-remfuncties en de haak in vehicle.js', () => {
  assert.equal(hedgeEntrySpeed(10), 7);
  assert.equal(hedgeDragSpeed(3, 1), 3, 'onder stapvoets blijft staan');
  assert.equal(hedgeDragSpeed(20, 0.5), 20 - HEDGE_BRAKE.drag * 0.5);
  assert.equal(hedgeDragSpeed(-8, 1), -HEDGE_BRAKE.top, 'achteruit werkt ook');
  assert.match(bron('vehicle.js'), /hedgeDragSpeed\(this\.speed, dt\)/);
});

// --- schoppen: één grens voor wie loopt ---
t('lichte rommel (klasse L) schop je weg terwijl je loopt, zwaarder spul niet', () => {
  assert.ok(!/p\.mass > 20/.test(bron('breakables.js')) && !/WALK_KICK_MASS = \d/.test(bron('breakables.js')), 'geen eigen getal meer in breakables.js');
  const world = { player: { x: 300, y: 300 }, time: 5, vehicles: [], particles: [], audioEvents: [], addMessage() {} };
  B.resolvePropCollisions([], world);
  const kliko = B.makeProp('kliko', 300, 300, {}); B.addProp(kliko);
  const bank = B.makeProp('bench', 310, 300, { half: 0.7 }); B.addProp(bank);
  try { B.resolveWalkerProps(300 - 0.2, 300, 0.3, 3, 0, { byPlayer: true }); } catch (e) { /* spawnBody zonder scène */ }
  assert.ok(B.isPropBroken(kliko.key), 'een kliko van 25 kg vliegt weg');
  const [x] = B.resolveWalkerProps(310 - 0.2, 300, 0.3, 3, 0, { byPlayer: true });
  assert.ok(!B.isPropBroken(bank.key) && x < 310, 'een bank van 60 kg blijft staan en houdt je tegen');
});

t('dode botscode is weg en blijft weg (muurtegels van het land, de muurduw in collision.js)', () => {
  const walls = bron('countrywalls.js');
  for (const naam of ['setTileWalls', 'clearTileWalls', 'wallTileCount']) assert.ok(!walls.includes('function ' + naam), naam + ' bestaat nog');
  assert.ok(!/pushOutOfWalls/.test(bron('collision.js')), 'collision.js duwt niet meer uit lege muurtegels');
});

t('een kogel dooft een lantaarn (onShot) en laat de paal staan; een donkere lamp krijgt alleen een tik', () => {
  const world = { player: { x: 700, y: 700 }, time: 9, vehicles: [], particles: [], audioEvents: [], addMessage() {} };
  B.resolvePropCollisions([], world);
  let aan = true, aanroepen = 0;
  const lamp = B.makeProp('lamp', 700, 700, { key: 'lamp@7000,7000', onShot: () => { aanroepen++; if (!aan) return false; aan = false; return true; } });
  B.addProp(lamp);
  assert.equal(B.shootProp(lamp, 1, 0, true), false, 'de paal valt niet om');
  assert.ok(!B.isPropBroken(lamp.key) && lamp.cell, 'de lantaarn blijft staan');
  assert.equal(aanroepen, 1); assert.equal(aan, false, 'de lamp is uit');
  assert.equal(B.shootProp(lamp, 1, 0, true), false);
  assert.equal(aanroepen, 2); assert.ok(!B.isPropBroken(lamp.key));
  assert.match(bron('nightlights3d.js'), /onShot:/, 'nightlights3d.js zet de haak op de lampprop');
});

t('het rood-witte hek van een wereldeinde is vast over de hele wegbreedte', async () => {
  const M = await import('../game/js/ommelandprops3d.js');
  for (const kind of ['bord', 'fries']) {
    const hw = 3;
    const p = M.buildProp(kind, { hw }, { sign: ['Doodlopende weg'] });
    const rij = p.solids.filter((s) => Math.abs(s[0] - (kind === 'bord' ? 1.5 : 2.5)) < 1e-6); // de cirkels op de hekplaats
    assert.ok(rij.length >= 8, kind + ': een rij cirkels over het hek, kreeg ' + rij.length);
    const zs = rij.map((s) => s[1]).sort((a, b) => a - b);
    assert.ok(zs[0] <= -hw && zs[zs.length - 1] >= hw, kind + ': van rand tot rand');
    for (let i = 1; i < zs.length; i++) assert.ok(zs[i] - zs[i - 1] <= 0.8 + 1e-9, kind + ': geen gat waar een auto doorheen past');
  }
});

t('de pionnen hebben een sleutel in de vorm die naar gasten gaat (soort@x10,y10)', async () => {
  const X = await import('../game/js/coopextra.js');
  assert.ok(X.KAPOT_SOORTEN.includes('pion'));
  const src = bron('pionnen3d.js');
  assert.match(src, /key: pionKey\(p\.x, p\.y\)/);
  assert.ok(!/startsWith\(`pion\$\{id\}-`\)/.test(src), 'de oude eigen sleutelvorm is weg');
  assert.ok(B.brokenKeysNear, 'brokenKeysNear bestaat');
  const world = { player: { x: 0, y: 0 }, time: 1, vehicles: [], particles: [], audioEvents: [], addMessage() {} };
  B.resolvePropCollisions([], world);
  const p = B.makeProp('chair', 40, 40, { key: B.propKey('pion', 40, 40) });
  B.addProp(p);
  try { B.breakProp(p, { vx: 2, vy: 0, nx: 1, ny: 0, speed: 3, lift: 0.3, byPlayer: false }); } catch (e) { /* spawnBody zonder scène */ }
  const lijst = B.brokenKeysNear([{ x: 40, y: 40 }], 5);
  assert.equal(lijst.length, 1); assert.equal(lijst[0].kind, 'pion', 'brokenKeysNear herkent de pionsleutel');
});

await Promise.all(lopend);
console.log('propgedrag_test: ' + n + ' controles' + (process.exitCode ? ' (FOUT)' : ' ok'));
