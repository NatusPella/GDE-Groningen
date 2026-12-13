// Een tegel in begrensde delen van de decoder-werker naar de hoofdthread (game/js/tileparts.js, F7 streaming).
// Puur: neptegels, een nepklok en een neptimer; geen Worker, geen browser.
import assert from 'node:assert/strict';
import { PART_WEIGHT, SINGLE_MAX, WEIGHT_PER_MS, IDLE_MS, weigh, splitTile, createAssembler, createPartServer, createPartFlow } from '../game/js/tileparts.js';
import { makeWorkerDecoder } from '../game/js/tilestore.js';

let ok = 0, n = 0;
const test = async (naam, fn) => { n++; try { await fn(); ok++; console.log('ok ' + naam); } catch (e) { console.log('FOUT ' + naam + ': ' + (e && e.stack || e)); } };

// een neptegel: `rows` gebouwen met elk `pts` punten, wegen, een raster en een sectie zonder rijen
function tegel(rows = 400, pts = 12) {
  const ring = (k) => Array.from({ length: pts }, (_, i) => [k * 10 + i, k * 3 - i]);
  return {
    i: 3, j: -2, flags: 5,
    sections: [
      { type: 1, version: 1, rows: Array.from({ length: rows }, (_, k) => ({ pts: ring(k), h: 6 + (k % 5), type: 'house' })), gids: Array.from({ length: rows }, (_, k) => 20000000 + k) },
      { type: 2, version: 1, rows: Array.from({ length: rows >> 1 }, (_, k) => ({ pts: ring(k).slice(0, 4), kind: 'residential', name: 'Straat ' + k })), gids: Array.from({ length: rows >> 1 }, (_, k) => 30000000 + k) },
      { type: 9, version: 1, raster: { w: 4, h: 4, cell: 5, data: new Uint8Array(32) } },
      { type: 7, version: 1, rows: Array.from({ length: 30 }, (_, k) => ({ gid: 30000000 + k, z: [0, 1, 2, 1, 0] })) },
      { type: 12, version: 1, rows: [] },
    ],
  };
}

await test('splitsen en samenvoegen geeft dezelfde tegel terug (rijen en ids in dezelfde volgorde)', () => {
  const t = tegel();
  const sp = splitTile(t);
  assert.ok(sp.parts && sp.parts.length > 3, 'een zware tegel wordt gesplitst');
  assert.equal(sp.head.sections[0].rows.length, 0, 'de kop draagt geen rijen');
  assert.equal(sp.head.sections[0].n, 400);
  assert.equal(sp.head.sections[2].raster, t.sections[2].raster, 'een sectie zonder rijen reist met de kop');
  const asm = createAssembler(JSON.parse(JSON.stringify(sp.head, (k, v) => (v instanceof Uint8Array ? [...v] : v))));
  for (const p of sp.parts) asm.add(JSON.parse(JSON.stringify(p)));
  const uit = asm.tile();
  const kaal = JSON.parse(JSON.stringify(t, (k, v) => (v instanceof Uint8Array ? [...v] : v)));
  assert.deepStrictEqual(uit, kaal);
});

await test('een lichte tegel gaat in één bericht, zoals voorheen', () => {
  const t = tegel(8, 4);
  const sp = splitTile(t);
  assert.equal(sp.tile, t);
  assert.ok(sp.weight <= SINGLE_MAX);
});

await test('geen deel is zwaarder dan PART_WEIGHT, behalve een deel van één rij', () => {
  const t = tegel(600, 20);
  t.sections[0].rows[17].pts = Array.from({ length: 9000 }, (_, i) => [i, i]); // één reusachtige rij
  const sp = splitTile(t);
  let som = 0;
  for (const p of sp.parts) {
    som += p.rows.length;
    assert.ok(p.w <= PART_WEIGHT + 1e-6 || p.rows.length === 1, `deel van ${p.rows.length} rijen weegt ${p.w}`);
    assert.ok(Math.abs(p.rows.reduce((s, r) => s + weigh(r) + (p.gids ? 0.15 : 0), 0) - p.w) < 1e-6, 'het gewicht van een deel is de som van zijn rijen');
  }
  assert.equal(som, 600 + 300 + 30);
  assert.ok(PART_WEIGHT / WEIGHT_PER_MS <= 1.5, 'een deel is hoogstens ca. 1,5 ms deserialiseren');
});

