// Keurt de bouwketen van de Rust-rekenkernen (ADR 0076): ABI in Rust en JS gelijk, bronhash stabiel, het manifest past bij de bron,
// en de loader valt bij elke fout terug op JS zonder dat een kern iets anders uitrekent.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { sourceHash, abiFromRust, abiFromJs, readManifest, WASM_FILE } from './lib/wasmsrc.mjs';
import { initWasm, wasmStatus, wasmEx, wasmAbort, GDE_WASM_ABI } from '../game/js/wasm/loader.js';
import { writeInstanceMatricesAuto } from '../game/js/wasm/simwasm.js';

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
const xs = Float64Array.from([3]), ys = Float64Array.from([4]), zs = Float64Array.from([1]), ang = Float64Array.from([0.5]);
const want = new Float32Array(16);
writeInstanceMatricesAuto(want, xs, ys, zs, ang, 1);
for (const bad of [new Uint8Array([1, 2, 3, 4]), new Uint8Array(0), Uint8Array.from([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0])]) {
  await initWasm({ bytes: bad, force: true });
  assert.equal(wasmStatus().status, 'js', 'kapotte bytes horen de terugval te geven');
  assert.ok(wasmStatus().reden);
  assert.equal(wasmEx(), null);
  const out = new Float32Array(16);
  writeInstanceMatricesAuto(out, xs, ys, zs, ang, 1);
  assert.deepEqual(out, want);
}
if (fs.existsSync(WASM_FILE)) {
  await initWasm({ bytes: fs.readFileSync(WASM_FILE), force: true });
  assert.equal(wasmStatus().status, 'wasm');
  assert.ok(wasmEx());
  const outWasm = new Float32Array(16);
  writeInstanceMatricesAuto(outWasm, xs, ys, zs, ang, 1);
  assert.deepEqual(outWasm, want);
  wasmAbort('test');
  assert.equal(wasmStatus().status, 'js', 'na een afbreking draait alles op JS');
  assert.equal(wasmEx(), null);
  const outAbort = new Float32Array(16);
  writeInstanceMatricesAuto(outAbort, xs, ys, zs, ang, 1);
  assert.deepEqual(outAbort, want);
}
console.log('wasm_build_test: ok');
