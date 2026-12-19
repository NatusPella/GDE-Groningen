// Gedeelde hulp voor de WASM-tests en de benchmark (ADR 0076): de gebouwde .wasm laden en een seed-gebaseerde rng.
import fs from 'node:fs';
import { WASM_FILE } from './wasmsrc.mjs';
import { initWasm, wasmStatus } from '../../game/js/wasm/loader.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// true als de .wasm geladen is; false als hij niet gebouwd is (de tests doen dan alleen de JS-controles en zeggen dat).
export async function loadKernels() {
  if (!fs.existsSync(WASM_FILE)) { console.log('wasm: geen gebouwde .wasm (node scripts/wasm_build.mjs); alleen de JS-controles lopen'); return false; }
  await initWasm({ bytes: fs.readFileSync(WASM_FILE), force: true });
  const s = wasmStatus();
  if (s.status !== 'wasm') throw new Error('wasm laadt niet: ' + s.reden);
  return true;
}

export const sameBits = (a, b) => a.length === b.length && Buffer.compare(Buffer.from(a.buffer, a.byteOffset, a.byteLength), Buffer.from(b.buffer, b.byteOffset, b.byteLength)) === 0;
