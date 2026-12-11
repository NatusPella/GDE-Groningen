// Het Fierljep-duel (pg_fierljep.js, G17 #1460): een pure test van de duelregels, zonder sprong in beeld. Een nep-postgamehost vangt de
// uitslag; de fasen worden via FIERLJEP.update en FIERLJEP.keys gedreven, zoals het spel ze aanroept. Gedekt: de twee timingbalken en het
// klimmen, Jelle antwoordt één keer als je hem net voorbij sprong, na drie sprongen is het klaar, en de medaille (plons, korter dan Jelle,
// verder dan Jelle, verder met een bijna perfecte sprong). De sprong zelf (fierljep.js poleVault) heeft een scène nodig en valt erbuiten.
//   node scripts/fierljep_duel_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';

const { setPostgameHost } = await import('../game/js/pghost.js');
const { FIERLJEP } = await import('../game/js/pg_fierljep.js');

let n = 0, fout = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fout++; console.log('FAIL', naam, '\n  ', e.stack || e.message); } };

let uitslag = [];
setPostgameHost({ finish: (run, res) => { if (!run.done) { run.done = true; uitslag.push(res); } }, jelle() {}, setTarget() {}, say() {}, isPostgameOpen: () => false, esc: (s) => s, startWedstrijd() {} });

const WIDTH = 10, GOLD_BONUS = 6.6;
const spot = { name: 'het Hoornsediep', width: WIDTH, runup: { x: 0, y: 0 }, from: { x: 5, y: 0 }, to: { x: 15, y: 0 }, dir: { x: 1, y: 0 } };
function maakRun(extra = {}) {
  uitslag = [];
  const run = { world: { addMessage() {}, time: 0 }, done: false, t: 0, lastSay: 0, ui: { setRows() {}, setSlot() {}, root: { hidden: false } } };
  run.data = { s: spot, look: {}, yaw: 0, phase: 'aim1', attempt: 0, best: 0, jbest: WIDTH + 2.2 + 4, jumps: [], width: WIDTH, needle: 0, q: [], vault: null, wait: 0, me: null, jl: null, ...extra };
  return run;
}
// één beeld met of zonder druk op Spatie (keys leest de invoer, update speelt de fase)
const invoer = (druk) => ({ wasPressed: (k) => druk && k === ' ', consume() {} });
function beeld(run, dt, druk = false) { FIERLJEP.keys(run, invoer(druk)); FIERLJEP.update(run, dt); }

t('aanloop: een druk met de streep in het midden geeft een hoge kwaliteit en gaat naar de tweede balk', () => {
  const run = maakRun({ phase: 'aim1', needleT: 0 }); // sin(0) = 0: de streep staat in het midden
  beeld(run, 0, true);
  assert.equal(run.data.phase, 'aim2');
  assert.ok(run.data.q[0] > 0.95, `kwaliteit ${run.data.q[0]}`);
});
t('polsstok pakken: een druk aan de rand van de balk geeft een lage kwaliteit en gaat naar het klimmen', () => {
  const run = maakRun({ phase: 'aim2', q: [1], needleT: 0.25 }); // sin(0,25 x 2 pi) = 1: de streep staat aan de rand
  beeld(run, 0, true);
  assert.equal(run.data.phase, 'climb');
  assert.ok(run.data.q[1] < 0.05, `kwaliteit ${run.data.q[1]}`);
  assert.equal(run.data.taps, 0);
});
t('klimmen: elke druk telt zolang de klimtijd loopt', () => {
  const run = maakRun({ phase: 'climb', q: [1, 1], taps: 0, climbT: 2.2 });
  for (let i = 0; i < 10; i++) beeld(run, 0.1, true);
  assert.equal(run.data.phase, 'climb');
  assert.equal(run.data.taps, 10);
  assert.ok(Math.abs(run.data.climbT - 1.2) < 1e-9);
});
t('wachten: tijdens de wachttijd verandert er niets, ook niet met een druk', () => {
  const run = maakRun({ phase: 'aim1', wait: 0.5, needleT: 0 });
  beeld(run, 0.1, true);
  assert.equal(run.data.phase, 'aim1'); assert.equal(run.data.q.length, 0);
});
t('Jelle antwoordt één keer als je hem bij de tweede sprong net voorbij bent', () => {
  const run = maakRun({ phase: 'next', attempt: 2, best: WIDTH + 2.2 + 5, jbest: WIDTH + 2.2 + 4 });
  beeld(run, 0.1);
  assert.equal(run.data.phase, 'jelle'); assert.equal(run.data.answered, true);
  const r2 = maakRun({ phase: 'next', attempt: 2, best: WIDTH + 2.2 + 5, jbest: WIDTH + 2.2 + 4, answered: true });
  beeld(r2, 0.1);
  assert.equal(r2.data.phase, 'aim1', 'een tweede keer antwoordt hij niet');
  const r3 = maakRun({ phase: 'next', attempt: 1, best: WIDTH + 2.2 + 5 });
  beeld(r3, 0.1);
  assert.equal(r3.data.phase, 'aim1', 'na de eerste sprong nog niet');
  assert.equal(uitslag.length, 0);
});
t('na drie sprongen is het klaar: plons is geen medaille', () => {
  const run = maakRun({ phase: 'next', attempt: 3, best: 0 });
  beeld(run, 0.1);
  assert.equal(uitslag.length, 1);
  const r = uitslag[0];
  assert.equal(r.success, false); assert.equal(r.medal, 0); assert.equal(r.value, undefined);
  assert.match(r.reason, /Drie keer plons\. Het Hoornsediep kent je nu/);
});
t('korter dan Jelle: niet gewonnen, geen zilver of goud', () => {
  const run = maakRun({ phase: 'next', attempt: 3, best: WIDTH + 2.2 + 2, jbest: WIDTH + 2.2 + 4 });
  beeld(run, 0.1);
  const r = uitslag[0];
  assert.equal(r.success, false); assert.ok(r.medal <= 1, `medaille ${r.medal}`);
  assert.match(r.reason, /Jelle sprong verder/);
  assert.equal(r.lower, false);
});
t('verder dan Jelle: zilver; met een bonus vanaf 6,6 m: goud', () => {
  let run = maakRun({ phase: 'next', attempt: 3, best: WIDTH + 2.2 + 5, jbest: WIDTH + 2.2 + 4 });
  beeld(run, 0.1);
  assert.equal(uitslag[0].success, true); assert.equal(uitslag[0].medal, 2);
  run = maakRun({ phase: 'next', attempt: 3, best: WIDTH + 2.2 + GOLD_BONUS + 0.01, jbest: WIDTH + 2.2 + 4 });
  beeld(run, 0.1);
  assert.equal(uitslag[0].success, true); assert.equal(uitslag[0].medal, 3);
  assert.deepEqual(uitslag[0].stats.map((s) => s[0]), ['Jouw beste', 'Jelle', 'Sloot']);
  assert.equal(uitslag[0].stats[0][1], `${(WIDTH + 2.2 + GOLD_BONUS + 0.01).toFixed(2).replace('.', ',')} m`);
});
t('debugWin: goud', () => {
  const run = maakRun();
  FIERLJEP.debugWin(run);
  assert.equal(uitslag.length, 1); assert.equal(uitslag[0].medal, 3); assert.equal(uitslag[0].success, true);
});

console.log(fout ? `fierljep_duel_test: ${fout} van ${n} mislukt` : `fierljep_duel_test: ${n}/${n} ok`);
if (fout) process.exitCode = 1;
