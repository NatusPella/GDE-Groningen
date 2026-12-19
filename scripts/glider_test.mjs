// Het zweefvliegtuig (#1693): lier, polar, thermiek, landing.   node scripts/glider_test.mjs
import { GLIDER, GLIDER_MODEL, LIER, trimSnelheid, zinkSnelheid, glijGetal, maakGliderStaat, gliderStap, gliderMelding } from '../game/js/glider.js';
import { makePlane, stepPlane } from '../game/js/arcadeplane.js';
import { bellenNabij, thermiekLift, MAX_LIFT } from '../game/js/thermiek.js';
let n = 0, bad = 0;
const ok = (c, name, extra) => { n++; if (!c) { bad++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
const grond = () => 0, baan = () => true, dt = 1 / 30;
// polar
ok(zinkSnelheid(21) < zinkSnelheid(35) && zinkSnelheid(21) < zinkSnelheid(16) && zinkSnelheid(0) === 0, 'polar: minimum rond 21 m/s');
ok(glijGetal(24) > 18 && glijGetal(24) < 40, 'glijgetal rond 25', glijGetal(24));
ok(trimSnelheid(-0.2) > trimSnelheid(0) && trimSnelheid(0) > trimSnelheid(0.3) && trimSnelheid(1) >= GLIDER.stall, 'neus omlaag is sneller');
ok(GLIDER.accel === 0 && GLIDER.stall < 22 && GLIDER_MODEL.name === 'glider', 'spec zonder motor');
// lier: van de grond naar 250 m en ontkoppelen
let p = makePlane(0, 0, 0, 0); maakGliderStaat(p);
let ev = [], t = 0;
while (t < 60 && !(p.ontkoppeld && !p.lier)) { const r = gliderStap(p, { throttle: 1, roll: 0, yaw: 0, pitch: 0 }, dt, grond, baan, { uur: 3, dag: 0 }); ev.push(...r.events); t += dt; }
ok(ev[0] === 'lier' && ev.includes('ontkoppeld'), 'lier start en ontkoppelt', ev);
ok(p.z >= 150 && p.z < 420 && !p.onGround && !p.crashed, 'ontkoppeld op hoogte', p.z);
ok(t > 15 && t < 38, 'sleep duurt een poos', t);
ok(p.speed > 20 && p.speed < 40, 'snelheid na de sleep', p.speed);
// zonder thermiek zakt hij met ongeveer het glijgetal
for (let i = 0; i < 30 * 10; i++) gliderStap(p, { throttle: 0, roll: 0, yaw: 0, pitch: 0 }, dt, grond, baan, { uur: 3, dag: 0 }); // eerst de neus laten zakken na de sleep
const z0 = p.z, x0 = p.x;
for (let i = 0; i < 30 * 20; i++) gliderStap(p, { throttle: 0, roll: 0, yaw: 0, pitch: 0 }, dt, grond, baan, { uur: 3, dag: 0 });
ok(p.z < z0 && z0 - p.z < 40 && !p.crashed && !p.stalled, 'zakt langzaam zonder thermiek', z0 - p.z);
const afstand = Math.hypot(p.x - x0, p.y - 0), glij = afstand / Math.max(1, z0 - p.z);
ok(glij > 15 && glij < 45, 'glijgetal in de lucht', glij);
// thermiek: boven een bel stijgt hij
const bel = bellenNabij(800, 800, 6000, 0).find((b) => b.kracht > 0.8);
ok(!!bel, 'er is een sterke bel');
const heet = 14.5;
let q = makePlane(bel.x, bel.y, 400, 0); q.onGround = false; q.speed = 24; maakGliderStaat(q);
const zq = q.z;
for (let i = 0; i < 30 * 6; i++) { q.x = bel.x; q.y = bel.y; gliderStap(q, { throttle: 0, roll: 0, yaw: 0, pitch: 0 }, dt, grond, baan, { uur: heet, dag: 0 }); }
ok(q.z > zq + 5 && q.vario > 0.5, 'stijgt in de bel', [q.z - zq, q.vario]);
ok(thermiekLift(bel.x, bel.y, 400, heet, 0) > 0.5 && thermiekLift(bel.x, bel.y, 400, heet, 0) <= MAX_LIFT, 'lift klopt met thermiek.js');
// 's nachts geen thermiek
let r = makePlane(bel.x, bel.y, 400, 0); r.onGround = false; r.speed = 24; maakGliderStaat(r);
for (let i = 0; i < 30 * 6; i++) { r.x = bel.x; r.y = bel.y; gliderStap(r, { throttle: 0, roll: 0, yaw: 0, pitch: 0 }, dt, grond, baan, { uur: 2, dag: 0 }); }
ok(r.z < 400 && r.vario < 0, 'zinkt als er geen thermiek is', r.vario);
// landing op de baan: zacht
let l = makePlane(0, 0, 25, 0); l.onGround = false; l.speed = 22; maakGliderStaat(l);
let landing = null;
for (let i = 0; i < 30 * 120 && !landing; i++) { const res = gliderStap(l, { throttle: 0, roll: 0, yaw: 0, pitch: 0 }, dt, grond, baan, { uur: 2, dag: 0 }); if (res.events.includes('landing')) landing = l.landing; }
ok(landing === 'zacht' && l.onGround && !l.crashed, 'zachte landing zonder motor', [landing, l.crashed]);
// landing naast de baan zonder hulp: neerstorten kan niet als het toestel vlak en langzaam is? (geen baan: crash)
let m = makePlane(0, 0, 8, 0); m.onGround = false; m.speed = 22; maakGliderStaat(m);
for (let i = 0; i < 30 * 30 && !m.onGround && !m.crashed; i++) gliderStap(m, { throttle: 0, pitch: 0 }, dt, grond, () => false, { uur: 2 });
ok(m.crashed, 'buiten de baan is het een noodlanding (neergestort)');
// ontspannen stand: nooit een crash
let a = makePlane(0, 0, 8, 0); a.onGround = false; a.speed = 22; maakGliderStaat(a);
for (let i = 0; i < 30 * 30 && !a.crashed; i++) gliderStap(a, { throttle: 0, pitch: 0, assist: true }, dt, grond, () => false, { uur: 2 });
ok(!a.crashed, 'ontspannen: geen crash');
// aan de grond: uitrollen en daarna een nieuwe sleep mogelijk
let g = makePlane(0, 0, 0, 0); maakGliderStaat(g); g.speed = 12;
for (let i = 0; i < 30 * 8; i++) gliderStap(g, { throttle: 0, brake: true }, dt, grond, baan, {});
ok(g.speed < 0.5 && g.onGround, 'rolt uit');
ok(gliderStap(g, { throttle: 1 }, dt, grond, baan, {}).events[0] === 'lier', 'een nieuwe sleep kan');
// meldingen
const mm = makePlane(0, 0, 0, 0); maakGliderStaat(mm);
ok(/Lier aan/.test(gliderMelding(mm)), 'tip op de grond');
ok(gliderMelding(null) === null, 'null zonder toestel');
q.vario = 1.2; ok(/^Stijgen 1,2 m\/s/.test(gliderMelding(q, { uur: heet, dag: 0 })), 'variometer', gliderMelding(q, { uur: heet, dag: 0 }));
q.vario = -1; ok(/^Dalen 1,0 m\/s/.test(gliderMelding(q, { uur: 2, dag: 0 })) && /nog geen thermiek/.test(gliderMelding(q, { uur: 2 })), "'s nachts nog geen thermiek");
// geen verandering voor de Kist: stepPlane zonder vzExtra is gelijk
const k1 = makePlane(0, 0, 100, 0), k2 = makePlane(0, 0, 100, 0); k1.onGround = k2.onGround = false; k1.speed = k2.speed = 40;
for (let i = 0; i < 90; i++) { stepPlane(k1, { throttle: 0.5 }, dt, grond, baan); stepPlane(k2, { throttle: 0.5, vzExtra: 0 }, dt, grond, baan); }
ok(k1.z === k2.z && k1.speed === k2.speed, 'de Kist verandert niet door vzExtra');
console.log(bad ? `${bad} van ${n} controles mislukt` : `glider_test: ${n} controles ok`);
process.exit(bad ? 1 : 0);
