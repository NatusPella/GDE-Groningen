// Samen spelen (#1697): de eigen beweging van een gast voorspellen, gekoppeld aan de gastlus.   node scripts/multiplayervoorspel_test.mjs
// Een nephost simuleert de gast met stepSlot2 (de echte beweging) en stuurt de stand met vertraging terug; de gast tekent zijn eigen lichaam.
// Gast, beloning en wegvallen: de voorspelling is een tekening op het eigen scherm van elke gast; ze raakt geen geld, voortgang of snapshot,
// staat alleen in het geheugen (world.coopVoorspel) en valt bij een voertuig, een filmpje of een sprong terug op de stand van de host.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stepSlot2, cameraRelative, P2_WALK, P2_RUN } from '../game/js/coop.js';
import { nieuweVoorspelling, voorspelEigen, voorspeldeStand, magVoorspellen, loopStap, TOLERANTIE_M } from '../game/js/multiplayervoorspel.js';
import { applyHostState } from '../game/js/coopclient.js';
import * as CN from '../game/js/coopnet.js';
import { maakSessie } from './lib/coopsessie.mjs';

// Mutatiebewijs (#1298, 19-12): zonder de coopEigenInvoer-/coopRttS-regel in de gastlus of zonder het opruimen in stopCoopNet faalt de sessietest.
let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { fails++; console.log('FAIL', naam, '\n  ', e.message); } };

// ---- de nephost: invoer komt LAT s later aan, de stand gaat INTERP + LAT s terug. wand: de host staat stil voorbij x = wand.
function sim({ lat = 0.04, interp = 0.12, seconden = 4, invoerAt, wand = Infinity, voorspel = true, dt = 1 / 60 }) {
  const host = { x: 0, y: 0, vx: 0, vy: 0, angle: 0 }, hist = [], vs = nieuweVoorspelling();
  const world = { coopRole: 'client', coopEigenInvoer: null, coopRttS: lat * 2 };
  const invoerLog = [];
  let t0 = 0, maxFout = 0, eerste = null; const trekken = [];
  for (let i = 0; i < seconden / dt; i++) {
    t0 += dt;
    const m = invoerAt(t0); world.coopEigenInvoer = m; invoerLog.push([t0, m]);
    const aan = [...invoerLog].reverse().find(([tt]) => tt <= t0 - lat); // de host ziet de invoer van lat geleden
    const mh = aan ? aan[1] : { mx: 0, my: 0, buttons: 0, yaw: 0 };
    const dir = cameraRelative({ x: mh.mx, y: mh.my, run: !!(mh.buttons & 1), active: !!(mh.mx || mh.my) }, mh.yaw);
    stepSlot2(host, dir, dt, null); host.x += host.vx * dt; host.y += host.vy * dt;
    if (host.x > wand) { host.x = wand; host.vx = 0; }
    hist.push({ t: t0, x: host.x, y: host.y, angle: host.angle });
    const bron = [...hist].reverse().find((h) => h.t <= t0 - lat - interp) || { x: 0, y: 0, angle: 0 };
    const v = voorspel ? voorspelEigen(vs, bron, m, dt, { rttS: lat * 2, magNu: true }) : null;
    const getekend = v || bron;
    const echt = host; // wat de host nu van de gast heeft (iets voor op wat de host terugstuurt)
    if (t0 > 0.5) maxFout = Math.max(maxFout, Math.hypot(getekend.x - echt.x, getekend.y - echt.y));
    if (eerste == null && getekend.x > 0.05) eerste = t0;
    trekken.push(getekend.x);
  }
  return { maxFout, eerste, trekken, host, vs };
}
const rechtsDoor = () => ({ mx: 0, my: -1, buttons: 0, yaw: 0 }); // stick omhoog = wereldrichting +x bij yaw 0 (zie cameraRelative)

t('de eigen stap is dezelfde beweging als de host (stepSlot2): lopen, rennen, diagonaal, camerahoek', () => {
  for (const m of [{ mx: 0, my: -1, buttons: 0, yaw: 0 }, { mx: 1, my: -1, buttons: 1, yaw: 0.7 }, { mx: 0.4, my: 0.2, buttons: 0, yaw: 2 }]) {
    const vs = { x: 0, y: 0, vx: 0, vy: 0, angle: 0 }, h = { x: 0, y: 0, vx: 0, vy: 0, angle: 0 };
    for (let i = 0; i < 90; i++) {
      loopStap(vs, m, 1 / 60);
      const len = Math.hypot(m.mx, m.my), k = len > 1 ? 1 / len : 1;
      stepSlot2(h, cameraRelative({ x: m.mx * k, y: m.my * k, run: !!(m.buttons & 1), active: true }, m.yaw), 1 / 60, null); h.x += h.vx / 60; h.y += h.vy / 60;
    }
    assert.ok(Math.hypot(vs.x - h.x, vs.y - h.y) < 1e-6, `gelijk aan de host (${vs.x} ${h.x})`);
    assert.ok(Math.abs(vs.angle - h.angle) < 1e-9, 'zelfde kijkrichting');
  }
  assert.ok(P2_RUN > P2_WALK);
});

