// De verhuizing zelf (sidejob_verhuizing.js, G17 #1460): laden door de speler, de klap bij hard afremmen, aankomen en uitladen, en het loon
// naar hoe heel alles aankwam. Het maatje (Tammo of Tessa) sjouwt mee als hij vlakbij staat. De tweede sjouwer (een gast) staat in
// verhuizing_sjouwer_test. Pure test met een nepcontext zoals sidejobs.js makeCtx hem geeft, zonder wereld of tegels.
//   node scripts/verhuizing_rit_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';

const job = (await import('../game/js/sidejob_verhuizing.js')).default;

let n = 0, fout = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fout++; console.log('FAIL', naam, '\n  ', e.stack || e.message); } };

const ACHTER = { x: -2.8, y: 0 }; // de achterkant van het busje bij (0, 0), hoek 0
function ctx({ maatje = false } = {}) {
  const meld = [];
  const speler = { x: 0, y: -40, angle: 0, inVehicle: null };
  const companion = maatje ? { x: 0, y: -40, angle: 0, state: 'follow', character: 'tammo', carrying: 0 } : null;
  const world = { time: 0, pedestrians: [], map: { escapeBuilding: (x, y) => [x, y] }, player: speler, companion, coopHelpers: () => [], coopMeld() {} };
  const v = { x: 0, y: 0, angle: 0, speed: 0, model: { len: 5 } };
  const c = {
    world, vehicle: v, data: {}, streak: 0, level: 1, owner: 0, done: null, meld, draagt: null,
    msg: (x) => meld.push(x), addMesh: (m) => m, removeMesh: () => {}, track: (p) => p,
    complete: (r) => { c.done = r; }, fail: (w) => { c.done = { fail: w }; }, drop: () => { c.draagt = null; }, carry: (m) => { c.draagt = m; },
  };
  const items = ['doos', 'plant', 'lamp'].map((name, i) => ({ name, frag: 1, size: [0.4, 0.4, 0.4], color: 0xffffff, hp: 100, state: 'old', mesh: null, slot: i }));
  Object.assign(c.data, { items, old: { x: 10, y: 0, face: 0, street: 'Oudestraat' }, new: { x: 400, y: 0, face: 0, street: 'Nieuwestraat', area: 'Paddepoel' }, student: { name: 'Noor', hello: 'Moi!' }, phase: 'load', ped: null, dist: 390, prevSpeed: null, hitAt: -Infinity });
  return { c, speler, v, companion };
}
const ga = (o, x, y) => { o.x = x; o.y = y; };
const staat = (c, s) => c.data.items.filter((x) => x.state === s).length;

function laadAlles(c, speler) {
  for (let k = 0; k < 3 && c.data.phase === 'load'; k++) {
    ga(speler, 10.5, 0);
    if (staat(c, 'old')) assert.equal(job.interact(c), true, 'oppakken bij de oude deur');
    ga(speler, ACHTER.x, ACHTER.y);
    if (staat(c, 'carried')) assert.equal(job.interact(c), true, 'in het busje');
  }
}

