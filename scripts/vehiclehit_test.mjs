// Voertuig raakt voetganger: lancering naar snelheid en massa, opstaan, gore-regels, begrensde pools.
//   node scripts/vehiclehit_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as H from '../game/js/vehiclehit.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };
const hit = (speed, mass = 7, extra = {}) => H.vehicleHitLaunch({ speed, angle: 0.3, mass, nx: 0.2, ny: 0.1, rnd: () => 0.5, ...extra });

t('tiers per snelheid', () => {
  assert.equal(H.hitTier(3.9), 'none'); assert.equal(H.hitTier(4), 'bump'); assert.equal(H.hitTier(7), 'fling');
  assert.equal(H.hitTier(12.5), 'overrun'); assert.equal(H.hitTier(-15), 'overrun'); assert.equal(H.hitTier(NaN), 'none');
});

t('harder en zwaarder geeft meer lancering, altijd begrensd', () => {
  const a = hit(5), b = hit(9), c = hit(14);
  assert.ok(Math.hypot(a.vx, a.vy) < Math.hypot(b.vx, b.vy) && Math.hypot(b.vx, b.vy) < Math.hypot(c.vx, c.vy));
  assert.ok(a.vz < b.vz && b.vz < c.vz);
  assert.ok(Math.hypot(hit(10, 1).vx, hit(10, 1).vy) < Math.hypot(hit(10, 30).vx, hit(10, 30).vy), 'een bus neemt een mens meer mee dan een fiets');
  for (const s of [4, 8, 14, 30, 80, 1e6]) for (const m of [0.1, 1, 7, 30, 1e4]) {
    const l = hit(s, m);
    assert.ok(Math.hypot(l.vx, l.vy) <= H.MAX_LAUNCH + 1e-9 && l.vz >= 0 && l.vz <= H.MAX_LIFT && l.lieFor <= H.MAX_LIE && l.lieFor >= 0.5, `${s} ${m}`);
    for (const k of ['vx', 'vy', 'vz', 'lieFor', 'koFor', 'groggyFor']) assert.ok(Number.isFinite(l[k]), k);
  }
  const bad = H.vehicleHitLaunch({ speed: NaN, angle: NaN, mass: NaN, nx: NaN, ny: NaN });
  assert.equal(bad.tier, 'none');
  const bad2 = H.vehicleHitLaunch({ speed: 9, angle: NaN, mass: NaN, nx: NaN, ny: NaN });
  for (const k of ['vx', 'vy', 'vz', 'lieFor']) assert.ok(Number.isFinite(bad2[k]), k);
});

t('rijrichting: achteruit rijden slingert achterwaarts', () => {
  const f = H.vehicleHitLaunch({ speed: 9, angle: 0, mass: 7, rnd: () => 0 }), r = H.vehicleHitLaunch({ speed: -9, angle: 0, mass: 7, rnd: () => 0 });
  assert.ok(f.vx > 0 && r.vx < 0);
});

t('vlucht: nooit door de grond, nooit oneindig ver, geen NaN, komt tot rust en staat op', () => {
  for (const s of [4, 7, 12.5, 20, 40, 200]) for (const m of [1, 7, 30]) {
    const l = hit(s, m), f = H.simulateFlight(l);
    for (const k of ['x', 'y', 'z', 't', 'maxDist', 'maxH']) assert.ok(Number.isFinite(f[k]), `${s}/${m} ${k}`);
    assert.ok(f.minZ >= 0.15 - 1e-9, `onder de grond ${f.minZ}`);
    assert.ok(f.maxDist < 60 && f.maxH < 12, `${s}/${m}: ${f.maxDist} ${f.maxH}`);
    assert.ok(f.resting && f.t < 8, `${s}/${m} rust ${f.t}`);
    assert.ok(l.groggyFor > l.lieFor && l.lieFor + l.groggyFor < 12, 'staat binnen een paar seconden weer op');
  }
  assert.ok(H.simulateFlight(hit(14)).maxH > H.simulateFlight(hit(5)).maxH, 'harde klap vliegt hoger');
});

t('gore per tier, uit, minderjarig, fiets', () => {
  assert.deepEqual(H.gorePlan({ tier: 'bump', dead: true }), { gib: false, bleed: false, spray: 0, carBlood: false });
  const fl = H.gorePlan({ tier: 'fling', dead: false }); assert.ok(fl.spray > 0 && !fl.gib && !fl.bleed);
  const ov = H.gorePlan({ tier: 'overrun', dead: true }); assert.ok(ov.gib && ov.bleed && ov.spray === 1 && ov.carBlood);
  assert.equal(H.gorePlan({ tier: 'overrun', dead: true, light: true }).gib, false);
  for (const tier of ['bump', 'fling', 'overrun']) {
    assert.deepEqual(H.gorePlan({ tier, dead: true, goreOn: false }), { gib: false, bleed: false, spray: 0, carBlood: false }, 'schakelaar uit: geen bloed');
    assert.deepEqual(H.gorePlan({ tier, dead: true, minor: true }), { gib: false, bleed: false, spray: 0, carBlood: false }, 'kind: nooit gore');
  }
});

t('minderjarigen herkend', () => {
  for (const p of [{ child: true }, { minor: true }, { age: 'child' }, { age: 'Kid' }, { look: { age: 'kind' } }, { ageCat: 'kind' }, { scale: 0.6 }]) assert.ok(H.isMinorPed(p), JSON.stringify(p));
  for (const p of [{}, { age: 'old' }, { age: 'young' }, { ageCat: 'student' }, { scale: 1 }, null]) assert.ok(!H.isMinorPed(p));
});

t('lopen kleine pools: losse spullen en gore-wachtrij', () => {
  for (const i of [0, 1, 11, 12, 13, 1e9, -5, NaN]) { const s = H.nextLooseSlot(i); assert.ok(s >= 0 && s < H.LOOSE_MAX); }
  assert.ok(H.LOOSE_MAX <= 16 && H.GORE_QUEUE_MAX <= 32 && H.GORE_LIFE_MAX <= 30);
  assert.ok(hit(20).loose <= 2);
});

t('bronnen: gore-wachtrij begrensd, levensduur <= 30 s, kinderen uitgesloten, schakelaar in menu, ped-botsing gebruikt de module', () => {
  const js = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
  const g = js('gore3d.js');
  assert.ok(/function enqueue/.test(g) && !/queue\.push\(\{/.test(g.replace(/function enqueue[^\n]*/, '')), 'alle gore gaat via enqueue');
  assert.ok(/isMinorPed\(ped\)/.test(g));
  assert.ok(/SPLAT_LIFE = Math\.min\(30/.test(g) && /POOL_LIFE = GORE_LIFE_MAX/.test(g));
  assert.ok(/'gore', 'Geweld en bloed tonen'/.test(js('pausemenu.js')));
  const p = js('pedestrians.js');
  assert.ok(/vehicleHitLaunch\(/.test(p) && /gorePlan\(/.test(p) && /getSettings\(\)\.gore !== false/.test(p));
});

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
