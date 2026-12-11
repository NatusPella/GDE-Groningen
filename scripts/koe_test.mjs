// De Koe van Ome Jan (pg_koe.js, G17 #1460): een pure test van de rit, zonder tegels rond Ten Boer. De plekken komen uit koeSitesTo
// (een erf en een schuur 600 m verder), de wereld is een nepwereld zonder gebouwen, de postgamehost vangt de uitslag. Gedekt: naar de
// schuur rijden, Geertje losmaken met E (te voet en vanuit de auto), haar thuisbrengen met een medaille op tijd, de trekker-limo drie keer
// rammen, Durk en Douwe die haar terugpakken als je stilstaat, de sloot na DITCH_AT en de limiet van 420 s.
//   node scripts/koe_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// een echte three.js-scène in node, zoals voetbal_opruimen_test: de schuur, het bord, Geertje en de tweeling komen erin
registerHooks({
  load(url, ctx, next) {
    if (url.endsWith('/game/js/scene3d.js')) {
      const r = next(url, ctx);
      return { ...r, source: String(r.source) + '\nexport function __setScene(s) { scene = s; }\n', shortCircuit: true };
    }
    return next(url, ctx);
  },
});
const THREE = await import('three');
(await import('../game/js/scene3d.js')).__setScene(new THREE.Scene());
const { setPostgameHost } = await import('../game/js/pghost.js');
const { KOE, koeSitesTo, koeBarnTarget } = await import('../game/js/pg_koe.js');

let n = 0, fout = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fout++; console.log('FAIL', naam, '\n  ', e.stack || e.message); } };

let uitslag = [];
setPostgameHost({ finish: (run, res) => { if (!run.done) { run.done = true; uitslag.push(res); } }, say() { return true; }, jelle() {}, setTarget() {}, isPostgameOpen: () => true, esc: (s) => s, startWedstrijd() {} });

// het erf bij (0, 0) met het hek naar het oosten, de schuur 600 m verder naar het oosten (kijkt naar het erf)
const S = { farm: { x: 0, y: 0, a: 0, b: null }, hide: { x: 600, y: 0, a: Math.PI, b: null }, dist: 600 };
koeSitesTo(S);

function maakRun() {
  uitslag = [];
  const auto = { id: 'auto', x: 5, y: 5, angle: 0, speed: 0, halfLen: 2.2, playerOwned: true };
  const speler = { x: 2, y: 2, angle: 0, inVehicle: null };
  const world = { map: { escapeBuilding: (x, y) => [x, y] }, vehicles: [auto], player: speler, time: 0, messages: [], addMessage(m) { this.messages.push(m); } };
  const run = { world, data: {}, done: false, t: 0, lastSay: 0, spot: { data: {} }, ui: { setRows() {}, setSlot() {}, root: {} } };
  assert.equal(KOE.start(run), true, 'de rit start');
  return { run, auto, speler };
}
const invoer = (toets) => ({ wasPressed: (k) => k === toets, consume() {} });
function beeld(run, dt, toets = null) {
  run.t += dt; run.world.time += dt;
  if (toets) KOE.keys(run, invoer(toets));
  KOE.update(run, dt);
}
// rij met de auto (bestuurder) naar een punt met een vaste snelheid; geeft het aantal beelden terug
function rijNaar(run, auto, speler, x, y, v, maxS = 400, stop = () => false) {
  speler.inVehicle = auto;
  const dt = 0.1;
  for (let i = 0; i < maxS / dt && !run.done; i++) {
    const dx = x - auto.x, dy = y - auto.y, d = Math.hypot(dx, dy);
    if (d < 1 || stop()) { auto.speed = 0; return true; }
    const s = Math.min(d, v * dt);
    auto.angle = Math.atan2(dy, dx); auto.speed = v;
    auto.x += (dx / d) * s; auto.y += (dy / d) * s;
    speler.x = auto.x; speler.y = auto.y;
    beeld(run, dt);
  }
  return false;
}
const naarSchuur = (run, auto, speler) => rijNaar(run, auto, speler, 560, 0, 15, 120, () => run.data.stage === 'untie');
function losmaken(run, auto, speler) {
  const c = run.data.cow;
  rijNaar(run, auto, speler, c.x - 5, c.y, 5, 30);
  beeld(run, 0.1, 'e');
}

