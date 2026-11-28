// Test of the corridors in big buildings (epic Interieurs, #1150; owner 28-11: "gangen in grote gebouwen"): a school (a university building too), a hospital and an
// office with a big hall have a corridor with a doorway every few metres to a room on the left and on the right (classroom, ward, office), a lobby in front and,
// when the building has a second floor, the stair at the end of the corridor. A small hall keeps its older one-room layout; the story office (Wiebelwerk) stays open-plan.
import { generateLayout, validateLayout, rectOf, CORRIDOR_MIN } from '../game/js/interiorlayout.js';
import { makeStairs } from '../game/js/interiorupper.js';
import { planInterior } from '../game/js/interiorrules.js';
import { STORY_BUILDINGS } from '../game/js/interiorkinds.js';
import { mulberry32 } from '../game/js/rng.js';

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.error('FAIL', m + (info ? ' (' + info + ')' : '')); } };

const ROOM_IDS = new Set(['klaslokaal', 'docentenkamer', 'afdeling', 'behandelkamer', 'kantoorkamer', 'vergaderkamer']);
function specOf(kind, sub, rnd, w, d, withStairs, extra = {}) {
  const hall = { u0: -w / 2 + (rnd() - 0.5) * w * 0.4, u1: 0, v0: 0.3, v1: 0.3 + d };
  hall.u1 = hall.u0 + w;
  if (hall.u0 > -0.9) { hall.u0 = -0.9; hall.u1 = hall.u0 + w; }
  if (hall.u1 < 0.9) { hall.u1 = 0.9; hall.u0 = hall.u1 - w; }
  const door = { w: 1.2, h: 2.1 }, seed = Math.floor(rnd() * 4294967295);
  const stairs = withStairs ? makeStairs(hall, door, mulberry32(seed), 3.1) : null;
  return { kind, sub, seed, hall, door, height: 2.9, look: null, stairs, ...extra };
}

const rnd = mulberry32(2811);
const KINDS_UNDER_TEST = [['publiek', 'school', CORRIDOR_MIN.W, CORRIDOR_MIN.D], ['publiek', 'ziekenhuis', CORRIDOR_MIN.W, CORRIDOR_MIN.D], ['kantoor', null, 14, 16]];
for (const [kind, sub, minW, minD] of KINDS_UNDER_TEST) {
  const key = kind + (sub ? '/' + sub : '');
  let made = 0, rooms = 0, thinned = 0, withStair = 0;
  for (let i = 0; i < 80; i++) {
    const stairs = i % 2 === 1;
    const spec = specOf(kind, sub, rnd, minW + rnd() * 14, minD + rnd() * 5, stairs);
    const L = generateLayout(spec);
    ok(!!L, key + ': een indeling', JSON.stringify((generateLayout.lastBad || []).slice(0, 2)));
    if (!L) continue;
    made++;
    if (L.removed) thinned++;
    ok(validateLayout(L).length === 0, key + ': geldig en alles bereikbaar', validateLayout(L).slice(0, 2).join('; '));
    const corridorRooms = L.rooms.filter((r) => ROOM_IDS.has(r.id));
    rooms += corridorRooms.length;
    ok(corridorRooms.length >= 3, key + ': een gang met minstens drie kamers', String(corridorRooms.length));
    const doors = L.openings.filter((o) => o.axis === 'v').length;
    ok(doors >= corridorRooms.length, key + ': elke kamer heeft een deur op de gang', doors + '/' + corridorRooms.length);
    // the corridor stays free: between the two long walls (the doorway walls, thin in u) no solid item stands behind the lobby
    const longWalls = L.walls.filter((w) => w.u1 - w.u0 < 0.2 && w.v1 - w.v0 > 0.5).map((w) => (w.u0 + w.u1) / 2).sort((a, b) => a - b);
    const lo = longWalls[0], hi = longWalls[longWalls.length - 1];
    const vStart = Math.min(...L.walls.filter((w) => w.u1 - w.u0 < 0.2).map((w) => w.v0));
    const blocked = L.items.filter((it) => it.solid && it.type !== 'rug').filter((it) => { const r = rectOf(it); return r.u1 > lo + 0.05 && r.u0 < hi - 0.05 && r.v1 > vStart + 0.1 && r.v0 < L.hall.v1 - (L.stairs ? 0 : 1.2); });
    ok(blocked.length === 0 || stairs, key + ': de gang is vrij van meubels', blocked.map((it) => it.type).join());
    if (stairs && L.stairs) { withStair++; ok(L.use.some((u) => u.id === 'trap'), key + ': de trap aan het eind van de gang is bereikbaar'); }
    ok(L.npc.length <= 24, key + ': hooguit 24 mensen', String(L.npc.length));
  }
  ok(thinned === 0, key + ': niets uitgedund', String(thinned));
  ok(made === 80 && rooms / made >= 4, key + ': gemiddeld minstens vier kamers', (rooms / made).toFixed(1));
  ok(withStair > 10, key + ': er zijn proefhallen met een trap', String(withStair));
}

