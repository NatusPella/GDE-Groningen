// Het containerlabyrint (M13) ligt op de plek waar de containers staan (#928):
// de missie stuurde je naar container 4471, maar die stond 260 m van de kade in
// het weiland. containerplan.js is de ene bron voor de missiestappen en de
// rekwisieten (containerterminal.js); deze test houdt die twee bij elkaar.
//   node scripts/containerplan_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { wgsToWorld } from '../game/js/rdnew.js';
import { M13_QUAY, M13_CRANE, M13_CONTAINER, M13_PAPERS, M13_LAMMERT, M13_FIELD, M13_CRANE_FLOOR_CENTER, M13_FENCE, M13_ROWS_Y, M13_ANCHOR_WGS, m13Waypoint, m13RowGap, M13_MAX_ANCHOR_DIST, M13_MAX_CRANE_DIST, M13_FIELD_SIZE, M13_CRANE_FLOOR_SIZE, m13OnPavement, m13InStack, m13SightBlocked, CONTAINER_STACKS, CABLE_REELS, m13Problems, m13Footprints, shiftM13Plan, applyM13Shift, m13DecisionReady, M13_DECIDE_RADIUS_M } from '../game/js/containerplan.js';
import { spotProblems, spotClear, nearestClearSpot } from '../game/js/missionplace.js';

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };
const lees = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

t('de plekken hangen aan één anker bij de oostkade, niet 260 m het land in', () => {
  const [bx, by] = wgsToWorld(...M13_ANCHOR_WGS);
  assert.deepEqual([...M13_ANCHOR_WGS], [53.4432, 6.8562]);
  assert.equal(M13_CONTAINER.x, bx + 18.8);
  assert.equal(M13_CONTAINER.y, by - 40);
  assert.equal(M13_CRANE.x, bx + 11);
  assert.equal(M13_CRANE.y, by + 18);
  assert.equal(M13_QUAY.x, bx + 6);
  assert.equal(M13_LAMMERT.x, bx + 6);
  for (const p of [M13_QUAY, M13_CRANE, M13_CONTAINER, M13_PAPERS, M13_LAMMERT]) assert.ok(Math.hypot(p.x - bx, p.y - by) <= M13_MAX_ANCHOR_DIST, 'binnen bereik van het anker');
});

t('29-11: start, container en Lammert staan bij de kraan, op de verharding van de terminal (geen weiland ver achter de kaderweg)', () => {
  for (const [n, p] of [['kade', M13_QUAY], ['container', M13_CONTAINER], ['papieren', M13_PAPERS], ['Lammert', M13_LAMMERT]]) {
    assert.ok(Math.hypot(p.x - M13_CRANE.x, p.y - M13_CRANE.y) <= M13_MAX_CRANE_DIST, n + ' bij de kraan');
    assert.ok(m13OnPavement(p.x, p.y), n + ' op de verharding');
  }
  // de stapels liggen op het veld
  for (const c of CONTAINER_STACKS) assert.ok(m13OnPavement(c.x - c.lengte / 2 + 0.5, c.y) && m13OnPavement(c.x + c.lengte / 2 - 0.5, c.y), 'de stapel ligt op het veld');
  assert.deepEqual([...M13_FIELD_SIZE], [17, 38]);
  assert.deepEqual([...M13_CRANE_FLOOR_SIZE], [16, 48]);
  assert.ok(m13OnPavement(M13_CRANE.x, M13_CRANE.y), 'de kraan staat op de kadevloer');
  assert.ok(!m13OnPavement(M13_FIELD.x + 60, M13_FIELD.y + 90), 'de oude startplek (weiland) telt niet als verhard');
});

