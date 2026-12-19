// node --import ./scripts/lib/wasmpreload.mjs scripts/<test>.mjs: draait een bestaande test met de WASM-kernen aan (zonder dit draaien ze op de JS-terugval).
import { loadKernels } from './wasmtest.mjs';
const on = await loadKernels();
globalThis.__wasmOn = on;
if (process.env.WASM_STATS) {
  const { wasmCalls } = await import('../../game/js/wasm/graphwasm.js');
  process.on('exit', () => console.error('wasm-aanroepen', JSON.stringify(wasmCalls)));
}
