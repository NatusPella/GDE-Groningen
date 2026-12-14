// De Elf Bruggenrace solo (pg_bruggenrace.js, G17 #1460): een pure test van het einde. Een nepwereld en een nep-postgamehost; de boot
// vaart langs de echte Diepenringroute (rondvaartchase.js, zonder kaart). Onder de laatste brug door is de finish: sneller dan Jelle en
// onder de goudtijd is goud, sneller dan Jelle is zilver, na Jelle is brons zonder winst; te lang onderweg of uitgestapt is verloren.
// Sinds #443 riep niemand end() meer in solo: de race liep door tot de limiet. Dit bewaakt dat.
//   node scripts/bruggenrace_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';

const { setPostgameHost } = await import('../game/js/pghost.js');
const { BRUGGEN } = await import('../game/js/pg_bruggenrace.js');
const { routeAt, rondvaartWaypoints, diepenringProgress, ROUTE_LENGTH } = await import('../game/js/rondvaartchase.js');

let n = 0, fout = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fout++; console.log('FAIL', naam, '\n  ', e.stack || e.message); } };

let uitslag = [];
setPostgameHost({ finish: (run, res) => { if (!run.done) { run.done = true; uitslag.push(res); } }, jelle() {}, setTarget() {}, say() {}, isPostgameOpen: () => false, esc: (s) => s, startWedstrijd() {} });

// zoals BRUGGEN.start de data zet, zonder wereld, boten in de scène of publiek
function maakRun() {
  const cps = [];
  let vias = [];
  for (const wp of rondvaartWaypoints()) { if (wp.via) { vias.push(wp); continue; } cps.push({ x: wp.x, y: wp.y, bridge: wp.bridge, s: diepenringProgress(wp.x, wp.y).s, path: vias }); vias = []; }
  const s0 = diepenringProgress(cps[0].x, cps[0].y).s - 40;
  const q0 = routeAt(s0);
  const boot = { id: 'b0', x: q0.x, y: q0.y, angle: q0.a, speed: 0 };
  const jv = { id: 'jv', x: 0, y: 0, angle: 0, speed: 0 };
  const speler = { inVehicle: boot, x: boot.x, y: boot.y };
  const world = { vehicles: [jv], time: 0, player: speler, addMessage() {} };
  const len = cps[cps.length - 1].s - s0;
  const run = { world, t: 0, lastSay: 0, done: false, ui: { setRows() {}, setSlot() {}, root: {} } };
  run.data = { online: false, deeln: [{ slot: 0, naam: 'Jij', boot, cp: 0, ps: s0, pi: null, klaar: false, tijd: null }], cps, jv, js: s0 + 7, jspeed: 0, jfin: null, s0, len,
    gold: len / (8.3 * 1.07), elapsed: 0, go: true, count: 0, pos: 1, said: 1, bijna: false, pubStart: null, pubFinish: null };
  return { run, boot, speler };
}
// vaar met een vaste snelheid langs de route tot de race klaar is (of de veiligheidsgrens)
function vaar(v, { uitstappen = false } = {}) {
  uitslag = [];
  const { run, boot, speler } = maakRun();
  if (uitstappen) speler.inVehicle = null;
  let s = run.data.s0;
  const dt = 0.1;
  for (let i = 0; i < 9000 && !run.done; i++) {
    s = Math.min(ROUTE_LENGTH, s + v * dt);
    const q = routeAt(s);
    boot.x = q.x; boot.y = q.y; boot.angle = q.a;
    run.world.time += dt; run.t += dt;
    BRUGGEN.update(run, dt);
  }
  return { run, res: uitslag[0] };
}

t('snel (12 m/s): onder de laatste brug door is de finish, goud en gewonnen, ruim voor de limiet', () => {
  const { run, res } = vaar(12);
  assert.ok(res, 'de race eindigt');
  assert.equal(res.success, true); assert.equal(res.medal, 3);
  assert.ok(res.value < run.data.gold, `tijd ${res.value} onder de goudtijd ${run.data.gold}`);
  assert.equal(run.data.deeln[0].cp, run.data.cps.length, 'alle bruggen gehad');
  assert.equal(res.lower, true);
  assert.deepEqual(res.stats.map((s) => s[0]), ['Tijd', 'Goud onder']);
});
t('net sneller dan Jelle (8,7 m/s) maar boven de goudtijd: zilver', () => {
  const { run, res } = vaar(8.7);
  assert.ok(res, 'de race eindigt');
  assert.equal(res.success, true, res.reason);
  assert.equal(res.medal, 2, `tijd ${res.value} tegen goud ${run.data.gold}`);
});
t('trager dan Jelle: brons, niet gewonnen, en de reden noemt Jelle', () => {
  const { res } = vaar(6);
  assert.ok(res, 'de race eindigt');
  assert.equal(res.success, false); assert.equal(res.medal, 1);
  assert.match(res.reason, /Jelle was eerder binnen/);
});
t('stilliggen: na de limiet verloren zonder medaille', () => {
  const { res } = vaar(0);
  assert.ok(res, 'de race eindigt');
  assert.equal(res.success, false); assert.equal(res.medal, 0);
  assert.match(res.reason, /Te lang onderweg/);
});
t('uit de boot gestapt: na tien seconden verloren', () => {
  const { run, res } = vaar(12, { uitstappen: true });
  assert.ok(res, 'de race eindigt');
  assert.equal(res.success, false); assert.match(res.reason, /uit de boot/);
  assert.ok(run.data.elapsed < 15, `na ${run.data.elapsed} s`);
});
t('debugWin eindigt met goud (dezelfde end())', () => {
  uitslag = [];
  const { run } = maakRun();
  BRUGGEN.debugWin(run);
  assert.equal(uitslag.length, 1); assert.equal(uitslag[0].medal, 3); assert.equal(uitslag[0].success, true);
});

