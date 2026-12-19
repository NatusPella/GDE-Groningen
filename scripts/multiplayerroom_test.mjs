// Samen spelen op verdiepingen en in appartementen (#1556, opdracht 19-12): de kamercode van multiplayerroom.js (2 bytes: verdieping en
// appartement) en zijn blok in de snapshot (net/codec.js). Een gewone snapshot zonder iemand op een verdieping blijft byte voor byte gelijk;
// met kamercodes gaat de code per speler heen en terug; een kapot blok (te kort, onbekende speler) wordt afgewezen; de host zet de code van
// een speler in zijn record (coopnet.js spelerRecord) en de gast leest hem op de figuur (coopclient.js applyHostState), zodat hij een
// medespeler op een andere verdieping of in een ander appartement niet tekent (coopfigures3d.js). Geen hostrecht: elke speler meldt zijn eigen ruimte.
//   node scripts/multiplayerroom_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const K = await import('../game/js/net/codec.js');
const R = await import('../game/js/multiplayerroom.js');

let n = 0;
const t = (name, f) => { try { f(); n++; } catch (e) { console.error('FAIL', name, e.message); process.exitCode = 1; } };
const src = (f) => readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

const SNAP = (rooms = [0, 0]) => ({
  players: [
    { slot: 0, x: 100.5, y: 200.25, z: 6.2, angle: 1.0, alive: true, inVeh: false, driver: false, run: false, health: 80, vehicle: null, room: rooms[0] },
    { slot: 1, x: -5, y: 7, z: 0, angle: 6.0, alive: true, inVeh: false, driver: false, run: true, health: 90, vehicle: null, room: rooms[1] },
  ],
  shared: { money: 10, wanted: 0, clock: 13.5 },
  mission: { stage: 0, state: 'none', present: 3 },
  entities: [],
});

t('de code: verdieping en appartement in twee bytes', () => {
  assert.equal(R.roomCode(0, 0), R.ROOM_NONE);
  const c = R.roomCode(7, 712);
  assert.ok(c > 0 && c <= 0xffff);
  assert.equal(R.roomFloor(c), 7); assert.equal(R.roomApt(c), 12);
  assert.equal(R.roomApt(R.roomCode(7, 0)), 0);
  assert.ok(R.sameRoom(c, R.roomCode(7, 712)) && !R.sameRoom(c, R.roomCode(7, 0)) && !R.sameRoom(R.roomCode(3, 0), R.roomCode(4, 0)));
});

t('zonder kamers blijft de snapshot byte voor byte gelijk', () => {
  const a = K.encodeSnapshot(1, 2, 3, SNAP([0, 0]));
  const plain = SNAP(); for (const p of plain.players) delete p.room;
  const b = K.encodeSnapshot(1, 2, 3, plain);
  assert.deepEqual([...a], [...b]);
  const d = K.decodeSnapshot(a);
  assert.ok(d && d.players.every((p) => p.room === undefined));
});

t('kamercodes heen en terug', () => {
  const codes = [R.roomCode(3, 305), R.roomCode(5, 0)];
  const buf = K.encodeSnapshot(1, 2, 3, SNAP(codes));
  assert.equal(buf.length, K.encodeSnapshot(1, 2, 3, SNAP([0, 0])).length + 2 + 2 * 3, 'twee bytes kop en drie per speler');
  const d = K.decodeSnapshot(buf);
  assert.ok(d);
  assert.equal(d.players[0].room, codes[0]); assert.equal(d.players[1].room, codes[1]);
  const one = K.decodeSnapshot(K.encodeSnapshot(1, 2, 3, SNAP([0, codes[0]])));
  assert.equal(one.players[0].room, undefined); assert.equal(one.players[1].room, codes[0]);
});

t('een kapot blok wordt afgewezen', () => {
  const buf = K.encodeSnapshot(1, 2, 3, SNAP([R.roomCode(2, 201), 0]));
  assert.equal(K.decodeSnapshot(buf.subarray(0, buf.length - 1)), null, 'te kort');
  const wrong = buf.slice(); wrong[wrong.length - 3] = 9; // een slot dat niet in de snapshot staat
  assert.equal(K.decodeSnapshot(wrong), null, 'onbekende speler');
  const extra = new Uint8Array(buf.length + 1); extra.set(buf); extra[buf.length] = 1;
  assert.equal(K.decodeSnapshot(extra), null, 'rommel erachter');
});

t('de host zet de code in het record, de gast op de figuur, de figuur volgt de ruimte', () => {
  assert.match(src('coopnet.js'), /r\.room = b\.interiorRoom & 0xffff/);
  assert.match(src('coopclient.js'), /b\.coopRoom = p\.room \| 0/);
  assert.match(src('coopfigures3d.js'), /sameRoom\(f\.coopRoom, mijn\)/);
  assert.match(src('interiors.js'), /p\.interiorRoom = S\.inside && S\.inside\.room/);
  assert.match(src('coopclient.js'), /b\.interiorRoom \| 0\) > 0\) && b === hoofdspeler/, 'een gast op een verdieping houdt zijn eigen plek');
  assert.doesNotMatch(src('multiplayerroom.js'), /isHost|coopRole/, 'geen hostrecht');
});

console.log(process.exitCode ? 'multiplayerroom_test: MISLUKT' : `multiplayerroom_test: ${n} controles ok`);