// #1485: M13 was in 20 s klaar: alles lag binnen 20 m van elkaar en de terugweg had geen bewaker. Nu een langer plan langs de kade.
t('#1485: de wegen zijn lang genoeg voor bewakers (sluiproutes vanaf 12 m) en Lammert staat aan de andere kant van de stapels', () => {
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  assert.ok(d(M13_QUAY, M13_CRANE) >= 20, 'start tot kraan: ' + d(M13_QUAY, M13_CRANE).toFixed(0));
  assert.ok(d(M13_CRANE, M13_PAPERS) >= 45, 'kraan tot container: ' + d(M13_CRANE, M13_PAPERS).toFixed(0));
  assert.ok(d(M13_PAPERS, M13_LAMMERT) >= 40, 'container tot Lammert: ' + d(M13_PAPERS, M13_LAMMERT).toFixed(0));
  // alle vier de rijen liggen tussen de container en Lammert (de terugweg gaat door het labyrint)
  assert.equal(M13_ROWS_Y.length, 4);
  for (const y of M13_ROWS_Y) assert.ok(y > M13_PAPERS.y && y < M13_LAMMERT.y, 'rij tussen container en Lammert');
  // de deur met de papieren ligt naast de blauwe bak, niet erin, en dichtbij genoeg voor het tikspel (3,2 m)
  assert.ok(!m13InStack(M13_PAPERS.x, M13_PAPERS.y, 0.3), 'de papierenplek is vrij');
  const blauw = CONTAINER_STACKS.find((c) => c.kleur === '#2d6a86');
  assert.ok(M13_PAPERS.x - (blauw.x + blauw.lengte / 2) < 3, 'de deur zit aan de kop van 4471');
});

t('#1485: elke rij laat één beloopbaar gat (na de botsrand van de bakken nog minstens 2,8 m), steeds op een andere plek', () => {
  const x0 = M13_FENCE.x0, x1 = M13_FENCE.x1, gaten = [];
  for (const y of M13_ROWS_Y) {
    const rij = CONTAINER_STACKS.filter((c) => !c.stapel && Math.abs(c.y - y) < 0.01).map((c) => [c.x - c.lengte / 2, c.x + c.lengte / 2]).sort((a, b) => a[0] - b[0]);
    assert.ok(rij.length >= 1);
    const randen = [x0, ...rij.flat(), x1], open = [];
    for (let i = 0; i < randen.length; i += 2) if (randen[i + 1] - randen[i] > 1) open.push([randen[i], randen[i + 1]]);
    assert.equal(open.length, 1, 'één gat per rij op y ' + y.toFixed(0));
    const [a, b] = open[0];
    // een bak botst als capsule: 1,22 m voorbij de kop; een gat tegen het hek verliest alleen aan de bakkant
    const vrij = (b - a) - (a > x0 + 0.5 ? 1.22 : 0) - (b < x1 - 0.5 ? 1.22 : 0);
    assert.ok(vrij >= 2.8, 'het gat is beloopbaar: ' + vrij.toFixed(1) + ' m');
    gaten.push((a + b) / 2);
  }
  for (let i = 1; i < gaten.length; i++) assert.ok(Math.abs(gaten[i] - gaten[i - 1]) > 3, 'het gat verspringt (zigzag)');
});