// a small hall keeps the older layout (one classroom at the back, a ward at the back, an open office)
for (const [kind, sub] of [['publiek', 'school'], ['publiek', 'ziekenhuis'], ['kantoor', null]]) {
  let corr = 0;
  for (let i = 0; i < 30; i++) {
    const L = generateLayout(specOf(kind, sub, rnd, 6 + rnd() * 3.5, 8 + rnd() * 4, false));
    if (L && L.rooms.filter((r) => ROOM_IDS.has(r.id) && r.at).length) corr++;
  }
  ok(corr === 0, (sub || kind) + ': een kleine hal heeft geen gang', String(corr));
}
// an office of 11 x 14 m (below the 14 x 16 m of an office) stays open-plan too
{
  let corr = 0;
  for (let i = 0; i < 30; i++) { const L = generateLayout(specOf('kantoor', null, rnd, 11 + rnd() * 2, 14 + rnd(), false)); if (L && L.rooms.some((r) => r.at)) corr++; }
  ok(corr === 0, 'een kantoor van 11 x 14 m is nog open');
}

// the story office keeps its open plan (the cutscenes of M18 play on the free floor)
{
  const gid = Number(Object.keys(STORY_BUILDINGS)[0]);
  const ring = [[0, 0], [30, 0], [30, 40], [0, 40], [0, 0]];
  const b = { gid, pts: ring, bounds: [0, 0, 30, 40], h: 9, type: 'commercial', sd: [15, 20], entrance: { ax: 0, ay: 0, tx: 1, ty: 0, nx: 0, ny: -1, len: 30, c: 15, w: 1.2, h: 2.2, floorH: 3.2, floors: 3, depth: 9.6, look: null, archetype: 'house', windows: [] } };
  const p = planInterior(b);
  ok(p.ok && p.kind === 'kantoor', 'het verhaalkantoor is een kantoor', p.why);
  ok(p.ok && !p.layout.rooms.some((r) => r.at), 'het verhaalkantoor heeft geen gang (open kantoortuin voor de scènes)');
  const other = planInterior({ ...b, gid: gid + 1 });
  ok(other.ok && other.layout.rooms.filter((r) => r.at).length >= 3, 'een ander kantoor van dezelfde maat heeft wel een gang', other.why);
}

// determinism (Samen spelen)
{
  const a = generateLayout(specOf('publiek', 'school', mulberry32(5), 16, 18, true)), c = generateLayout(specOf('publiek', 'school', mulberry32(5), 16, 18, true));
  ok(a && JSON.stringify(a) === JSON.stringify(c), 'dezelfde school geeft twee keer dezelfde gang');
}

console.log(bad ? `interieur_gang_test: ${bad} van ${n} mislukt` : `interieur_gang_test: ${n} controles ok`);
if (bad) process.exitCode = 1;