// server en flow rug aan rug, met een wachtrij als "draad" (niets komt synchroon aan)
function koppel({ pumpFirst = false } = {}) {
  let klok = 0;
  const timers = [];
  const naarMain = [], naarWerker = [];
  const klaar = new Map();
  const server = createPartServer((msg) => naarMain.push(msg));
  const flow = createPartFlow({ onTile: (id, tile) => klaar.set(id, tile), now: () => klok, setTimer: (fn, ms) => { const t = { fn, at: klok + ms }; timers.push(t); return t; }, clearTimer: (t) => { const i = timers.indexOf(t); if (i >= 0) timers.splice(i, 1); } });
  const lever = () => { let k = 0; while (naarMain.length || naarWerker.length) { while (naarWerker.length) server.message(naarWerker.shift()); while (naarMain.length) { const m = naarMain.shift(); if (!flow.message(m.id, m) && m.tile) klaar.set(m.id, m.tile); k++; } } return k; };
  const tijd = (ms) => { klok += ms; for (const t of [...timers]) if (t.at <= klok) { timers.splice(timers.indexOf(t), 1); t.fn(); } };
  const start = (id, t, prio = () => 100) => { flow.expect(id, { post: (m) => naarWerker.push(m), prio }); server.job(id, t); };
  if (pumpFirst) flow.pump(1);
  return { server, flow, lever, tijd, start, klaar, naarMain, naarWerker, timers, get klok() { return klok; } };
}

await test('vóór de eerste pomp (de boot) komt alles meteen', () => {
  const k = koppel();
  k.start(1, tegel());
  k.lever();
  assert.ok(k.klaar.get(1), 'de tegel is heel zonder één pomp');
  assert.equal(k.server.open, 0, 'de werker houdt niets vast');
  assert.equal(k.klaar.get(1).sections[0].rows.length, 400);
});

await test('met een pomp: hoogstens zoveel delen per beeld als het budget toelaat, en de tegel komt af', () => {
  const k = koppel({ pumpFirst: true });
  k.start(1, tegel());
  const delen = splitTile(tegel()).parts.length;
  k.lever(); // alleen de kop
  assert.equal(k.klaar.size, 0);
  let beelden = 0, maxPerBeeld = 0;
  while (!k.klaar.has(1) && beelden < 500) {
    k.tijd(16);
    k.flow.pump(1, false); // 1 ms: ca. één deel
    const aangekomen = k.lever();
    maxPerBeeld = Math.max(maxPerBeeld, aangekomen);
    beelden++;
  }
  assert.ok(k.klaar.has(1), 'de tegel komt af');
  assert.ok(maxPerBeeld <= 2, `hoogstens 1 tot 2 delen per beeld bij 1 ms, was ${maxPerBeeld}`);
  assert.ok(beelden >= delen / 2, 'de delen zijn over de beelden gespreid');
  assert.equal(k.server.open, 0);
});

await test('de pomp meldt wat er sinds de vorige pomp binnenkwam (ms), binnen het budget', () => {
  const k = koppel({ pumpFirst: true });
  k.start(1, tegel(900, 16));
  k.lever();
  let max = 0, som = 0;
  for (let b = 0; b < 2000 && !k.klaar.has(1); b++) { k.tijd(16); const ms = k.flow.pump(2, true); max = Math.max(max, ms); som += ms; k.lever(); }
  assert.ok(k.klaar.has(1));
  assert.ok(max <= 2 * 0.5 + PART_WEIGHT / WEIGHT_PER_MS + 1e-6, `met rijen in de wachtrij krijgen de delen de helft van het budget (plus hoogstens één deel), was ${max}`);
  assert.ok(som > 0);
});

