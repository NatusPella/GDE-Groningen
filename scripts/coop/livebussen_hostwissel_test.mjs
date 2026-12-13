// Live bussen bij een hostwissel (#922, ADR 0063, besluit eigenaar 13-12: niets alleen de host, alleen kicken): per sessie vraagt precies
// ÉÉN speler de bron op, namelijk wie de wereld draait (updateGameplay). Wisselt de host (#439), dan gaat het opvragen vanzelf over naar de
// nieuwe host: de oude vraagt niets meer, de nieuwe begint bij zijn eerste beeld, en de bron krijgt niet vaker aan te kloppen dan eens per interval.
// Pure test met de echte buslive.js en een nep-fetch; de koppeling met main.js staat als bronregel.
//   node scripts/coop/livebussen_hostwissel_test.mjs
import '../node3d.mjs';
import assert from 'node:assert';
import fs from 'node:fs';
import { maakBusLive } from '../../game/js/buslive.js';
import { LIVE_BRON } from '../../game/js/livebussen.js';
import { prepareLine } from '../../game/js/busroutes.js';

const lijn = prepareLine({ id: 1, ref: '5', from: 'Groningen, Station', to: 'Winsum, Busstation', pts: [[0, 0], [1500, 0], [3000, 0]], stops: [{ x: 0, y: 0 }, { x: 1500, y: 0 }, { x: 3000, y: 0 }] });

const vi = (n) => { const o = []; while (n > 127) { o.push((n % 128) | 128); n = Math.floor(n / 128); } o.push(n); return o; };
const len = (f, b) => [...vi(f * 8 + 2), ...vi(b.length), ...b];
const str = (f, s) => len(f, [...Buffer.from(s)]);
const int = (f, n) => [...vi(f * 8), ...vi(n)];
const feed = () => new Uint8Array(len(1, [...str(1, '1.0'), ...int(2, 0)]));
const respons = (bytes) => ({ ok: true, status: 200, headers: { get: () => null }, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });

let t = 2_000_000_000;
const speler = (naam) => {
  const s = { naam, rol: 'client', opvragen: 0 };
  s.live = maakBusLive({ fetchFn: async () => { s.opvragen++; return respons(feed()); }, nu: () => t, instellingen: () => ({ liveBussen: true }), toegestaan: () => true, opts: { jitter: () => 1 } });
  return s;
};
// een beeld van main.js: alleen wie de wereld draait (host) komt bij busLive.tick (een gast keert eerder terug in updateGameplay)
const beeld = async (s) => { if (s.rol === 'client') return; await s.live.tick([lijn], t); };

const A = speler('A'), B = speler('B'), C = speler('C');
A.rol = 'host';
const stap = async (s) => { t += 1000; for (const x of s) await beeld(x); };

// 1. voor de wissel: alleen de host vraagt op, de gasten nooit
for (let i = 0; i < 200; i++) await stap([A, B, C]);
assert.ok(A.opvragen >= 2, `de host vraagt op: ${A.opvragen}`);
assert.strictEqual(B.opvragen + C.opvragen, 0, 'een gast haalt niets op');
const voor = A.opvragen;

// 2. de host wisselt naar B (#439): A wordt gast, B draait de wereld
A.rol = 'client'; B.rol = 'host';
const wisselT = t;
await stap([A, B, C]);
assert.strictEqual(B.opvragen, 1, 'de nieuwe host vraagt bij zijn eerste beeld op');
assert.strictEqual(A.opvragen, voor, 'de oude host vraagt niets meer');
for (let i = 0; i < 400; i++) await stap([A, B, C]);
const sessie = A.opvragen - voor + B.opvragen;
const interval = LIVE_BRON.interval / 1000 * (1 - LIVE_BRON.spreiding);
const tijd = (t - wisselT) / 1000;
assert.ok(sessie <= Math.ceil(tijd / interval) + 1, `de bron krijgt na de wissel niet vaker aan te kloppen dan eens per interval: ${sessie} opvragen in ${Math.round(tijd)} s`);
assert.strictEqual(C.opvragen, 0, 'de derde speler (gast) blijft zonder opvraag');

// 3. nog een wissel, B -> C, en een kick van de host die terugkomt: er is altijd precies één opvrager
B.rol = 'client'; C.rol = 'host'; const b0 = B.opvragen; await stap([A, B, C]);
assert.strictEqual(C.opvragen, 1); assert.strictEqual(B.opvragen, b0);

// 4. de koppeling: busLive.tick staat in updateGameplay NA de vroege return van een gast, dus alleen bij wie de wereld draait
const main = fs.readFileSync(new URL('../../game/js/main.js', import.meta.url), 'utf8');
const fn = main.indexOf('function updateGameplay(dt) {');
const gastRet = main.indexOf("world.coopRole === 'client' && world.coopNet && world.coopNet.joined) {", fn);
const tick = main.indexOf('busLive.tick(getBusLines())', fn);
assert.ok(fn > 0 && gastRet > fn && tick > gastRet, 'de live-bussen-opvraag zit na de vroege return van een gast in updateGameplay');
const adr = fs.readFileSync(new URL('../../.specs-fire/standards/adr/0063-live-bussen-host-haalt-op.md', import.meta.url), 'utf8');
assert.ok(/hostwissel|nieuwe host/i.test(adr), 'ADR 0063 noemt de overdracht bij een hostwissel');
console.log('livebussen_hostwissel_test: ok');
