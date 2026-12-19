// Keurt de bouwketen van de Rust-rekenkernen (ADR 0076): ABI in Rust en JS gelijk, bronhash stabiel, het manifest past bij de bron,
// en de loader valt bij elke fout terug op JS zonder dat een kern iets anders uitrekent.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { sourceHash, abiFromRust, abiFromJs, readManifest, WASM_FILE } from './lib/wasmsrc.mjs';
import { initWasm, wasmStatus, wasmAbort, GDE_WASM_ABI } from '../game/js/wasm/loader.js';
import * as K from '../game/js/wasm/kernels.js';

assert.equal(abiFromRust(), abiFromJs(), 'ABI in lib.rs en loader.js verschilt');
assert.equal(abiFromJs(), GDE_WASM_ABI);
assert.equal(sourceHash(), sourceHash(), 'bronhash niet stabiel');
assert.match(sourceHash(), /^[0-9a-f]{64}$/);

if (fs.existsSync(WASM_FILE)) {
  const m = readManifest();
  assert.ok(m, 'manifest ontbreekt naast de .wasm');
  assert.equal(m.srcHash, sourceHash(), 'de .wasm is gebouwd uit een andere bron (node scripts/wasm_build.mjs)');
  const bytes = fs.readFileSync(WASM_FILE);
  assert.equal(m.sha256, crypto.createHash('sha256').update(bytes).digest('hex'));
  assert.equal(m.abi, GDE_WASM_ABI);
  assert.ok(bytes.length < 200 * 1024, 'de .wasm hoort klein te blijven: ' + bytes.length);
} else console.log('wasm_build_test: geen gebouwde .wasm, alleen de bron-controles');

// terugval: kapotte bytes, geen wasm-module, verkeerde ABI
const poly = Float64Array.from([0, 0, 10, 0, 10, 10, 0, 10]);
const want = K.pointInPolygon(5, 5, poly, 4);
for (const bad of [new Uint8Array([1, 2, 3, 4]), new Uint8Array(0), Uint8Array.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0])]) {
  await initWasm({ bytes: bad, force: true });
  assert.equal(wasmStatus().status, 'js', 'kapotte bytes horen de terugval te geven');
  assert.ok(wasmStatus().reden);
  assert.equal(K.backend(), 'js');
  assert.equal(K.pointInPolygon(5, 5, poly, 4), true);
  assert.equal(K.pointInPolygon(50, 5, poly, 4), false);
}
if (fs.existsSync(WASM_FILE)) {
  await initWasm({ bytes: fs.readFileSync(WASM_FILE), force: true });
  assert.equal(K.backend(), 'wasm');
  assert.equal(K.pointInPolygon(5, 5, poly, 4), want);
  wasmAbort('test');
  assert.equal(K.backend(), 'js', 'na een afbreking draait alles op JS');
  assert.equal(K.pointInPolygon(5, 5, poly, 4), want);
}
console.log('wasm_build_test: ok');
