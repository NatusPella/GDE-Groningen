// IndexedDB storage:
// - Per-game saves (savestore.js): database KEYS.saveStore, version 1 ('meta', 'tekst').
//   This database version is intentionally NEVER bumped so downgrading to an older game version keeps working.
// - Dynamic top-level save slots (slotstore.js): separate database KEYS.slotStore,
//   version 1 ('slots', 'slotRecovery', 'slotThumbs', 'slotScope'), with atomic compare-and-swap (putIfMatch)
//   and atomic slot allocation (allocateSlot) so two windows cannot overwrite each other's games.
import { makeSaveStore } from './savestore.js';
import { KEYS } from './storagekeys.js';

const DB_NAAM = KEYS.saveStore;
const DB_VERSIE = 1;
const SLOT_DB_NAAM = KEYS.slotStore;
const SLOT_DB_VERSIE = 1;
const SLOT_STORES = Object.freeze(['slots', 'slotRecovery', 'slotThumbs', 'slotScope']);
const OPEN_TIMEOUT_MS = 3000;
const INDEX_KEY = '__index__';

function makeSlotConflictError(current = null) {
  const e = new Error('slot modified by another window');
  e.name = 'SlotConflictError';
  e.conflict = true;
  e.current = current;
  return e;
}

function createOpener(idb, { dbName, version, onUpgrade, timeoutMs = OPEN_TIMEOUT_MS }) {
  if (!idb) return null;
  let dbp = null;
  const open = () => {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      let settled = false;
      const done = (fn, val) => { if (settled) return; settled = true; clearTimeout(timer); fn(val); };
      const timer = setTimeout(() => done(rej, new Error('indexeddb timeout')), timeoutMs);
      let r;
      try { r = idb.open(dbName, version); } catch (e) { done(rej, e); return; }
      r.onupgradeneeded = () => { onUpgrade(r.result); };
      r.onsuccess = () => {
        const db = r.result;
        db.onversionchange = () => { dbp = null; try { db.close(); } catch (e) { dbp = null; } };
        done(res, db);
      };
      r.onerror = () => done(rej, r.error || new Error('indexeddb'));
      r.onblocked = () => done(rej, new Error('indexeddb geblokkeerd'));
    });
    dbp.catch(() => { dbp = null; }); // next attempt opens fresh
    return dbp;
  };
  // fn(t, uit, fail) fills uit.v; the promise resolves only on transaction commit so writes are durable on disk.
  // Calling fail(err) aborts the transaction and rejects with err (preserving custom errors like SlotConflictError).
  const tx = (stores, mode, fn) => open().then((db) => new Promise((res, rej) => {
    const uit = { v: undefined };
    let customErr = null;
    let t;
    try { t = db.transaction(stores, mode); } catch (e) { rej(e); return; }
    const fail = (err) => {
      customErr = err;
      try { t.abort(); } catch (e) { customErr = customErr || e; }
    };
    t.oncomplete = () => res(uit.v);
    t.onerror = () => rej(customErr || t.error || new Error('indexeddb'));
    t.onabort = () => rej(customErr || t.error || new Error('afgebroken'));
    try { fn(t, uit, fail); } catch (e) { customErr = e; rej(e); try { t.abort(); } catch (e2) { uit.v = undefined; } }
  }));
  return { open, tx };
}

function readAllEntries(store) {
  return new Promise((res, rej) => {
    const out = {};
    const req = store.openCursor();
    req.onsuccess = () => {
      const cur = req.result;
      if (!cur) { res(out); return; }
      out[String(cur.key)] = cur.value;
      cur.continue();
    };
    req.onerror = () => rej(req.error || new Error('indexeddb'));
  });
}

function createSaveOpener(idb = (typeof indexedDB !== 'undefined' ? indexedDB : null), opts = {}) {
  return createOpener(idb, {
    dbName: opts.dbName || DB_NAAM,
    version: DB_VERSIE,
    timeoutMs: opts.timeoutMs || OPEN_TIMEOUT_MS,
    onUpgrade(db) {
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('tekst')) db.createObjectStore('tekst');
    },
  });
}