await test('nooit hangen: zonder pomp gedurende IDLE_MS wordt alles getrokken', () => {
  const k = koppel({ pumpFirst: true });
  k.start(1, tegel());
  k.lever();
  assert.equal(k.klaar.size, 0);
  k.tijd(IDLE_MS + 5); // niemand pompt (een titelscherm, een verborgen tab): de neptimer loopt af
  k.lever();
  assert.ok(k.klaar.has(1), 'de tegel is er na de stilte');
  assert.equal(k.timers.length, 0, 'geen timer blijft staan als er niets meer wacht');
});

await test('een tegel die nu nodig is (prioriteit onder 0: een shot, een teleport) komt in één keer', () => {
  const k = koppel({ pumpFirst: true });
  k.start(1, tegel(), () => -500);
  k.lever();
  assert.ok(k.klaar.has(1), 'bij de kop al helemaal getrokken');
  // en een tegel waarvan de prioriteit pas later onder 0 zakt
  let p = 300;
  k.start(2, tegel(), () => p);
  k.lever();
  assert.ok(!k.klaar.has(2));
  p = -1000;
  k.tijd(16); k.flow.pump(0.1, true); k.lever();
  assert.ok(k.klaar.has(2));
});

await test('de dichtstbijzijnde tegel eerst', () => {
  const k = koppel({ pumpFirst: true });
  k.start(1, tegel(), () => 900);
  k.start(2, tegel(), () => 120);
  k.lever();
  for (let b = 0; b < 2000 && k.klaar.size < 1; b++) { k.tijd(16); k.flow.pump(1, false); k.lever(); }
  assert.deepEqual([...k.klaar.keys()], [2], 'de tegel op 120 m is af voor die op 900 m');
});

await test('forget: de werker laat de delen los, een laat deel wordt genegeerd', () => {
  const k = koppel({ pumpFirst: true });
  k.start(1, tegel());
  k.lever();
  assert.equal(k.server.open, 1);
  assert.equal(k.flow.forget(1), true);
  k.lever();
  assert.equal(k.server.open, 0);
  assert.equal(k.flow.message(1, { part: { s: 0, rows: [], w: 1 } }), true, 'een deel van een vergeten taak doet niets');
  assert.equal(k.flow.open, 0);
});

await test('makeWorkerDecoder met parts: de nepwerker levert in delen, de belofte geeft de hele tegel', async () => {
  const orig = globalThis.Worker;
  const berichten = [];
  globalThis.Worker = class {
    constructor() { this.server = createPartServer((msg) => setTimeout(() => this.onmessage({ data: msg }), 0)); }
    postMessage(m) { berichten.push(Object.keys(m).join(',')); if (m.bytes) setTimeout(() => this.server.job(m.id, tegel()), 0); else this.server.message(m); }
    terminate() {}
  };
  try {
    const decode = makeWorkerDecoder('nep.js', 1, null, { parts: true, timeoutMs: 2000 });
    const entry = { priority: 50 };
    const p = decode(new Uint8Array(4), null, entry);
    const tile = await p;
    assert.equal(tile.sections[0].rows.length, 400);
    assert.equal(tile.sections[0].gids.length, 400);
    assert.ok(berichten[0].includes('parts'), 'de werker krijgt de vraag om delen');
    assert.ok(berichten.some((b) => b === 'id,pull'), 'de hoofdthread trekt de delen');
    assert.equal(typeof decode.pump, 'function');
    assert.ok(decode.pump(3) > 0, 'de eerste pomp meldt wat er binnenkwam');
    assert.equal(decode.pump(3), 0, 'daarna niets onderweg: de pomp kost niets');
    decode.terminate();
    // zonder parts: het oude protocol, geen pull
    berichten.length = 0;
    const oud = makeWorkerDecoder('nep.js', 1, null, { timeoutMs: 2000 });
    assert.equal(oud.flow, null);
    assert.equal(oud.pump(3), 0);
    oud.terminate();
  } finally { globalThis.Worker = orig; }
});

console.log(`tileparts_test: ${ok}/${n} ok`);
process.exit(ok === n ? 0 : 1);