t('met 80 ms omlooptijd reageert de eigen tekening direct; zonder voorspelling pas na de vertraging', () => {
  const inv = (tt) => (tt > 0.5 ? rechtsDoor() : { mx: 0, my: 0, buttons: 0, yaw: 0 });
  const met = sim({ invoerAt: inv }), zonder = sim({ invoerAt: inv, voorspel: false });
  assert.ok(met.eerste - 0.5 <= 0.06, `met: beweegt binnen 3 beelden (${(met.eerste - 0.5).toFixed(3)} s)`);
  assert.ok(zonder.eerste - 0.5 >= 0.15, `zonder: pas na de vertraging (${(zonder.eerste - 0.5).toFixed(3)} s)`);
  assert.ok(met.maxFout < 0.6, `blijft dicht bij de host (${met.maxFout.toFixed(2)} m)`);
});

t('rennen, stoppen en omdraaien trillen niet: de fout blijft klein en de tekening schiet niet door', () => {
  const inv = (tt) => (tt < 1 ? { mx: 0, my: -1, buttons: 1, yaw: 0 } : tt < 1.6 ? { mx: 0, my: 0, buttons: 0, yaw: 0 } : { mx: 0, my: 1, buttons: 0, yaw: 0 });
  const r = sim({ invoerAt: inv, seconden: 4 });
  assert.ok(r.maxFout < 1.4, `grootste afwijking ${r.maxFout.toFixed(2)} m`);
  let sprong = 0; for (let i = 1; i < r.trekken.length; i++) sprong = Math.max(sprong, Math.abs(r.trekken[i] - r.trekken[i - 1]));
  assert.ok(sprong < 0.2, `geen sprongen van beeld naar beeld (${sprong.toFixed(3)} m)`);
});

t('een muur: de host stopt, de gast duwt door; de tekening wordt teruggetrokken en blijft bij de muur', () => {
  const r = sim({ invoerAt: () => rechtsDoor(), seconden: 6, wand: 6 });
  assert.ok(Math.abs(r.trekken.at(-1) - 6) < 0.3, `na een paar seconden staat hij bij de muur (${r.trekken.at(-1).toFixed(2)})`);
  assert.ok(r.trekken.at(-1) <= 6.3, 'hij loopt niet door de muur heen');
});

t('een teleport of grote afwijking (reizen, respawn) wordt direct overgenomen', () => {
  const vs = nieuweVoorspelling(), m = rechtsDoor();
  for (let i = 0; i < 30; i++) voorspelEigen(vs, { x: 0, y: 0, angle: 0 }, m, 1 / 60, {});
  const r = voorspelEigen(vs, { x: 400, y: 300, angle: 1 }, m, 1 / 60, {});
  assert.ok(Math.hypot(r.x - 400, r.y - 300) < 1, 'op de nieuwe plek');
});

t('rommel verandert niets en een hapering rekent niet door', () => {
  const vs = nieuweVoorspelling();
  assert.equal(voorspelEigen(vs, { x: NaN, y: 1 }, rechtsDoor(), 0.016, {}), null);
  assert.equal(voorspelEigen(null, { x: 1, y: 1 }, rechtsDoor(), 0.016, {}), null);
  voorspelEigen(vs, { x: 0, y: 0, angle: 0 }, rechtsDoor(), 0.016, {});
  const r = voorspelEigen(vs, { x: 0, y: 0, angle: 0 }, rechtsDoor(), 5, {}); // vijf seconden hapering
  assert.ok(Math.hypot(r.x, r.y) < 1, 'hoogstens 0,1 s vooruit gerekend');
});

t('wanneer wordt er NIET voorspeld: voertuig, zitten, neer, water, wachtscherm, filmpje, pauze, wedstrijd, host, geen invoer', () => {
  const basis = () => ({ coopRole: 'client', coopEigenInvoer: { mx: 0, my: -1, buttons: 0, yaw: 0 } });
  assert.equal(magVoorspellen(basis(), {}), true);
  assert.equal(magVoorspellen(basis(), { inVeh: true }), false);
  assert.equal(magVoorspellen(basis(), { sit: {} }), false);
  assert.equal(magVoorspellen(basis(), { down: true }), false);
  assert.equal(magVoorspellen(basis(), {}, { inWater: true }), false);
  for (const k of ['coopInVoertuig', 'coopHold', 'coopWedstrijd', 'coopBestuurder', 'coopWiel', 'paused', 'coopHeistDial', 'coopVoorspelUit']) assert.equal(magVoorspellen({ ...basis(), [k]: true }, {}), false, k);
  assert.equal(magVoorspellen({ ...basis(), coopScene: { filmpje: true } }, {}), false, 'filmpje');
  assert.equal(magVoorspellen({ ...basis(), coopRole: 'host' }, {}), false, 'de host heeft de echte stand zelf');
  assert.equal(magVoorspellen({ coopRole: 'client' }, {}), false, 'zonder invoer van dit beeld');
});