function createSlotOpener(idb = (typeof indexedDB !== 'undefined' ? indexedDB : null), opts = {}) {
  return createOpener(idb, {
    dbName: opts.dbName || SLOT_DB_NAAM,
    version: SLOT_DB_VERSIE,
    timeoutMs: opts.timeoutMs || OPEN_TIMEOUT_MS,
    onUpgrade(db) {
      for (const name of SLOT_STORES) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name);
      }
    },
  });
}

function makeSaveBackendFrom(opener) {
  if (!opener) return null;
  const { tx } = opener;
  return {
    all: () => tx(['meta'], 'readonly', (t, uit) => { const r = t.objectStore('meta').getAll(); r.onsuccess = () => { uit.v = r.result || []; }; }),
    getText: (id) => tx(['tekst'], 'readonly', (t, uit) => { const r = t.objectStore('tekst').get(id); r.onsuccess = () => { uit.v = typeof r.result === 'string' ? r.result : null; }; }),
    put: (m, text) => tx(text == null ? ['meta'] : ['meta', 'tekst'], 'readwrite', (t) => {
      t.objectStore('meta').put(m);
      if (text != null) t.objectStore('tekst').put(text, m.id);
    }),
    del: (id) => tx(['meta', 'tekst'], 'readwrite', (t) => { t.objectStore('meta').delete(id); t.objectStore('tekst').delete(id); }),
  };
}

function parseIndexObj(raw) {
  const idx = { active: 1, names: {}, ids: [] };
  if (typeof raw !== 'string' || !raw) return idx;
  try {
    const d = JSON.parse(raw);
    if (d && typeof d === 'object' && !Array.isArray(d)) {
      if (Number.isInteger(d.active) && d.active >= 1) idx.active = d.active;
      if (d.names && typeof d.names === 'object' && !Array.isArray(d.names)) {
        for (const [k, v] of Object.entries(d.names)) {
          const n = Number(k);
          if (Number.isInteger(n) && n >= 1 && typeof v === 'string') idx.names[n] = v;
        }
      }
      if (Array.isArray(d.ids)) {
        const seen = new Set();
        for (const id of d.ids) { if (Number.isInteger(id) && id >= 1 && !seen.has(id)) { seen.add(id); idx.ids.push(id); } }
        idx.ids.sort((a, b) => a - b);
      }
      if (d.fresh === true) idx.fresh = true;
      if (d.stay === true) idx.stay = true;
    }
  } catch (e) { return { active: 1, names: {}, ids: [] }; }
  return idx;
}

function pickFreeFromSets(used, want = 0) {
  if (Number.isInteger(want) && want >= 1 && !used.has(want)) return want;
  for (let n = 1; n <= 100000; n++) if (!used.has(n)) return n;
  return 0;
}