t('intro en rit: zonder voertuig in de buurt leent Ome Jan je zijn brommer; de schuur is het doel', () => {
  const { run } = maakRun();
  if (run.data.stage === 'intro') beeld(run, 0.1);
  assert.equal(run.data.stage, 'drive');
  assert.deepEqual(koeBarnTarget(S), { x: 600, y: 0, label: 'De schuur van Durk en Douwe' });
  assert.ok(run.data.cow && Math.hypot(run.data.cow.x - 600, run.data.cow.y) < 8, 'Geertje staat bij de schuur');
  assert.ok(run.data.tractor && run.world.vehicles.includes(run.data.tractor), 'de trekker-limo staat bij de schuur');
  assert.equal(run.data.moped, undefined, 'je eigen auto staat vlakbij: geen brommer');
  KOE.stop(run);
  assert.ok(!run.world.vehicles.includes(run.data.tractor), 'stop ruimt de trekker op');
});
t('Geertje losmaken: alleen dichtbij, dan rent ze mee en volgt na de voorsprong de trekker', () => {
  const { run, auto, speler } = maakRun();
  beeld(run, 0.1);
  assert.ok(naarSchuur(run, auto, speler), 'binnen 45 m van de schuur');
  assert.equal(run.data.stage, 'untie');
  beeld(run, 0.1, 'e');
  assert.equal(run.data.stage, 'untie', 'te ver weg: E doet niets');
  losmaken(run, auto, speler);
  assert.equal(run.data.stage, 'escort');
  assert.ok(Math.abs(run.data.chaseAt - (run.t + 6)) < 0.2, 'zes seconden voorsprong');
  KOE.stop(run);
});
t('thuisbrengen: Geertje rent mee, de rit eindigt op het erf met een medaille op tijd', () => {
  const { run, auto, speler } = maakRun();
  beeld(run, 0.1);
  naarSchuur(run, auto, speler);
  losmaken(run, auto, speler);
  rijNaar(run, auto, speler, -10, 0, 12, 200, () => run.data.stage === 'outro');
  assert.equal(run.data.stage, 'outro', `stage ${run.data.stage}, koe op ${Math.round(run.data.cow.x)}`);
  // de outro is een filmpje (of, zonder filmpje, meteen de uitslag)
  for (let i = 0; i < 400 && !run.done; i++) beeld(run, 0.1);
  assert.ok(run.done && uitslag.length === 1, 'na de outro komt de uitslag');
  const r = uitslag[0];
  assert.equal(r.success, true); assert.equal(r.title, 'GEERTJE IS THUIS');
  const par = S.dist / 13 + S.dist / 8.2 + 25;
  assert.equal(r.medal, r.value <= par ? 3 : r.value <= par * 1.35 ? 2 : 1, `tijd ${r.value} tegen par ${par}`);
  assert.deepEqual(r.stats.map((s) => s[0]), ['Tijd', 'Trekker gerammd']);
  KOE.stop(run);
});
t('stilstaan na het losmaken: Durk en Douwe pakken haar terug', () => {
  const { run, auto, speler } = maakRun();
  beeld(run, 0.1);
  naarSchuur(run, auto, speler);
  losmaken(run, auto, speler);
  auto.speed = 0;
  for (let i = 0; i < 600 && !run.done; i++) beeld(run, 0.1);
  assert.equal(uitslag.length, 1);
  assert.equal(uitslag[0].success, false); assert.equal(uitslag[0].medal, 0);
  assert.match(uitslag[0].reason, /hebben Geertje weer/);
  assert.ok(run.data.maxGrab >= 100);
  KOE.stop(run);
});
t('rammen: drie keer hard tegen de trekker en hij geeft het op', () => {
  const { run, auto, speler } = maakRun();
  beeld(run, 0.1);
  naarSchuur(run, auto, speler);
  losmaken(run, auto, speler);
  while (run.t < run.data.chaseAt + 0.5) beeld(run, 0.1);
  for (let k = 0; k < 3 && !run.data.broken; k++) {
    const tr = run.data.tractor;
    speler.inVehicle = auto;
    auto.x = tr.x + 1; auto.y = tr.y; auto.speed = 8;
    beeld(run, 0.1);
    run.t = run.data.ramCool + 0.1; // de afkoeling van 2 s voorbij
  }
  assert.equal(run.data.rams, 3); assert.equal(run.data.broken, true);
  assert.ok(run.world.messages.some((m) => /trekker-limo is kapot/.test(m)));
  KOE.stop(run);
});
t('de trekker rijdt na DITCH_AT (55 s) de sloot in', () => {
  const { run, auto, speler } = maakRun();
  beeld(run, 0.1);
  naarSchuur(run, auto, speler);
  losmaken(run, auto, speler);
  run.data.chaseAt = run.t - 56; // de achtervolging loopt al 56 s
  beeld(run, 0.1);
  assert.equal(run.data.broken, true);
  assert.ok(run.world.messages.some((m) => /sloot/.test(m)));
  KOE.stop(run);
});
t('te lang onderweg (420 s): Geertje is weg', () => {
  const { run } = maakRun();
  beeld(run, 0.1);
  run.data.elapsed = 420;
  beeld(run, 0.1);
  assert.equal(uitslag.length, 1); assert.equal(uitslag[0].success, false); assert.match(uitslag[0].reason, /Te lang onderweg/);
  KOE.stop(run);
});

koeSitesTo(null);
console.log(fout ? `koe_test: ${fout} van ${n} mislukt` : `koe_test: ${n}/${n} ok`);
if (fout) process.exitCode = 1;