t('#1485: de marker wijst door de gaten van de rijen, heen en terug, en nooit dwars door een container (spelbot 09-12 liep tegen de stapels)', () => {
  const loop = (van, naar) => {
    let p = { ...van }; const stukken = [];
    for (let i = 0; i < 20; i++) {
      const w = m13Waypoint(p, naar);
      assert.ok(!m13SightBlocked(p.x, p.y, w.x, w.y), `stuk ${i} loopt niet door een bak`);
      assert.equal(w.label, naar.label, 'de marker houdt het label van het doel');
      stukken.push(w);
      if (w.x === naar.x && w.y === naar.y) return stukken;
      p = { x: w.x, y: w.y };
    }
    assert.fail('het doel wordt niet bereikt');
  };
  const heen = loop(M13_CRANE, { ...M13_PAPERS, label: 'Container 4471' });
  assert.ok(heen.length >= 8, 'door alle vier de gaten: ' + heen.length);
  loop(M13_PAPERS, { ...M13_LAMMERT, label: 'Lammert' });
  // wie buiten het hek staat (oost of west, voorbij de stapels), gaat eerst om naar de ingang aan de zuidkant
  for (const x of [M13_FENCE.x1 + 20, M13_FENCE.x0 - 2]) {
    const w = m13Waypoint({ x, y: M13_PAPERS.y }, M13_PAPERS);
    assert.ok(w.x > M13_FENCE.x1 || w.x < M13_FENCE.x0, 'eerst langs de buitenkant van het hek');
    loop({ x, y: M13_PAPERS.y }, { ...M13_PAPERS, label: 'Container 4471' });
  }
  // wie 2 m voor het gat blijft staan (de marker is dan al 'bereikt'), krijgt de plek net erdoor (spelbot 09-12)
  const [r1, r2] = M13_ROWS_Y, g2 = m13RowGap(r2);
  const door = m13Waypoint({ x: g2.x + 1.8, y: r2 + 2.6 + 0.8 }, M13_PAPERS);
  assert.ok(Math.abs(door.y - (r2 - 3.2)) < 1e-9, 'door het gat van rij 2: ' + (door.y - r2).toFixed(1));
  void r1;
  // de gaten zijn beloopbaar, ook na de botsrand van de bakken
  for (const y of M13_ROWS_Y) assert.ok(m13RowGap(y).half * 2 >= 2.8, 'gat op ' + y.toFixed(0));
  assert.match(lees('missions.js'), /def\.heist\.bare && S\.target\) return m13Waypoint\(hoofdspeler\(world\), S\.target\)/, 'de missiemarker gebruikt hem');
});

t('#1485: een bewaker kijkt niet door een container, wel langs de gang', () => {
  const [r1, r2] = M13_ROWS_Y;
  const midden = (M13_FENCE.x0 + M13_FENCE.x1) / 2;
  assert.ok(m13SightBlocked(midden - 4, r1 + 3, midden - 4, r1 - 3), 'dwars door rij 1');
  assert.ok(!m13SightBlocked(M13_FENCE.x0 + 1, (r1 + r2) / 2, M13_FENCE.x1 - 1, (r1 + r2) / 2), 'langs de gang tussen rij 1 en 2');
  assert.ok(m13InStack(CONTAINER_STACKS[0].x, CONTAINER_STACKS[0].y), 'midden in 4471');
  assert.ok(!m13InStack(M13_LAMMERT.x, M13_LAMMERT.y), 'Lammert staat niet in een bak');
  // de bovenste laag telt niet mee (dezelfde plek als de bak eronder)
  assert.ok(CONTAINER_STACKS.some((c) => c.stapel === 1));
});

t('er staat een blauwe en een rode container om 4471 te herkennen', () => {
  assert.ok(CONTAINER_STACKS.length >= 10, 'een veld vol stapels');
  const blauw = CONTAINER_STACKS.filter((c) => c.kleur === '#2d6a86');
  const rood = CONTAINER_STACKS.filter((c) => c.kleur === '#d55e00');
  assert.equal(blauw.length, 1);
  assert.ok(rood.length >= 1, 'de blauwe staat naast de rode');
  assert.ok(blauw[0].lengte >= 12, 'een echte zeecontainer is 12 m');
  for (const c of CONTAINER_STACKS) {
    assert.ok(Math.abs(c.x - M13_FIELD.x) <= M13_FIELD_SIZE[0] / 2 && Math.abs(c.y - M13_FIELD.y) <= M13_FIELD_SIZE[1] / 2, 'de stapel staat op het veld');
    assert.ok(c.stapel >= 0 && c.stapel <= 1);
  }
  assert.ok(CABLE_REELS.length >= 2, 'de kabelrollen staan bij de kraan');
});

