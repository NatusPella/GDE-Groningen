// #1534, #1713: het aantal lichten in de scène zit in de programmasleutel van three. Verandert het onderweg, dan linkt elk verlicht materiaal
// opnieuw: seconden stilstand. Het vloedlicht van de Euroborg verscheen en verdween met het publiek. Deze test rijdt naar het stadion en weer
// weg (dag, nacht, opruimen) en telt de lichten zoals de renderer ze ziet.   node scripts/arena_flood_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
const C = await import('../game/js/arenacrowd.js');
const L = await import('../game/js/arenalive.js');
const V = await import('../game/js/arenacrowd3d.js');
const THREE = await import('three');

let failed = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { failed++; console.log('FAIL ' + m); } };

// zoals WebGLRenderer.projectObject: een verborgen groep verbergt haar lichten
function lights(o, out = {}) {
  if (o.visible === false) return out;
  if (o.isLight) out[o.type] = (out[o.type] || 0) + 1;
  for (const k of o.children) lights(k, out);
  return out;
}

const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight());
V.arenaFlood(scene);
const start = JSON.stringify(lights(scene));
ok(lights(scene).HemisphereLight === 2, 'het vloedlicht staat er vanaf de opbouw van de scène');
const flood = V.arenaFlood(scene);
ok(flood.parent === scene && flood.intensity === 0, 'direct in de scène, uit');

const world = (x, hour) => ({ player: { x, y: C.ARENA.y }, map: { surfaceAt: () => ({ z: 0 }) }, dayNight: { hour, night: hour < 6 || hour > 21 ? 1 : 0 }, calendar: { day: 3 }, audioEvents: [], voetbalGame: null });
for (const hour of [13, 2]) {
  for (const d of [900, 700, 400, 300, 280, 200, 30, 200, 290, 500, 660, 900, 250]) {
    for (let i = 0; i < 3; i++) V.updateArena3D(scene, world(C.ARENA.x + d, hour), 1 / 30, 'hoog');
    ok(JSON.stringify(lights(scene)) === start, `${hour} uur, ${d} m: zelfde lichten (${JSON.stringify(lights(scene))})`);
  }
}
V.dispose(scene);
ok(JSON.stringify(lights(scene)) === start && flood.parent === scene, 'opruimen laat het licht staan');

// een avondwedstrijd zet het aan, weglopen weer uit
L.resetLive();
const match = world(C.ARENA.x + 30, 22.5);
match.voetbalGame = { sim: { score: [0, 0], klok: 40, duurHelft: 45, helft: 1, fase: 'spel', bal: { x: 0, y: 0 }, mensen: [], spelers: [], teams: [{ kort: 'A' }, { kort: 'B' }] }, career: { match: { kind: 'league', division: 'kroon', rank: 2 } } };
for (let i = 0; i < 4; i++) V.updateArena3D(scene, match, 1 / 30, 'hoog');
ok(flood.intensity > 0, `avondwedstrijd: vloedlicht aan (${flood.intensity})`);
V.updateArena3D(scene, world(C.ARENA.x + 900, 22.5), 1 / 30, 'hoog');
ok(flood.intensity === 0 && JSON.stringify(lights(scene)) === start, 'ver weg: uit, maar nog in de scène');

ok(/arenaFlood\(scene\)/.test(fs.readFileSync(new URL('../game/js/scene3d.js', import.meta.url), 'utf8')), 'scene3d.js zet het licht bij de opbouw, vóór de opwarm');

console.log(failed ? `${failed}/${n} mislukt` : `alle ${n} controles geslaagd`);
process.exit(failed ? 1 : 0);
