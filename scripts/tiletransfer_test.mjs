// #1040: een gedecodeerde tegel houdt de hele opgeblazen tegel niet meer vast via een raster- of blob-view, en de werker geeft die
// buffers over (transfer) in plaats van ze te kopiëren. Puur: een echte .gdt-blob uit encodeBlob, structuredClone als postMessage.
import assert from 'node:assert/strict';
import { encodeBlob, decodeBlob, SECTION } from '../game/js/gdt.js';
import { tileTransfer, splitTile, createPartServer } from '../game/js/tileparts.js';

let ok = 0, n = 0;
const test = (naam, fn) => { n++; try { fn(); ok++; console.log('ok ' + naam); } catch (e) { console.log('FOUT ' + naam + ': ' + (e && e.stack || e)); } };

const ring = (k) => Array.from({ length: 8 }, (_, i) => [k * 10 + i, k * 3 - i]);
function blob(rows = 300) {
  const cells = new Uint8Array(64 * 64 * 2);
  for (let i = 0; i < cells.length; i++) cells[i] = (i * 7) & 255;
  return encodeBlob({
    i: 2, j: -1, flags: 1,
    sections: [
      { type: SECTION.BUILDINGS, rows: Array.from({ length: rows }, (_, k) => ({ gid: 1000 + k, pts: ring(k), h: 6 + (k % 5), type: 'house' })) },
      { type: SECTION.RASTER, raster: { w: 64, h: 64, cell: 2, x0: 0, y0: 0, codec: 1, data: cells } },
      { type: SECTION.BLOB, name: 'proef', bytes: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9]) },
    ],
  });
}

test('een raster en een blob hebben elk hun eigen, compacte buffer (geen view in de hele tegel)', () => {
  const bytes = blob();
  const t = decodeBlob(bytes);
  const r = t.sections.find((s) => s.raster).raster, b = t.sections.find((s) => s.bytes);
  assert.equal(r.data.byteOffset, 0);
  assert.equal(r.data.buffer.byteLength, r.data.byteLength, 'raster bezit zijn buffer');
  assert.equal(b.bytes.buffer.byteLength, 9, 'blob bezit zijn buffer');
  assert.notEqual(r.data.buffer, bytes.buffer);
  assert.ok(bytes.byteLength > r.data.byteLength * 1.5, 'de proeftegel is groter dan zijn raster (anders bewijst de test niets)');
  // de inhoud is ongewijzigd
  assert.equal(r.data[0], 0); assert.equal(r.data[1], 7); assert.deepEqual([...b.bytes], [1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test('tileTransfer noemt precies de eigen buffers, elk een keer, en geen gedeelde', () => {
  const t = decodeBlob(blob());
  const tr = tileTransfer(t);
  assert.equal(tr.length, 2);
  assert.ok(tr.every((x) => x instanceof ArrayBuffer));
  // een view in een gedeelde buffer gaat nooit mee
  const shared = new Uint8Array(100);
  const gedeeld = { sections: [{ raster: { data: shared.subarray(10, 20) } }, { bytes: shared.subarray(20, 30) }] };
  assert.deepEqual(tileTransfer(gedeeld), []);
  assert.deepEqual(tileTransfer(null), []);
  assert.deepEqual(tileTransfer({ sections: [{ rows: [] }] }), []);
});

test('overdragen (structuredClone met transfer, zoals postMessage) geeft dezelfde tegel en kopieert de buffers niet', () => {
  const t = decodeBlob(blob());
  const voor = JSON.stringify(t.sections.map((s) => s.raster ? [...s.raster.data.slice(0, 16)] : s.bytes ? [...s.bytes] : s.rows.length));
  const tr = tileTransfer(t);
  const kopie = structuredClone({ id: 1, tile: t }, { transfer: tr });
  const na = JSON.stringify(kopie.tile.sections.map((s) => s.raster ? [...s.raster.data.slice(0, 16)] : s.bytes ? [...s.bytes] : s.rows.length));
  assert.equal(na, voor);
  assert.equal(tr[0].byteLength, 0, 'de buffer is overgedragen (losgekoppeld in de werker)');
});

test('zonder compacte buffer kopieerde een kloon de hele opgeblazen tegel (de oude toestand, als vergelijking)', () => {
  const bytes = blob();
  const view = bytes.subarray(100, 200);
  const k = structuredClone(view);
  assert.equal(k.buffer.byteLength, bytes.byteLength, 'een view kloont zijn hele buffer mee');
});

test('de werker draagt de buffers over voor een kleine tegel en voor de kop van een grote, nooit voor de rijendelen', () => {
  const posts = [];
  const server = createPartServer((msg, transfer) => posts.push({ msg, transfer: transfer || [] }), { partWeight: 200, single: 300 });
  // groot: kop met raster en blob, daarna delen met alleen rijen
  const groot = decodeBlob(blob(400));
  assert.ok(server.job(7, groot, null, true) > 1);
  assert.equal(posts[0].transfer.length, 2, 'de kop draagt raster en blob over');
  server.message({ id: 7, pull: 1000 });
  assert.ok(posts.length > 2);
  assert.ok(posts.slice(1).every((p) => p.transfer.length === 0), 'rijendelen hebben niets over te dragen');
  // zonder transfer (?perfoff=tegeloverdracht): geen lijst
  posts.length = 0;
  server.job(8, decodeBlob(blob(400)), null, false);
  assert.equal(posts[0].transfer.length, 0);
  // klein: in een bericht, met overdracht
  posts.length = 0;
  const klein = decodeBlob(blob(2));
  assert.ok(splitTile(klein, 200, 1e9).tile);
  const s2 = createPartServer((msg, transfer) => posts.push({ msg, transfer: transfer || [] }), { partWeight: 200, single: 1e9 });
  assert.equal(s2.job(9, klein, null, true), 1);
  assert.equal(posts[0].transfer.length, 2);
});

console.log(`tiletransfer_test: ${ok}/${n}`);
process.exit(ok === n ? 0 : 1);
