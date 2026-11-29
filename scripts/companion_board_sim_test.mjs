// De metgezel stapt natuurlijk in (eigenaar 29-11: "rent eindeloos tegen de auto aan"): met de echte stuur- en
// botsingslogica van companion.js (zonder wereld-stage) vanuit 12 richtingen en 3 afstanden naar de bijrijdersdeur,
// zonder tegen de carrosserie te duwen, met een deurfase en een vangnet.  node scripts/companion_board_sim_test.mjs [--json=pad]
import './node3d.mjs';
import fs from 'node:fs';
const { initCompanion, updateCompanion } = await import('../game/js/companion.js');
const { pushCircleOutOfVehicle } = await import('../game/js/vehicle.js');
const { BOARD } = await import('../game/js/companionboard.js');

let fails = 0;
const ok = (c, m, i = '') => { if (!c) { fails++; console.log(`FOUT  ${m} ${i}`); } };
const MODELS = {
  hatch: { name: 'hatch', len: 3.8, wid: 1.7 }, sedan: { name: 'sedan', len: 4.6, wid: 1.8 }, truck: { name: 'truck', len: 7, wid: 2.4 },
  bus: { name: 'bus', len: 11.2, wid: 2.5 },
};
function mk(name, ang, dist, dir, speed = 0) {
  const model = MODELS[name];
  const v = { x: 0, y: 0, angle: ang, model, halfLen: model.len / 2, halfWid: model.wid / 2, speed, passenger: null, isBus: name === 'bus' };
  const player = { x: 0, y: 0, angle: ang, inVehicle: v, character: 'tammo', radius: 0.35 };
  const map = { buildingsNear: () => [], roadGrid: new Map(), meta: {}, escapeBuilding: (x, y) => [x, y], nearestRoadPoint: () => null, groundHeightAt: () => 0, resolveWalls: (x, y) => [x, y] };
  const world = { player, map, vehicles: [v], time: 0, addMessage() {}, onRespawn: [], coopRole: null };
  initCompanion(world);
  const c = world.companion; c.x = Math.cos(dir) * dist; c.y = Math.sin(dir) * dist;
  return { world, v, c };
}
function run(sc, max = 15, onFrame = null) {
  const { world, v, c } = sc;
  const dt = 1 / 60;
  let t = 0, pushes = 0, doorSeen = false, maxSpeed = 0, doorStill = 0;
  for (; t < max; t += dt) {
    world.time = t;
    if (v.speed) { v.x += Math.cos(v.angle) * v.speed * dt; v.y += Math.sin(v.angle) * v.speed * dt; world.player.x = v.x; world.player.y = v.y; }
    if (pushCircleOutOfVehicle(c.x, c.y, c.radius, v)) pushes++;
    const before = c.vx !== undefined ? Math.hypot(c.vx, c.vy) : 0;
    updateCompanion(dt, world);
    if (v.doors && v.doors.want && Object.values(v.doors.want).some((w) => w === 1)) { doorSeen = true; if (Math.hypot(c.vx, c.vy) < 0.01) doorStill += dt; }
    maxSpeed = Math.max(maxSpeed, before);
    if (onFrame) onFrame(t, c, v);
    if (c.inVehicle) break;
  }
  return { t, pushes, doorSeen, doorStill, boarded: !!c.inVehicle };
}

const traces = [];
for (const name of Object.keys(MODELS)) {
  for (const ang of [0.4, -2.2]) for (const dist of [6, 15, 40]) for (let k = 0; k < 12; k++) {
    const sc = mk(name, ang, dist, k * Math.PI / 6);
    const tr = [];
    const r = run(sc, 20, (t, c) => { if (Math.round(t * 60) % 3 === 0) tr.push([+c.x.toFixed(2), +c.y.toFixed(2)]); });
    const tag = `${name} hoek ${ang} afstand ${dist} richting ${k * 30}`;
    ok(r.boarded, `${tag}: stapt in`);
    ok(r.t <= dist / 7 + 3.0, `${tag}: aankomst en instap binnen ${(dist / 7 + 3).toFixed(1)} s`, r.t.toFixed(2));
    ok(r.pushes === 0, `${tag}: geen duw- of glijframes tegen de carrosserie`, r.pushes);
    ok(r.doorSeen && r.doorStill >= BOARD.DOOR_OPEN - 0.05, `${tag}: deurfase (stilstaan terwijl de deur opengaat)`, r.doorStill.toFixed(2));
    if (ang === 0.4 && (dist === 6 || dist === 15)) traces.push({ name, ang, dist, k, tr, v: { halfLen: sc.v.halfLen, halfWid: sc.v.halfWid }, door: null, t: r.t });
  }
}
// vangnet: de auto rijdt weg voor de metgezel instapt; hij rent niet eindeloos, hij zit binnen de limiet
{
  const sc = mk('sedan', 0, 8, Math.PI, 9);
  const r = run(sc, 20);
  ok(r.boarded && r.t <= BOARD.TIMEOUT + 8 / 7 + 0.5, 'wegrijdende auto: stapt toch in binnen het vangnet', r.t.toFixed(2));
}
// een bezette bijrijdersstoel (een gast zit er): hij blijft niet tegen de auto duwen en rent niet eeuwig
{
  const sc = mk('sedan', 0.4, 10, 3.5);
  sc.v.passenger = 1;
  const r = run(sc, 12);
  ok(!r.boarded && r.pushes === 0, 'bezette stoel: geen instap en geen duwen', r.pushes);
  ok(Math.hypot(sc.c.vx, sc.c.vy) === 0, 'bezette stoel: staat stil na het vangnet');
}
// zinkend voertuig: geen instap
{
  const sc = mk('hatch', 0.4, 10, 1);
  sc.v.sinking = true;
  const r = run(sc, 8);
  ok(!r.boarded && r.pushes === 0, 'zinkend voertuig: niet instappen');
}
const jsonArg = process.argv.find((a) => a.startsWith('--json='));
if (jsonArg) fs.writeFileSync(jsonArg.slice(7), JSON.stringify(traces));
console.log(fails ? `companion_board_sim_test: ${fails} fout` : `companion_board_sim_test: ok`);
process.exit(fails ? 1 : 0);