t('laden: E bij de oude deur pakt iets, bij de achterkant van het busje gaat het erin; alles erin geeft de rit', () => {
  const { c, speler } = ctx();
  ga(speler, 10.5, 0);
  assert.equal(job.interact(c), true);
  assert.equal(staat(c, 'carried'), 1); assert.ok(c.draagt);
  ga(speler, 6, 0);
  assert.equal(job.interact(c), false, 'nog niet bij het busje');
  ga(speler, ACHTER.x, ACHTER.y);
  assert.equal(job.interact(c), true);
  assert.equal(staat(c, 'van'), 1); assert.equal(c.draagt, null);
  laadAlles(c, speler);
  assert.equal(c.data.phase, 'drive');
  assert.ok(c.meld.some((m) => /Alles ingeladen/.test(m)));
});
t('het maatje sjouwt mee: één ding extra per keer, en zet het zelf in het busje', () => {
  const { c, speler, companion } = ctx({ maatje: true });
  ga(speler, 10.5, 0); ga(companion, 11, 1);
  assert.equal(job.interact(c), true);
  assert.equal(staat(c, 'buddy'), 1, 'het maatje pakt ook iets');
  assert.equal(companion.carrying, 1);
  ga(speler, ACHTER.x, ACHTER.y); job.interact(c);
  ga(companion, ACHTER.x, 0.5); job.update(0.1, c);
  assert.equal(staat(c, 'van'), 2, 'twee dingen in één keer');
  assert.equal(companion.carrying, 0);
});
t('het maatje raakt achter (meer dan 18 m van de speler): wat hij droeg gaat terug op de stapel', () => {
  const { c, speler, companion } = ctx({ maatje: true });
  ga(speler, 10.5, 0); ga(companion, 11, 1);
  job.interact(c);
  assert.equal(staat(c, 'buddy'), 1);
  ga(companion, 60, 60); job.update(0.1, c);
  assert.equal(staat(c, 'buddy'), 0); assert.equal(staat(c, 'old'), 2, 'terug op de stapel'); assert.equal(companion.carrying, 0);
});
t('klap: hard afremmen met spullen achterin kost een stuk; rustig remmen of een tweede klap binnen een seconde niet', () => {
  const { c, speler, v } = ctx();
  laadAlles(c, speler);
  speler.inVehicle = v;
  v.speed = 15; job.update(0.1, c);
  v.speed = 13; c.world.time += 0.1; job.update(0.1, c);
  assert.ok(c.data.items.every((x) => x.hp === 100), 'van 15 naar 13 is rustig');
  v.speed = 5; c.world.time += 0.1; job.update(0.1, c);
  const geraakt = c.data.items.filter((x) => x.hp < 100);
  assert.equal(geraakt.length, 1, 'één ding schuift');
  assert.ok(geraakt[0].hp >= 100 - 26 && geraakt[0].hp <= 100 - 12, `verlies ${100 - geraakt[0].hp}`);
  assert.ok(c.meld.some((m) => /Boem! Achterin schuift/.test(m)));
  v.speed = 15; c.world.time += 0.1; job.update(0.1, c);
  v.speed = 2; c.world.time += 0.1; job.update(0.1, c);
  assert.equal(c.data.items.filter((x) => x.hp < 100).reduce((s, x) => s + (100 - x.hp), 0), 100 - geraakt[0].hp, 'binnen een seconde telt geen tweede klap');
  assert.equal(c.data.broke, true);
});
t('aankomen: uitstappen binnen 16 m van de nieuwe deur zet het uitladen aan', () => {
  const { c, speler, v } = ctx();
  laadAlles(c, speler);
  ga(v, 390, 0); speler.inVehicle = v; job.update(0.1, c);
  assert.equal(c.data.phase, 'drive', 'nog in het busje');
  speler.inVehicle = null; ga(speler, 392, 0); job.update(0.1, c);
  assert.equal(c.data.phase, 'unload');
});
t('uitladen: heel aangekomen betaalt vol met fooi; met schade minder en zonder fooi', () => {
  const run = (schade) => {
    const { c, speler, v } = ctx();
    laadAlles(c, speler);
    if (schade) c.data.items[0].hp = 40;
    c.data.phase = 'unload';
    ga(v, 0, 0); c.data.new = { x: 8, y: 0, face: 0, street: 'Nieuwestraat', area: 'Paddepoel' };
    for (let k = 0; k < 3; k++) {
      ga(speler, ACHTER.x, ACHTER.y); assert.equal(job.interact(c), true, 'uit het busje');
      ga(speler, 8.5, 0); assert.equal(job.interact(c), true, 'voor de deur');
    }
    return c.done;
  };
  const heel = run(false), stuk = run(true);
  assert.ok(heel && heel.flawless === true && heel.tip >= 15, JSON.stringify(heel));
  assert.ok(stuk && stuk.flawless === false && stuk.tip === 0);
  assert.ok(stuk.base < heel.base, 'schade kost loon');
  const avg = (40 + 100 + 100) / 3;
  assert.ok(Math.abs(stuk.base - (45 + 3 * 16 + 390 / 30) * (0.4 + 0.6 * avg / 100)) < 1e-9);
  assert.match(stuk.text, /80% heel/);
});
t('onCarryLost: bij het laden terug op de stapel, bij het uitladen terug in het busje', () => {
  const { c, speler } = ctx();
  ga(speler, 10.5, 0); job.interact(c);
  job.onCarryLost(c);
  assert.equal(staat(c, 'old'), 3);
  c.data.phase = 'unload'; for (const it of c.data.items) it.state = 'van';
  ga(speler, ACHTER.x, ACHTER.y); job.interact(c);
  assert.equal(staat(c, 'carried'), 1);
  job.onCarryLost(c);
  assert.equal(staat(c, 'van'), 3);
});

console.log(fout ? `verhuizing_rit_test: ${fout} van ${n} mislukt` : `verhuizing_rit_test: ${n}/${n} ok`);
if (fout) process.exitCode = 1;