// #1699: hulp bij vastlopen en de gids langs het water (zonder wereld; de echte fysica staat in bruggenrace_haalbaar_test)
const PG = await import('../game/js/pg_bruggenrace.js');
t('vastgelopen: na 8 s zonder 4 m vooruit staat de boot weer op de vaarlijn, met een melding', () => {
  const { run, boot } = maakRun();
  const d = run.data, p = d.deeln[0], meld = [];
  const w = { map: null, addMessage: (m) => meld.push(m), coopMeld() {} };
  p.ps = d.s0 + 100; boot.x = 1e6; boot.y = 1e6;
  d.elapsed = 100;
  assert.equal(PG.herstelVastgelopen(w, d, p, boot, true), false, 'eerste tik zet alleen de meting');
  d.elapsed = 100 + PG.VAST_NA - 1; assert.equal(PG.herstelVastgelopen(w, d, p, boot, true), false, 'nog geen 8 s');
  d.elapsed = 100 + PG.VAST_NA + 0.1; assert.equal(PG.herstelVastgelopen(w, d, p, boot, true), true, 'na 8 s teruggezet');
  const q = routeAt(d.s0 + 94);
  assert.ok(Math.hypot(boot.x - q.x, boot.y - q.y) < 0.01 && boot.speed === 0, 'de boot staat 6 m eerder op de lijn');
  assert.match(meld[0], /Vastgelopen/);
  // direct opnieuw klem: nu een stuk verder, voorbij de plek die klemde
  boot.x = 1e6; d.elapsed += PG.VAST_NA + 0.1; PG.herstelVastgelopen(w, d, p, boot, true);
  assert.ok(Math.hypot(boot.x - routeAt(d.s0 + 108).x, boot.y - routeAt(d.s0 + 108).y) < 0.01 || p.ps > d.s0 + 100, 'de tweede keer vlak erna gaat het vooruit');
});
t('vastgelopen: vooruitgang, een lege boot of een afgeronde deelnemer wordt niet teruggezet', () => {
  const { run, boot } = maakRun();
  const d = run.data, p = d.deeln[0], w = { addMessage() {}, coopMeld() {} };
  d.elapsed = 10; p.ps = 100; PG.herstelVastgelopen(w, d, p, boot, true);
  d.elapsed = 14; p.ps = 106; PG.herstelVastgelopen(w, d, p, boot, true); // 6 m vooruit: de meting begint opnieuw
  d.elapsed = 21; assert.equal(PG.herstelVastgelopen(w, d, p, boot, true), false);
  d.elapsed = 40; assert.equal(PG.herstelVastgelopen(w, d, p, boot, false), false, 'niemand in de boot (een gast die nog niet instapte)');
  p.klaar = true; d.elapsed = 99; assert.equal(PG.herstelVastgelopen(w, d, p, boot, true), false);
});
t('gids: het eerstvolgende routepunt dat 30 m of meer voor je ligt, anders de brug', () => {
  const cp = { x: 9, y: 9, s: 240, path: [{ x: 1, y: 1, s: 100 }, { x: 2, y: 2, s: 170 }] };
  assert.equal(PG.gidsDoel(cp, 40).x, 1);
  assert.equal(PG.gidsDoel(cp, 90).x, 2, 'het punt op 100 m ligt nog geen 30 m voor je');
  assert.equal(PG.gidsDoel(cp, 150), cp, 'geen routepunt meer voor je: de brug zelf');
  assert.equal(PG.gidsDoel(cp, 40), PG.gidsDoel(cp, 41), 'hetzelfde object, zodat setTarget niet elke tik wisselt');
  assert.equal(PG.gidsDoel(null, 0), null);
});

console.log(fout ? `bruggenrace_test: ${fout} van ${n} mislukt` : `bruggenrace_test: ${n}/${n} ok`);
if (fout) process.exitCode = 1;