function makeSlotIdbBackend(idb = (typeof indexedDB !== 'undefined' ? indexedDB : null), opts = {}) {
  const opener = opts._opener || createSlotOpener(idb, opts);
  if (!opener) return null;
  const { tx } = opener;
  return {
    // Reads every entry across all 4 slot object stores in a single readonly transaction
    loadAll: () => tx(SLOT_STORES, 'readonly', (t, uit) => {
      const snap = { slots: {}, slotRecovery: {}, slotThumbs: {}, slotScope: {} };
      for (const name of SLOT_STORES) {
        const req = t.objectStore(name).openCursor();
        req.onsuccess = () => {
          const cur = req.result;
          if (!cur) return;
          snap[name][String(cur.key)] = cur.value;
          cur.continue();
        };
      }
      uit.v = snap;
    }),
    get: (storeName, key) => tx([storeName], 'readonly', (t, uit) => {
      const r = t.objectStore(storeName).get(key);
      r.onsuccess = () => { uit.v = r.result === undefined ? null : r.result; };
    }),
    put: (storeName, key, value) => tx([storeName], 'readwrite', (t) => {
      t.objectStore(storeName).put(value, key);
    }),
    // Atomic compare-and-swap: writes only if current value equals expectedPrev (undefined = unconditional).
    // Prevents a second window from silently overwriting changes committed by another window.
    putIfMatch: (storeName, key, value, expectedPrev) => tx([storeName], 'readwrite', (t, uit, fail) => {
      const st = t.objectStore(storeName);
      if (expectedPrev === undefined) {
        st.put(value, key);
        uit.v = true;
        return;
      }
      const r = st.get(key);
      r.onsuccess = () => {
        const cur = r.result === undefined ? null : r.result;
        if (cur !== expectedPrev) {
          fail(makeSlotConflictError(cur));
          return;
        }
        st.put(value, key);
        uit.v = true;
      };
    }),
    del: (storeName, key) => tx([storeName], 'readwrite', (t) => {
      t.objectStore(storeName).delete(key);
    }),
    // Atomic multi-window slot allocation: reads live keys + live __index__ in one readwrite tx,
    // picks an unused positive slot ID, merges into the live index, and persists it atomically.
    allocateSlot: ({ want = 0, name = '', fresh = false, defaultNameFn = (n) => `Opgeslagen spel ${n}` } = {}) =>
      tx(['slots', 'slotRecovery'], 'readwrite', (t, uit) => {
        const slotsSt = t.objectStore('slots');
        const recSt = t.objectStore('slotRecovery');
        const used = new Set();
        let idxRaw = null;
        let pending = 3;
        const finish = () => {
          if (--pending > 0) return;
          const idx = parseIndexObj(idxRaw);
          for (const id of idx.ids) used.add(id);
          const n = pickFreeFromSets(used, want);
          if (!n) { uit.v = { n: 0, indexJson: idxRaw }; return; }
          if (name && name !== defaultNameFn(n)) idx.names[n] = name; else delete idx.names[n];
          if (!idx.ids.includes(n)) { idx.ids.push(n); idx.ids.sort((a, b) => a - b); }
          idx.active = n;
          if (fresh) idx.fresh = true; else delete idx.fresh;
          delete idx.stay;
          const indexJson = JSON.stringify(idx);
          slotsSt.put(indexJson, INDEX_KEY);
          uit.v = { n, indexJson };
        };
        const rIdx = slotsSt.get(INDEX_KEY);
        rIdx.onsuccess = () => { idxRaw = typeof rIdx.result === 'string' ? rIdx.result : null; finish(); };
        const rSlots = slotsSt.getAllKeys();
        rSlots.onsuccess = () => {
          for (const k of rSlots.result || []) { const n = Number(k); if (Number.isInteger(n) && n >= 1) used.add(n); }
          finish();
        };
        const rRec = recSt.getAllKeys();
        rRec.onsuccess = () => {
          for (const k of rRec.result || []) { const n = Number(k); if (Number.isInteger(n) && n >= 1) used.add(n); }
          finish();
        };
      }),
    // Atomic multi-store batch write/delete (used for boot migration, slot deletion, and scope swaps)
    batch: (ops) => {
      const touched = [...new Set(ops.map((o) => o.store).filter((s) => SLOT_STORES.includes(s)))];
      if (!touched.length) return Promise.resolve();
      return tx(touched, 'readwrite', (t) => {
        for (const op of ops) {
          const st = t.objectStore(op.store);
          if (op.type === 'del') st.delete(op.key);
          else st.put(op.value, op.key);
        }
      });
    },
    readStore: (storeName) => opener.open().then((db) => {
      const t = db.transaction([storeName], 'readonly');
      return readAllEntries(t.objectStore(storeName));
    }),
  };
}

