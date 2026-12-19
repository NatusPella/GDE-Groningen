// Laadt de Rust-rekenkernen (wasm/, ADR 0076): feature-detectie, een synchroon opvraagbare stand en een belofte om op te wachten.
// Elke fout (geen WebAssembly, ophalen of compileren mislukt, ABI-verschil, ?perfoff=wasm) laat de stand op 'js': de kernen in kernels.js
// vallen dan terug op hun JS-implementatie (ref/). Het spel start nooit op de .wasm te wachten.
// Geen netwerk buiten de eigen bestanden: de .wasm komt van dezelfde herkomst als het spel (app:-schema in Electron, de webversie).
import { perfOff } from '../devflags.js';

// Moet gelijk zijn aan `pub const ABI` in wasm/src/lib.rs (scripts/wasm_build_test.mjs bewaakt dat).
export const GDE_WASM_ABI = 1;
export const WASM_PATH = 'wasm/gde-kernels.wasm';

const S = { status: 'idle', reden: null, ex: null, bytes: 0, promise: null, buf: null, v: null };

export const wasmStatus = () => ({ status: S.status, reden: S.reden, bytes: S.bytes });
export const wasmReadySync = () => S.status === 'wasm';
export const wasmEx = () => (S.status === 'wasm' ? S.ex : null);
export const wasmReady = () => S.promise || initWasm();

function fail(reden) { S.status = 'js'; S.reden = reden; S.ex = null; return S; }

// bytes (ArrayBuffer of Uint8Array): laad uit geheugen (tests en node); anders ophalen van de pagina-herkomst.
export function initWasm({ bytes = null, url = null, force = false } = {}) {
  if (S.promise && !force) return S.promise;
  S.promise = (async () => {
    try {
      if (!force && perfOff('wasm')) return fail('uit (?perfoff=wasm)');
      if (typeof WebAssembly !== 'object' || typeof WebAssembly.instantiate !== 'function') return fail('geen WebAssembly');
      let data = bytes;
      if (!data) {
        if (typeof fetch !== 'function') return fail('geen fetch');
        const base = typeof document !== 'undefined' && document.baseURI ? document.baseURI : import.meta.url;
        const res = await fetch(url || new URL(WASM_PATH, base).href);
        if (!res.ok) return fail('ophalen mislukt (' + res.status + ')');
        data = await res.arrayBuffer();
      }
      const { instance } = await WebAssembly.instantiate(data, {});
      const ex = instance.exports;
      if (typeof ex.gde_abi !== 'function' || ex.gde_abi() !== GDE_WASM_ABI) return fail('ABI-verschil');
      S.ex = ex; S.bytes = data.byteLength; S.status = 'wasm'; S.reden = null;
      return S;
    } catch (e) {
      return fail(String((e && e.message) || e));
    }
  })();
  return S.promise;
}

// Na een uitzondering in een kern: de rest van de sessie op de JS-terugval (een half geschreven arena is niet te vertrouwen).
export function wasmAbort(reden) { fail('afgebroken: ' + reden); }

// Tijdelijke ruimte in de arena: mark, werk, release. api.put kopieert een typed array naar het geheugen (pointer terug);
// api.f64/i32/u32/u8 lezen een gebied als view. Views worden na elke alloc vers gemaakt (het geheugen kan groeien).
const CTOR = { f64: Float64Array, f32: Float32Array, i32: Int32Array, u32: Uint32Array, u8: Uint8Array };
export function arenaApi(ex) {
  const buf = () => ex.memory.buffer;
  const api = {
    ex,
    alloc: (bytes) => {
      const p = ex.gde_alloc(bytes);
      if (!p) throw new RangeError('wasm: geen geheugen meer');
      return p;
    },
    view: (kind, ptr, len) => new CTOR[kind](buf(), ptr, len),
    put: (arr) => {
      const p = api.alloc(arr.byteLength || 16);
      new arr.constructor(buf(), p, arr.length).set(arr);
      return p;
    },
    f64: (p, n) => new Float64Array(buf(), p, n),
    i32: (p, n) => new Int32Array(buf(), p, n),
    u32: (p, n) => new Uint32Array(buf(), p, n),
    u8: (p, n) => new Uint8Array(buf(), p, n),
  };
  return api;
}

let API = null;
export function scratch(fn) {
  const ex = wasmEx();
  if (!ex) throw new Error('wasm niet beschikbaar');
  if (!API || API.ex !== ex) API = arenaApi(ex);
  const m = ex.gde_mark();
  try { return fn(API); } finally { ex.gde_release(m); }
}
// Blijvende ruimte (een raster, een graaf): geeft { value, free } terug; free geeft de ruimte terug als er niets later is gereserveerd.
export function persist(fn) {
  const ex = wasmEx();
  if (!ex) throw new Error('wasm niet beschikbaar');
  if (!API || API.ex !== ex) API = arenaApi(ex);
  const m = ex.gde_mark();
  let value;
  try { value = fn(API); } catch (e) { ex.gde_release(m); throw e; }
  const end = ex.gde_mark();
  return { value, api: API, free: () => { if (wasmEx() === ex && ex.gde_mark() === end) ex.gde_release(m); } };
}
