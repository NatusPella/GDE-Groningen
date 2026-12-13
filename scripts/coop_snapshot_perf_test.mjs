// Samen spelen, prestatie (#1592): de snapshot-romp wordt een keer per tick gecodeerd (elke gast een eigen kop), de wachtrij van het
// datakanaal wordt gelezen, en coophud/coopscene stringifyen niet meer per beeld.   node scripts/coop_snapshot_perf_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createLink, makeRng } from '../game/js/net/memtransport.js';
import { HostSession, ClientSession, SNAP_BUFFER_MAX } from '../game/js/net/session.js';
import { encodeSnapshot, encodeSnapshotGedeeld, readHeader } from '../game/js/net/codec.js';
import { vormSleutel, uitnodigingVorm } from '../game/js/coopmeedoen.js';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

// 1. gedeelde codering: byte voor byte gelijk aan de gewone, per gast een eigen kop
const snap = { players: [{ slot: 0, x: 1, y: 2, z: 0, angle: 1, alive: true, health: 90 }], shared: { money: 5, wanted: 1, clock: 10 }, mission: { stage: 2, state: 'run', present: 3 }, entities: [{ id: 3, kind: 40, x: 4, z: 5, angle: 0.5 }], looks: [] };
const a = encodeSnapshotGedeeld(10, 111, 7, snap), b = encodeSnapshotGedeeld(11, 222, 8, snap), c = encodeSnapshotGedeeld(12, 333, 9, { ...snap });
const eq = (x, y) => x.length === y.length && x.every((v, i) => v === y[i]);
ok(eq(a, encodeSnapshot(10, 111, 7, snap)), 'eerste gast: gewone bytes');
ok(eq(b, encodeSnapshot(11, 222, 8, snap)), 'tweede gast (hergebruikte romp): precies de gewone bytes met zijn eigen kop');
ok(eq(c, encodeSnapshot(12, 333, 9, { ...snap })), 'een ander object: opnieuw gecodeerd');
const hb = readHeader(b); ok(hb.seq === 11 && hb.tick === 222 && hb.ack === 8, 'kop van de tweede gast klopt');
b[20] ^= 0xff; ok(eq(encodeSnapshotGedeeld(13, 1, 1, snap).subarray(11), encodeSnapshot(13, 1, 1, snap).subarray(11)), 'een gast die zijn bytes aanpast raakt de romp van de volgende niet');

// 2. een vol datakanaal slaat snapshots over
const link = createLink({ latency: 0.02, seed: 7 });
const sim = { applyInput() {}, snapshot: () => ({ players: [{ slot: 0, x: 1, y: 1, z: 0, angle: 0, alive: true, health: 100 }], shared: { money: 0, wanted: 0, clock: 0 }, mission: { stage: 0, state: 'none', present: 3 }, entities: [] }), fullState: () => ({}) };
const INFO = { game: 'gde', proto: 1, version: '0.50.0', tiles: 'abc', story: 'oud' };
const rand = makeRng(3);
const host = new HostSession(link.a, { info: INFO, seed: 1, sim }, rand), client = new ClientSession(link.b, { info: INFO }, rand);
const step = (s) => { for (let t = 0; t < s; t += 1 / 60) { host.tick(1 / 60); client.tick(1 / 60); link.advance(1 / 60); } };
for (let i = 0; i < 900 && client.status !== 'ok'; i++) step(1 / 60);
ok(client.status === 'ok', 'gekoppeld');
let verstuurd = 0; const echt = link.a.send.bind(link.a); link.a.send = (x, ...r) => { verstuurd++; return echt(x, ...r); };
step(1); const zonder = verstuurd;
link.a.buffered = () => SNAP_BUFFER_MAX + 1;
verstuurd = 0; step(1);
ok(zonder > 15 && verstuurd < zonder / 2 && host.snapOvergeslagen > 10, `vol kanaal: snapshots vervallen (${zonder} -> ${verstuurd}, ${host.snapOvergeslagen} overgeslagen)`);
link.a.buffered = () => 0; verstuurd = 0; step(1);
ok(verstuurd >= zonder - 3, 'weer leeg: de snapshots lopen weer');

// 3. geen stringify per beeld
const v1 = uitnodigingVorm({ label: 'De overval' }), v2 = uitnodigingVorm({ label: 'De overval' }), v3 = uitnodigingVorm({ label: 'Een ander' });
ok(vormSleutel(v1) === vormSleutel(v2) && vormSleutel(v1) !== vormSleutel(v3), 'zelfde kaart: zelfde sleutel; andere kaart: andere sleutel');
const hud = fs.readFileSync(new URL('../game/js/coophud.js', import.meta.url), 'utf8'), scn = fs.readFileSync(new URL('../game/js/coopscene.js', import.meta.url), 'utf8');
ok(!/JSON\.stringify\(v\)/.test(hud) && /vormSleutel\(v\)/.test(hud), 'coophud: geen JSON.stringify(v) per beeld');
ok(!/const key = JSON\.stringify\(sc\)/.test(scn) && /scSleutel\(sc\)/.test(scn), 'coopscene: de scene-tekst wordt per object onthouden');
const rtc = fs.readFileSync(new URL('../game/js/net/rtcroom.js', import.meta.url), 'utf8');
ok(/buffered: \(\) => ch\.bufferedAmount/.test(rtc), 'rtcroom geeft bufferedAmount door');
console.log(`coop_snapshot_perf_test: ${n} ok`);