// Pure in-memory slot backend matching makeSlotIdbBackend's contract (for Node unit tests)
function memorySlotBackend({ quota = Infinity, failOnBatch = false } = {}) {
  const stores = { slots: new Map(), slotRecovery: new Map(), slotThumbs: new Map(), slotScope: new Map() };
  const totalSize = () => {
    let s = 0;
    for (const m of Object.values(stores)) for (const [k, v] of m) s += String(k).length + String(v).length;
    return s;
  };
  const writeOne = (storeName, key, value) => {
    const m = stores[storeName];
    const k = String(key);
    const prev = m.get(k);
    m.set(k, value);
    if (totalSize() > quota) {
      if (prev === undefined) m.delete(k); else m.set(k, prev);
      const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e;
    }
  };
  return {
    stores,
    async loadAll() {
      const snap = {};
      for (const name of SLOT_STORES) snap[name] = Object.fromEntries(stores[name]);
      return snap;
    },
    async get(storeName, key) {
      const m = stores[storeName];
      return m && m.has(String(key)) ? m.get(String(key)) : null;
    },
    async put(storeName, key, value) {
      writeOne(storeName, key, value);
    },
    async putIfMatch(storeName, key, value, expectedPrev) {
      const m = stores[storeName];
      const k = String(key);
      if (expectedPrev !== undefined) {
        const cur = m.has(k) ? m.get(k) : null;
        if (cur !== expectedPrev) throw makeSlotConflictError(cur);
      }
      writeOne(storeName, key, value);
      return true;
    },
    async del(storeName, key) {
      const m = stores[storeName];
      if (m) m.delete(String(key));
    },
    async allocateSlot({ want = 0, name = '', fresh = false, defaultNameFn = (n) => `Opgeslagen spel ${n}` } = {}) {
      const used = new Set();
      for (const k of stores.slots.keys()) { const n = Number(k); if (Number.isInteger(n) && n >= 1) used.add(n); }
      for (const k of stores.slotRecovery.keys()) { const n = Number(k); if (Number.isInteger(n) && n >= 1) used.add(n); }
      const idxRaw = stores.slots.has(INDEX_KEY) ? stores.slots.get(INDEX_KEY) : null;
      const idx = parseIndexObj(idxRaw);
      for (const id of idx.ids) used.add(id);
      const n = pickFreeFromSets(used, want);
      if (!n) return { n: 0, indexJson: idxRaw };
      if (name && name !== defaultNameFn(n)) idx.names[n] = name; else delete idx.names[n];
      if (!idx.ids.includes(n)) { idx.ids.push(n); idx.ids.sort((a, b) => a - b); }
      idx.active = n;
      if (fresh) idx.fresh = true; else delete idx.fresh;
      delete idx.stay;
      const indexJson = JSON.stringify(idx);
      writeOne('slots', INDEX_KEY, indexJson);
      return { n, indexJson };
    },
    async batch(ops) {
      if (failOnBatch) throw new Error('simulated batch failure');
      // Atomic copy-on-write so a mid-batch quota error leaves stores unchanged
      const backup = {};
      for (const name of SLOT_STORES) backup[name] = new Map(stores[name]);
      try {
        for (const op of ops) {
          const m = stores[op.store];
          if (!m) continue;
          if (op.type === 'del') m.delete(String(op.key));
          else m.set(String(op.key), op.value);
        }
        if (totalSize() > quota) {
          const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e;
        }
      } catch (e) {
        for (const name of SLOT_STORES) stores[name] = backup[name];
        throw e;
      }
    },
    async readStore(storeName) {
      return Object.fromEntries(stores[storeName] || []);
    },
  };
}

let saveOpener;
function getSaveOpener() {
  if (saveOpener === undefined) {
    try { saveOpener = createSaveOpener(); } catch (e) { saveOpener = null; }
  }
  return saveOpener;
}

let slotOpener;
function getSlotOpener() {
  if (slotOpener === undefined) {
    try { slotOpener = createSlotOpener(); } catch (e) { slotOpener = null; }
  }
  return slotOpener;
}

let store;
// The single per-game save store of this window (or null without IndexedDB).
export function getSaveStore() {
  if (store === undefined) {
    const b = makeSaveBackendFrom(getSaveOpener());
    store = b ? makeSaveStore(b) : null;
  }
  return store;
}

export function getSaveIdbBackend() {
  return makeSaveBackendFrom(getSaveOpener());
}

let slotBackend;
// The single top-level slot IndexedDB backend of this window (or null without IndexedDB).
export function getSlotIdbBackend() {
  if (slotBackend === undefined) {
    const op = getSlotOpener();
    slotBackend = op ? makeSlotIdbBackend(null, { _opener: op }) : null;
  }
  return slotBackend;
}
getSlotIdbBackend._test = {
  DB_NAAM, DB_VERSIE, SLOT_DB_NAAM, SLOT_DB_VERSIE, SLOT_STORES,
  makeSlotConflictError, makeSlotIdbBackend, memorySlotBackend,
};

// Requests persistent storage once so the browser does not evict saves under disk pressure.
let persistGevraagd = false;
export function vraagBlijvendeOpslag() {
  if (persistGevraagd) return;
  persistGevraagd = true;
  try { if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => false); } catch (e) { persistGevraagd = true; }
}