t('later aansluiten of na een voertuig: begint weer bij de host, zonder sprong', () => {
  const vs = nieuweVoorspelling();
  for (let i = 0; i < 60; i++) voorspelEigen(vs, { x: 0, y: 0, angle: 0 }, rechtsDoor(), 1 / 60, {});
  assert.equal(voorspelEigen(vs, { x: 20, y: 20, angle: 0 }, rechtsDoor(), 1 / 60, { magNu: false }), null, 'in het voertuig: de stand van de host');
  assert.equal(vs.aan, false);
  const r = voorspelEigen(vs, { x: 20, y: 20, angle: 0 }, rechtsDoor(), 1 / 60, {});
  assert.ok(Math.hypot(r.x - 20, r.y - 20) < 0.2, 'weer te voet: vanaf de plek van de host');
});

// ---- de koppeling met de gastlus (applyHostState)
const pl = (o) => ({ slot: 0, x: 5, y: 5, z: 0, angle: 0, alive: true, inVeh: false, vehicle: null, crouch: false, seat: 0, weapon: 0, attack: 0, ...o });
const snap = (ik) => ({ players: [pl({ slot: 0, x: 50, y: 60 }), pl({ slot: 1, ...ik })], shared: { wanted: 0 } });
const wereld = (extra = {}) => ({ player: { x: 10, y: 20, character: 'anita', vx: 0, vy: 0 }, companion: { x: 0, y: 0, character: 'tammo', vx: 0, vy: 0 }, time: 100, coopFigures: {}, ...extra });

t('applyHostState: een gast te voet loopt vooruit op zijn eigen invoer; de host (companion) volgt de kale snapshot', () => {
  const w = wereld({ coopRole: 'client', coopEigenInvoer: { mx: 0, my: -1, buttons: 0, yaw: 0 } });
  for (let i = 0; i < 12; i++) applyHostState(w, 1, snap({ x: 10, y: 20 }), null, 1 / 60); // de host heeft nog niets gezien van onze invoer
  assert.ok(w.player.x > 10.15, `de eigen tekening is al verder (${w.player.x.toFixed(2)})`);
  assert.deepEqual([w.companion.x, w.companion.y], [50, 60]);
  assert.ok(w.player.vx > 1, 'de snelheid voor de loopanimatie komt uit de voorspelling');
  assert.ok(w.coopVoorspel && !JSON.stringify(Object.keys(w)).includes('save'), 'alleen in het geheugen van de wereld');
});

t('applyHostState: zonder invoer, in een voertuig of als host is het de kale snapshot (zoals voor #1697)', () => {
  const a = wereld({ coopRole: 'client' }); applyHostState(a, 1, snap({ x: 10, y: 20 }), null, 1 / 60);
  assert.deepEqual([a.player.x, a.player.y], [10, 20]);
  const b = wereld({ coopRole: 'client', coopEigenInvoer: { mx: 0, my: -1, buttons: 0, yaw: 0 } }); applyHostState(b, 1, snap({ x: 12, y: 22, inVeh: true, vehicle: 3 }), null, 1 / 60);
  assert.deepEqual([b.player.x, b.player.y], [12, 22]);
  const c = wereld(); applyHostState(c, 1, snap({ x: 12, y: 22 }), null, 1 / 60);
  assert.deepEqual([c.player.x, c.player.y], [12, 22]);
});

t('over een echte host en gast: de gastlus zet de invoer van dit beeld en de omlooptijd, en het einde ruimt de voorspelling op', () => {
  const s = maakSessie(); const gw = s.gasten[0].wereld;
  assert.ok(gw.coopEigenInvoer && typeof gw.coopEigenInvoer === 'object', 'de gast heeft de invoer van dit beeld voor de voorspelling');
  assert.ok(Number.isFinite(gw.coopRttS) && gw.coopRttS >= 0, 'en de omlooptijd');
  gw.coopVoorspel = nieuweVoorspelling(); // een lopende voorspelling die bij het einde weg moet
  CN.stopCoopNet(gw);
  assert.equal(gw.coopVoorspel, null); assert.equal(gw.coopEigenInvoer, null);
  assert.ok(TOLERANTIE_M > 0 && voorspeldeStand({ coopRole: 'host' }, {}, 0.01) === null, 'een host voorspelt niets');
});

console.log(fails ? `multiplayervoorspel_test: ${fails} van ${n} mislukt` : `multiplayervoorspel_test: ${n} ok`); process.exit(fails ? 1 : 0);
