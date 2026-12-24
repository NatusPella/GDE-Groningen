// IndexedDB storage for both per-game saves (savestore.js: 'meta', 'tekst') and dynamic top-level save slots
// (slotstore.js: 'slots', 'slotRecovery', 'slotThumbs', 'slotScope') in database KEYS.saveStore.
// Both web and Electron share this path; if IndexedDB is unavailable or blocked (Node tests, strict private mode),
// the game falls back gracefully to localStorage.
import { makeSaveStore } from './savestore.js';
import { KEYS } from './storagekeys.js';

export const DB_NAAM = KEYS.saveStore;
export const DB_VERSIE = 2;
export const SLOT_STORES = Object.freeze(['slots', 'slotRecovery', 'slotThumbs', 'slotScope']);
const OPEN_TIMEOUT_MS = 3000;

function createSharedOpener(idb = (typeof indexedDB !== 'undefined' ? indexedDB : null), { dbName = DB_NAAM, timeoutMs = OPEN_TIMEOUT_MS } = {}) {
  if (!idb) return null;
  let dbp = null;
  const open = () => {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      let settled = false;
      const done = (fn, val) => { if (settled) return; settled = true; clearTimeout(timer); fn(val); };
      const timer = setTimeout(() => done(rej, new Error('indexeddb timeout')), timeoutMs);
      let r;
      try { r = idb.open(dbName, DB_VERSIE); } catch (e) { done(rej, e); return; }
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('tekst')) db.createObjectStore('tekst');
        if (!db.objectStoreNames.contains('slots')) db.createObjectStore('slots');
        if (!db.objectStoreNames.contains('slotRecovery')) db.createObjectStore('slotRecovery');
        if (!db.objectStoreNames.contains('slotThumbs')) db.createObjectStore('slotThumbs');
        if (!db.objectStoreNames.contains('slotScope')) db.createObjectStore('slotScope');
      };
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
  // fn(t, uit) fills uit.v; the promise resolves only on transaction commit so writes are durable on disk
  const tx = (stores, mode, fn) => open().then((db) => new Promise((res, rej) => {
    const uit = { v: undefined };
    let t;
    try { t = db.transaction(stores, mode); } catch (e) { rej(e); return; }
    t.oncomplete = () => res(uit.v);
    t.onerror = () => rej(t.error || new Error('indexeddb'));
    t.onabort = () => rej(t.error || new Error('afgebroken'));
    try { fn(t, uit); } catch (e) { rej(e); try { t.abort(); } catch (e2) { uit.v = undefined; } }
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

export function makeSlotIdbBackend(idb = (typeof indexedDB !== 'undefined' ? indexedDB : null), opts = {}) {
  const opener = opts._opener || createSharedOpener(idb, opts);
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
    del: (storeName, key) => tx([storeName], 'readwrite', (t) => {
      t.objectStore(storeName).delete(key);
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
export function memorySlotBackend({ quota = Infinity, failOnBatch = false } = {}) {
  const stores = { slots: new Map(), slotRecovery: new Map(), slotThumbs: new Map(), slotScope: new Map() };
  const totalSize = () => {
    let s = 0;
    for (const m of Object.values(stores)) for (const [k, v] of m) s += String(k).length + String(v).length;
    return s;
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
      const m = stores[storeName];
      const k = String(key);
      const prev = m.get(k);
      m.set(k, value);
      if (totalSize() > quota) {
        if (prev === undefined) m.delete(k); else m.set(k, prev);
        const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e;
      }
    },
    async del(storeName, key) {
      const m = stores[storeName];
      if (m) m.delete(String(key));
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

let sharedOpener;
function getSharedOpener() {
  if (sharedOpener === undefined) {
    try { sharedOpener = createSharedOpener(); } catch (e) { sharedOpener = null; }
  }
  return sharedOpener;
}

let store;
// The single per-game save store of this window (or null without IndexedDB).
export function getSaveStore() {
  if (store === undefined) {
    const b = makeSaveBackendFrom(getSharedOpener());
    store = b ? makeSaveStore(b) : null;
  }
  return store;
}

let slotBackend;
// The single top-level slot IndexedDB backend of this window (or null without IndexedDB).
export function getSlotIdbBackend() {
  if (slotBackend === undefined) {
    const op = getSharedOpener();
    slotBackend = op ? makeSlotIdbBackend(null, { _opener: op }) : null;
  }
  return slotBackend;
}

// Requests persistent storage once so the browser does not evict saves under disk pressure.
let persistGevraagd = false;
export function vraagBlijvendeOpslag() {
  if (persistGevraagd) return;
  persistGevraagd = true;
  try { if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => false); } catch (e) { persistGevraagd = true; }
}