t('de missie gebruikt dezelfde plekken als de rekwisieten', () => {
  const missie = lees('missions_nieuw.js');
  assert.match(missie, /import \{ M13_QUAY, M13_CRANE, M13_PAPERS, M13_LAMMERT, shiftM13Plan, applyM13Shift, m13DecisionReady \} from '\.\/containerplan\.js'/);
  assert.match(missie, /start: \{ \.\.\.M13_QUAY \}/);
  assert.match(missie, /target: \{ \.\.\.M13_CRANE, label: 'De kraan aan de kade' \}/);
  assert.match(missie, /target: \{ \.\.\.M13_PAPERS, label: 'Container 4471' \}/);
  assert.match(missie, /target: \{ \.\.\.M13_LAMMERT, label: 'Lammert, aan de kade' \}/);
  assert.ok(!/spotAt\(53\.4440, 6\.8560, 260, 40\)/.test(missie), 'geen losse offset meer');
});

t('de rekwisieten bouwen de stapel, de kraan en de rollen op die plekken', () => {
  const bron = lees('containerterminal.js');
  assert.match(bron, /import \{ M13_CRANE, CONTAINER_STACKS, CABLE_REELS, M13_FIELD_SIZE, M13_CRANE_FLOOR_SIZE, M13_FIELD, M13_CRANE_FLOOR_CENTER, M13_FENCE, M13_QUAY \} from '\.\/containerplan\.js'/);
  assert.match(bron, /for \(const c of CONTAINER_STACKS\) stapel\(root, c\)/);
  assert.match(bron, /kraan\(root\)/);
  assert.match(bron, /addStaticCollider\('container', c\.x, c\.y/);
  assert.match(lees('heist.js'), /placeContainerTerminal\(world, THREE\)/, 'de bare-missie zet de rekwisieten neer');
  // #1485: het hek om het veld (west, noord, oost) en de bewakers die niet door de stapels kijken
  assert.match(bron, /hekLijn\(g, F\.x0, F\.y0, F\.x0, y1\)/);
  assert.match(bron, /hekLijn\(g, F\.x0, F\.y0, F\.x1, F\.y0\)/);
  assert.match(bron, /hekLijn\(g, F\.x1, F\.y0, F\.x1, y1\)/);
  assert.match(lees('heist.js'), /H && H\.bare && m13SightBlocked\(ax, ay, bx, by\)/);
  assert.match(lees('heist.js'), /H && H\.bare && m13InStack\(x, y, 0\.3\)/);
});

t('de kabelhaspel krijgt zijn straal uit het plan, niet het hele rolobject (NaN-geometrie bij de start van M13, #955)', () => {
  const bron = lees('containerterminal.js');
  assert.ok(bron.includes("prop(g, 'kabelhaspel', r.x, r.y, 0, { schaal: r.r / 1.2 })"));
});

t('#1328: de loskade komt uit het prop-register, zonder losse dozen of cilinders, en staat op de grond', () => {
  const bron = lees('containerterminal.js').replace(/\/\/.*$/gm, '');
  assert.ok(!/new T\.(BoxGeometry|CylinderGeometry|SphereGeometry)/.test(bron), 'geen losse primitieven in de scenecode');
  for (const id of ['container20', 'container40', 'havenkraan', 'havenhek', 'lichtmast', 'heftruck', 'kabelhaspel', 'bolder']) {
    assert.ok(bron.includes(`'${id}'`), id + ' staat op de kade');
    assert.ok(lees('propregister.js').includes(`  ${id}: {`), id + ' staat in het register');
  }
  assert.match(bron, /VOERTUIG_REGISTER\.truck\.model/, 'de vrachtwagen komt uit het voertuigregister');
  assert.match(bron, /map\.surfaceAt\(x, y, st\)/, 'de hoogte komt uit de ene hoogtevraag van de kaart');
  assert.match(bron, /verharding\(root, M13_FIELD\.x, M13_FIELD\.y, \.\.\.M13_FIELD_SIZE\)/, 'de verharding ligt over het containerveld uit m13Footprints');
});

// Een nagebootste map met dezelfde vragen als TileWorld: een weg, een gebouw en een waterstrook (NIET de echte wereld).
const rechthoek = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const nepMap = (o = {}) => ({
  roadsNear: () => o.roads || [], buildingsNear: () => o.buildings || [], waterNear: () => o.water || [], flatWaterNear: () => [], railNear: () => o.rails || [],
});

t('spotProblems herkent weg, gebouw, water en spoor, en spotClear houdt ruimte', () => {
  const m = nepMap({
    roads: [{ pts: [[0, 0], [100, 0]], width: 6 }], buildings: [{ pts: rechthoek(40, 20, 60, 30) }],
    water: [{ pts: rechthoek(-50, -50, -10, 50) }], rails: [{ pts: [[0, 80], [100, 80]] }],
  });
  assert.deepEqual(spotProblems(m, 50, 1), ['weg']);
  assert.deepEqual(spotProblems(m, 50, 25), ['gebouw']);
  assert.deepEqual(spotProblems(m, -30, 10), ['water']);
  assert.deepEqual(spotProblems(m, 50, 80.5), ['spoor']);
  assert.deepEqual(spotProblems(m, 50, 50), []);
  assert.ok(!spotClear(m, 50, 5, 3), 'te dicht bij de weg met ruimte');
  assert.ok(spotClear(m, 50, 50, 5));
});

t('nearestClearSpot kiest de dichtstbijzijnde vrije plek, steeds dezelfde', () => {
  const m = nepMap({ roads: [{ pts: [[-200, 0], [200, 0]], width: 6 }] });
  const a = nearestClearSpot(m, 10, 0, { r: 4 }), b = nearestClearSpot(m, 10, 0, { r: 4 });
  assert.deepEqual(a, b, 'deterministisch');
  assert.ok(Math.abs(a.y) >= 3 + 4 - 1e-6 && a.moved <= 10, 'net naast de weg');
  assert.equal(nearestClearSpot(m, 0, 40, { r: 4 }).moved, 0, 'een vrije plek blijft staan');
  assert.equal(nearestClearSpot(nepMap({ water: [{ pts: rechthoek(-1e4, -1e4, 1e4, 1e4) }] }), 0, 0, { maxD: 30 }), null, 'niets vrij: null');
});

t('een plan op een weg wordt als groep verschoven en past daarna, met dezelfde uitkomst voor iedereen', () => {
  // de container van het oude plan lag op een weg: dezelfde situatie nagebootst
  const weg = { pts: [[M13_CONTAINER.x - 200, M13_CONTAINER.y], [M13_CONTAINER.x + 200, M13_CONTAINER.y]], width: 6 };
  const m = nepMap({ roads: [weg] });
  const voor = m13Problems(m);
  assert.ok(voor.some(([naam]) => naam === 'container'), 'de container staat op de weg');
  const s1 = shiftM13Plan(m), s2 = shiftM13Plan(m);
  assert.ok(s1 && s2 && s1.dx === s2.dx && s1.dy === s2.dy, 'dezelfde verschuiving bij elke aanroep');
  assert.ok(Math.hypot(s1.dx, s1.dy) <= 120);
  const alles = [M13_QUAY, M13_CRANE, M13_CONTAINER, M13_PAPERS, M13_LAMMERT, M13_FIELD, M13_CRANE_FLOOR_CENTER, ...CONTAINER_STACKS, ...CABLE_REELS];
  const kopie = alles.map((p) => [p.x, p.y]), hek = { ...M13_FENCE };
  try {
    applyM13Shift(s1);
    assert.deepEqual(m13Problems(m), [], 'na de verschuiving staat alles vrij');
    assert.equal(shiftM13Plan(m), null, 'een geldig plan blijft staan');
  } finally {
    alles.forEach((p, i) => { p.x = kopie[i][0]; p.y = kopie[i][1]; });
    Object.assign(M13_FENCE, hek);
  }
  assert.equal(shiftM13Plan(nepMap()), null, 'een lege map vraagt niets');
});

t('de voetafdrukken dekken kraan, rollen, stapel, pad en kadevloer', () => {
  const namen = new Set(m13Footprints().map(([n]) => n));
  for (const n of ['kade', 'Lammert', 'kraan', 'kabelrol', 'container', 'pad', 'kadevloer', 'papieren']) assert.ok(namen.has(n), n);
});

t('de beslissing over de verschuiving wacht op voltooide rijen over de hele zoekstraal (host en gast gelijk)', () => {
  const tileIndexOf = (x, y) => [Math.floor(x / 1000), Math.floor(y / 1000)];
  const c = { x: 5500, y: 5500 };
  const R = M13_DECIDE_RADIUS_M;
  assert.ok(R >= 120, 'minstens de zoekstraal van shiftM13Plan (maxD 120)');
  // alle negen tegels rond het plan klaar
  const alle = new Set();
  for (const dx of [-R, 0, R]) for (const dy of [-R, 0, R]) alle.add(tileIndexOf(c.x + dx, c.y + dy).join(','));
  const klaar = { tileRowsDone: (i, j) => alle.has(`${i},${j}`) };
  assert.equal(m13DecisionReady(klaar, c, tileIndexOf), true);
  // een tegel die al resident is maar waarvan de rijen nog in de wachtrij staan, telt niet (de oude test keek naar resident)
  const half = { resident: alle, tileRowsDone: (i, j) => alle.has(`${i},${j}`) && !(i === 5 && j === 5) };
  assert.equal(m13DecisionReady(half, c, tileIndexOf), false, 'een half gevulde tegel: nog niet beslissen');
  // zonder tileRowsDone (een kaart zonder wachtrij): resident
  assert.equal(m13DecisionReady({ resident: alle }, c, tileIndexOf), true);
  assert.equal(m13DecisionReady({ resident: new Set() }, c, tileIndexOf), false);
  // dezelfde (volledige) gegevens geven host en gast dezelfde verschuiving
  const a = shiftM13Plan(nepMap()), b = shiftM13Plan(nepMap());
  assert.deepEqual(a, b);
  assert.equal(m13DecisionReady(null, c, tileIndexOf), false);
});

// Op de echte kaart (alleen als de wereldtegels er zijn; GDE_WORLD_DIR of game/world): de hele plek is vrij en niet op weiland.
const { findWorldDir, loadWorldMap, useAt, distToWater } = await import('./world/mission_prop_lib.mjs');
const wereld = findWorldDir();
if (!wereld) console.log('niet op de echte kaart gemeten: geen wereldtegels lokaal');
else t('echte kaart: plan vrij van weg, water, gebouw, spoor; start, container en Lammert bij de kraan, op verhard terrein, niet op weiland of akker', () => {
  const map = loadWorldMap(wereld, M13_CRANE.x, M13_CRANE.y, 400);
  assert.deepEqual(m13Problems(map), []);
  assert.equal(shiftM13Plan(map), null, 'het plan hoeft niet te verschuiven');
  assert.ok(distToWater(map, M13_CRANE.x, M13_CRANE.y) <= 60, 'de kraan staat aan het water');
  for (const p of [M13_QUAY, M13_CONTAINER, M13_PAPERS, M13_LAMMERT]) {
    assert.ok(Math.hypot(p.x - M13_CRANE.x, p.y - M13_CRANE.y) <= M13_MAX_CRANE_DIST);
    assert.ok(m13OnPavement(p.x, p.y));
    assert.ok(!['weide', 'akker', 'boomgaard'].includes(useAt(map, p.x, p.y)), 'geen weiland');
    assert.ok(distToWater(map, p.x, p.y) >= 6, 'niet op de kaderand');
  }
});

console.log(`containerplan_test: ${n}/${n} ok`);
