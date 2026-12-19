// Laadt de Rust-rekenkernen (wasm/, ADR 0076): feature-detectie, een synchroon opvraagbare stand en een belofte om op te wachten.
// Elke fout (geen WebAssembly, ophalen of compileren mislukt, ABI-verschil, ?perfoff=wasm) laat de stand op 'js': de kernen in kernels.js
// vallen dan terug op hun JS-implementatie (ref/). Het spel start nooit op de .wasm te wachten.
// Geen netwerk buiten de eigen bestanden: de .wasm komt van dezelfde herkomst als het spel (app:-schema in Electron, de webversie).

// Moet gelijk zijn aan `pub const ABI` in wasm/src/lib.rs (scripts/wasm_build_test.mjs bewaakt dat).
export const GDE_WASM_ABI = 2;
export const WASM_PATH = 'wasm/gde-kernels.wasm';

// ?perfoff=wasm (naast andere stappen: ?perfoff=schaduw+wasm). Een leaf-module: geen devflags, zodat ook een worker hem kan laden
// (de pagina geeft zijn zoekreeks mee aan de worker-URL).
function urlOff() {
  try {
    if (typeof location === 'undefined') return false;
    const v = new URLSearchParams(location.search).get('perfoff');
    if (v && v.split(/[+ ]/).includes('wasm')) return true;
    return typeof globalThis.__perfOffDyn !== 'undefined' && globalThis.__perfOffDyn.has('wasm');
  } catch (e) { return false; }
}
export const wasmUrlOff = urlOff;

const S = { status: 'idle', reden: null, ex: null, bytes: 0, promise: null, buf: null, v: null };

export const wasmStatus = () => ({ status: S.status, reden: S.reden, bytes: S.bytes });
export const wasmReadySync = () => S.status === 'wasm';
export const wasmEx = () => (S.status === 'wasm' ? S.ex : null);
export const wasmReady = () => S.promise || initWasm();

function fail(reden) { S.status = 'js'; S.reden = reden; S.ex = null; return S; }

// De pagina: naast de index. Een worker (game/js/*.js): een map hoger. Geen webadres: altijd de eigen herkomst.
function wasmUrl() {
  if (typeof document !== 'undefined' && document.baseURI) return new URL(WASM_PATH, document.baseURI).href;
  if (typeof self !== 'undefined' && self.location) return new URL('../' + WASM_PATH, self.location.href).href;
  return new URL('../../' + WASM_PATH, import.meta.url).href;
}

// bytes (ArrayBuffer of Uint8Array): laad uit geheugen (tests en node); anders ophalen van de pagina-herkomst.
export function initWasm({ bytes = null, url = null, force = false } = {}) {
  if (S.promise && !force) return S.promise;
  S.promise = (async () => {
    try {
      if (!force && urlOff()) return fail('uit (?perfoff=wasm)');
      if (typeof WebAssembly !== 'object' || typeof WebAssembly.instantiate !== 'function') return fail('geen WebAssembly');
      let data = bytes;
      if (!data) {
        if (typeof fetch !== 'function') return fail('geen fetch');
        const res = await fetch(url || wasmUrl());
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
let depth = 0;
export function scratch(fn) {
  const ex = wasmEx();
  if (!ex) throw new Error('wasm niet beschikbaar');
  if (!API || API.ex !== ex) API = arenaApi(ex);
  const m = ex.gde_mark();
  depth++;
  try { return fn(API); } finally { depth--; ex.gde_release(m); }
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

// Blijvende, hergebruikte ruimte per naam (een graaf, de gebouwen, het hoogteveld): groeit geometrisch, de oude plek blijft liggen tot een reset.
// Nooit binnen scratch() aanroepen: de arena geeft die ruimte aan het einde van de scratch weer vrij.
const SLOTS = new Map();
export function slotPtr(name, bytes) {
  const ex = wasmEx();
  if (!ex) throw new Error('wasm niet beschikbaar');
  if (depth > 0) throw new Error('slotPtr binnen scratch');
  let s = SLOTS.get(name);
  if (!s || s.ex !== ex || s.cap < bytes) {
    const cap = Math.max(64, Math.ceil(bytes * 1.25));
    const p = ex.gde_alloc(cap);
    if (!p) throw new RangeError('wasm: geen geheugen meer');
    s = { ex, ptr: p, cap };
    SLOTS.set(name, s);
  }
  return s.ptr;
}
// Kopieer een typed array naar de slot `name` en geef de pointer.
export function slotPut(name, arr) {
  const ptr = slotPtr(name, arr.byteLength);
  if (!API || API.ex !== wasmEx()) API = arenaApi(wasmEx());
  new arr.constructor(API.ex.memory.buffer, ptr, arr.length).set(arr);
  return ptr;
}
export const inScratch = () => depth > 0;
