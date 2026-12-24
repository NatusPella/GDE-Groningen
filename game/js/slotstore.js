// Dynamic IndexedDB slot storage, one-time localStorage migration, and beforeunload safety buffer.
//
// Primary mode ('idb'): top-level slots, recovery copies, thumbnails, and stashed per-slot scoped
// progress live in IndexedDB (KEYS.saveStore v2: 'slots', 'slotRecovery', 'slotThumbs', 'slotScope')
// with an in-memory write-through mirror for synchronous game reads and a serialized async write queue.
//
// Fallback mode ('localStorage'): when IndexedDB is unavailable, blocked, or fails migration, all
// operations degrade cleanly to localStorage with a clear Dutch status message.
//
// Unload safety: because IndexedDB writes are asynchronous and cannot block beforeunload/pagehide,
// leave-time autosaves also write synchronously to KEYS.saveUnloadBuffer in localStorage and are
// replayed into IndexedDB on the next boot.
import { KEYS, LEGACY_SLOT_SCAN_MAX, slotKey, slotRecoveryKey, slotThumbKey } from './storagekeys.js';
import { getSlotIdbBackend } from './savestoreidb.js';

export const FALLBACK_STATUS_TEKST = 'Beperkte opslagmodus (zonder IndexedDB): opgeslagen spellen staan in de browseropslag.';

const INDEX_KEY = '__index__';
const BACKUP_KEY = '__backup__';
const MIGRATED_KEY = '__migrated__';
const SCOPE_OWNER_KEY = '__owner__';

const SLOT_RE = /^gde-save-slot-(\d+)-nieuw$/;
const RECOVERY_RE = /^gde-save-slot-(\d+)-herstel-nieuw$/;
const THUMB_RE = /^gde-save-thumb-(\d+)-nieuw$/;
const SCOPE_STASH_RE = /^gde-scope-(\d+):(.+)$/;

function defaultLocalStorage() {
  try { return typeof window !== 'undefined' ? window.localStorage : null; } catch (e) { return null; }
}

// Maps a logical storage key (used by saveslots.js / savescope.js) to its IndexedDB { store, key }.
export function mapKeyToIdb(k) {
  if (typeof k !== 'string') return null;
  if (k === KEYS.saveSlots) return { store: 'slots', key: INDEX_KEY };
  if (k === KEYS.saveBackup) return { store: 'slots', key: BACKUP_KEY };
  if (k === KEYS.save) return { store: 'slots', key: '1' };
  if (k === slotRecoveryKey(1)) return { store: 'slotRecovery', key: '1' };
  let m = SLOT_RE.exec(k);
  if (m) return { store: 'slots', key: String(Number(m[1])) };
  m = RECOVERY_RE.exec(k);
  if (m) return { store: 'slotRecovery', key: String(Number(m[1])) };
  m = THUMB_RE.exec(k);
  if (m) return { store: 'slotThumbs', key: String(Number(m[1])) };
  m = SCOPE_STASH_RE.exec(k);
  if (m) return { store: 'slotScope', key: `${Number(m[1])}:${m[2]}` };
  if (k === KEYS.saveScope) return { store: 'slotScope', key: SCOPE_OWNER_KEY };
  return null;
}

// Maps an IndexedDB (store, key) entry back to its logical storage key.
export function mapIdbToKey(store, key) {
  const k = String(key);
  if (store === 'slots') {
    if (k === INDEX_KEY) return KEYS.saveSlots;
    if (k === BACKUP_KEY) return KEYS.saveBackup;
    if (k === MIGRATED_KEY) return null;
    const n = Number(k);
    return Number.isInteger(n) && n >= 1 ? slotKey(n) : null;
  }
  if (store === 'slotRecovery') {
    const n = Number(k);
    return Number.isInteger(n) && n >= 1 ? slotRecoveryKey(n) : null;
  }
  if (store === 'slotThumbs') {
    const n = Number(k);
    return Number.isInteger(n) && n >= 1 ? slotThumbKey(n) : null;
  }
  if (store === 'slotScope') {
    if (k === SCOPE_OWNER_KEY) return KEYS.saveScope;
    const colon = k.indexOf(':');
    if (colon > 0) return `gde-scope-${k.slice(0, colon)}:${k.slice(colon + 1)}`;
    return null;
  }
  return null;
}

function collectLegacyKeys(ls) {
  const found = new Set();
  if (!ls) return found;
  for (const k of [KEYS.saveSlots, KEYS.saveBackup, KEYS.saveScope]) {
    try { if (ls.getItem(k) !== null) found.add(k); } catch (e) { /* ignore */ }
  }
  for (let n = 1; n <= LEGACY_SLOT_SCAN_MAX; n++) {
    for (const k of [slotKey(n), slotRecoveryKey(n), slotThumbKey(n)]) {
      try { if (ls.getItem(k) !== null) found.add(k); } catch (e) { /* ignore */ }
    }
  }
  // Scan all enumerable keys for higher dynamic slots and gde-scope-* stashed keys
  try {
    const len = typeof ls.length === 'number' ? ls.length : 0;
    for (let i = 0; i < len; i++) {
      const k = typeof ls.key === 'function' ? ls.key(i) : null;
      if (!k) continue;
      if (SLOT_RE.test(k) || RECOVERY_RE.test(k) || THUMB_RE.test(k) || SCOPE_STASH_RE.test(k)) found.add(k);
    }
  } catch (e) { /* non-enumerable mock storage */ }
  return found;
}

// One-time migration from localStorage to IndexedDB.
// Legacy localStorage keys are NEVER deleted until the IndexedDB batch transaction commits AND
// full read-back verification confirms every migrated record matches.
export async function migrateLocalToIdb(ls, backend) {
  if (!backend) return { ok: false, migrated: false, verified: false, count: 0 };
  try {
    const already = await backend.get('slots', MIGRATED_KEY);
    if (already === true) return { ok: true, migrated: false, verified: true, count: 0 };
  } catch (e) {
    return { ok: false, migrated: false, verified: false, count: 0 };
  }
  if (!ls) {
    try {
      await backend.batch([{ store: 'slots', key: MIGRATED_KEY, value: true }]);
      return { ok: true, migrated: true, verified: true, count: 0 };
    } catch (e) {
      return { ok: false, migrated: false, verified: false, count: 0 };
    }
  }

  const keys = collectLegacyKeys(ls);
  const ops = [];
  const removable = [];
  for (const k of keys) {
    let val;
    try { val = ls.getItem(k); } catch (e) { continue; }
    if (val === null) continue;
    const mapped = mapKeyToIdb(k);
    if (!mapped) continue;
    ops.push({ type: 'put', store: mapped.store, key: mapped.key, value: val });
    // Keep KEYS.saveScope in localStorage so synchronous boot readers still see the active owner;
    // all slot texts, recovery copies, thumbnails, backups, and stashed scope keys can be cleaned up.
    if (k !== KEYS.saveScope) removable.push(k);
  }
  ops.push({ type: 'put', store: 'slots', key: MIGRATED_KEY, value: true });

  // Step 1: Commit single atomic IndexedDB transaction across all stores
  try {
    await backend.batch(ops);
  } catch (e) {
    return { ok: false, migrated: false, verified: false, count: 0 };
  }

  // Step 2: Verify read-back of every written record before deleting any localStorage key
  let snap;
  try {
    snap = await backend.loadAll();
  } catch (e) {
    return { ok: false, migrated: false, verified: false, count: 0 };
  }
  for (const op of ops) {
    const actual = snap && snap[op.store] ? snap[op.store][String(op.key)] : undefined;
    if (actual !== op.value) {
      return { ok: false, migrated: false, verified: false, count: 0, why: 'verify' };
    }
  }

  // Step 3: Verification passed — mark migrated and remove legacy localStorage keys
  try { ls.setItem(KEYS.saveIdbMigrated, '1'); } catch (e) { /* best effort */ }
  for (const k of removable) {
    try { ls.removeItem(k); } catch (e) { /* best effort */ }
  }
  return { ok: true, migrated: true, verified: true, count: ops.length - 1 };
}

// --- beforeunload / pagehide synchronous safety buffer ----------------------------------------

function savedAtOf(raw) {
  if (typeof raw !== 'string' || !raw) return 0;
  try {
    const d = JSON.parse(raw);
    return d && typeof d === 'object' && Number.isFinite(d.savedAt) ? d.savedAt : 0;
  } catch (e) { return 0; }
}

export function writeUnloadBuffer(ls, n, text, savedAt = Date.now()) {
  const s = ls || defaultLocalStorage();
  if (!s || !Number.isInteger(n) || n < 1 || typeof text !== 'string' || !text) return false;
  try {
    s.setItem(KEYS.saveUnloadBuffer, JSON.stringify({ slot: n, text, savedAt: Number.isFinite(savedAt) ? savedAt : Date.now() }));
    return true;
  } catch (e) { return false; }
}

export function clearUnloadBuffer(ls) {
  const s = ls || defaultLocalStorage();
  if (!s) return;
  try { s.removeItem(KEYS.saveUnloadBuffer); } catch (e) { /* ignore */ }
}

export async function replayUnloadBuffer(ls, backend) {
  const s = ls || defaultLocalStorage();
  if (!s || !backend) return { replayed: false };
  let raw = null;
  try { raw = s.getItem(KEYS.saveUnloadBuffer); } catch (e) { return { replayed: false }; }
  if (!raw) return { replayed: false };
  let buf = null;
  try { buf = JSON.parse(raw); } catch (e) { clearUnloadBuffer(s); return { replayed: false }; }
  if (!buf || !Number.isInteger(buf.slot) || buf.slot < 1 || typeof buf.text !== 'string' || !buf.text) {
    clearUnloadBuffer(s);
    return { replayed: false };
  }
  const slotKeyId = String(buf.slot);
  let existing = null;
  try { existing = await backend.get('slots', slotKeyId); } catch (e) { return { replayed: false }; }
  const existingAt = savedAtOf(existing);
  const bufAt = Math.max(Number.isFinite(buf.savedAt) ? buf.savedAt : 0, savedAtOf(buf.text));
  if (typeof existing === 'string' && existing === buf.text) {
    clearUnloadBuffer(s);
    return { replayed: false };
  }
  if (typeof existing === 'string' && existingAt > bufAt && existingAt > 0) {
    clearUnloadBuffer(s);
    return { replayed: false };
  }
  const ops = [];
  if (typeof existing === 'string' && existing) {
    ops.push({ type: 'put', store: 'slotRecovery', key: slotKeyId, value: existing });
  }
  ops.push({ type: 'put', store: 'slots', key: slotKeyId, value: buf.text });
  try {
    await backend.batch(ops);
    const verified = await backend.get('slots', slotKeyId);
    if (verified === buf.text) {
      clearUnloadBuffer(s);
      return { replayed: true, slot: buf.slot };
    }
  } catch (e) {
    return { replayed: false };
  }
  return { replayed: false };
}

// --- In-memory write-through storage adapter backed by IndexedDB ------------------------------

export function createIdbStorageAdapter(snap, backend, { mirrorLs = null } = {}) {
  const cache = new Map();
  if (snap && typeof snap === 'object') {
    for (const [storeName, entries] of Object.entries(snap)) {
      if (!entries || typeof entries !== 'object') continue;
      for (const [key, val] of Object.entries(entries)) {
        const logical = mapIdbToKey(storeName, key);
        if (logical && typeof val === 'string') cache.set(logical, val);
      }
    }
  }

  let writeQueue = Promise.resolve();
  let lastWriteError = null;
  const enqueue = (fn) => {
    const p = writeQueue.then(fn, fn);
    writeQueue = p.catch((e) => { lastWriteError = e; });
    return p;
  };

  return {
    _isIdbAdapter: true,
    getItem(k) {
      const key = String(k);
      if (cache.has(key)) return cache.get(key);
      // Unmapped keys (e.g. non-slot keys) fall through to mirrorLs if provided
      if (!mapKeyToIdb(key) && mirrorLs) {
        try { return mirrorLs.getItem(key); } catch (e) { return null; }
      }
      return null;
    },
    setItem(k, v) {
      const key = String(k);
      const val = String(v);
      const mapped = mapKeyToIdb(key);
      if (!mapped) {
        if (mirrorLs) mirrorLs.setItem(key, val);
        return;
      }
      cache.set(key, val);
      // Keep KEYS.saveScope mirrored in localStorage so synchronous boot reads stay in sync
      if (key === KEYS.saveScope && mirrorLs) {
        try { mirrorLs.setItem(key, val); } catch (e) { /* best effort */ }
      }
      enqueue(async () => {
        await backend.put(mapped.store, mapped.key, val);
        // Once a slot write commits to IndexedDB, any pending unload buffer is superseded
        if (mapped.store === 'slots' && mapped.key !== INDEX_KEY && mapped.key !== BACKUP_KEY) {
          clearUnloadBuffer(mirrorLs);
        }
      });
    },
    removeItem(k) {
      const key = String(k);
      const mapped = mapKeyToIdb(key);
      if (!mapped) {
        if (mirrorLs) mirrorLs.removeItem(key);
        return;
      }
      cache.delete(key);
      if (key === KEYS.saveScope && mirrorLs) {
        try { mirrorLs.removeItem(key); } catch (e) { /* best effort */ }
      }
      enqueue(() => backend.del(mapped.store, mapped.key));
    },
    key(i) {
      const keys = [...cache.keys()];
      return i >= 0 && i < keys.length ? keys[i] : null;
    },
    get length() {
      return cache.size;
    },
    flush() {
      return writeQueue.then(() => {
        const err = lastWriteError;
        lastWriteError = null;
        if (err) throw err;
        return true;
      });
    },
    lastError() {
      return lastWriteError;
    },
  };
}

// --- Singleton runtime state for the browser window ------------------------------------------

let storeMode = 'localStorage'; // 'idb' | 'localStorage'
let activeAdapter = null;
let fallbackLs = null;
let initPromise = null;
let fallbackNotice = '';

export const getSlotStorageMode = () => storeMode;
export const isIdbSlotMode = () => storeMode === 'idb' && !!activeAdapter;
export const getFallbackStatusText = () => (storeMode === 'localStorage' ? fallbackNotice : '');

// Returns the active storage for default (null) callers in saveslots.js:
// IndexedDB write-through adapter when initialized in IDB mode, otherwise localStorage.
export function getActiveSlotStorage() {
  return activeAdapter || fallbackLs || defaultLocalStorage();
}

// Waits for all queued IndexedDB slot writes to commit to disk.
export async function flushSlotWrites() {
  if (activeAdapter && typeof activeAdapter.flush === 'function') {
    await activeAdapter.flush();
  }
  return true;
}

// Initializes IndexedDB slot storage, runs one-time migration & unload buffer replay, and hydrates
// the in-memory mirror. Safe to call multiple times (returns the same promise).
export function initSlotStore({ ls = defaultLocalStorage(), backend = undefined, force = false } = {}) {
  if (initPromise && !force) return initPromise;
  fallbackLs = ls || null;
  initPromise = (async () => {
    const idb = backend !== undefined ? backend : getSlotIdbBackend();
    if (!idb) {
      storeMode = 'localStorage';
      activeAdapter = null;
      fallbackNotice = FALLBACK_STATUS_TEKST;
      return { mode: 'localStorage', migrated: false, replayed: false, fallback: true };
    }
    try {
      const mig = await migrateLocalToIdb(ls, idb);
      if (!mig.ok) {
        storeMode = 'localStorage';
        activeAdapter = null;
        fallbackNotice = FALLBACK_STATUS_TEKST;
        return { mode: 'localStorage', migrated: false, replayed: false, fallback: true };
      }
      const rep = await replayUnloadBuffer(ls, idb);
      const snap = await idb.loadAll();
      activeAdapter = createIdbStorageAdapter(snap, idb, { mirrorLs: ls });
      storeMode = 'idb';
      fallbackNotice = '';
      return { mode: 'idb', migrated: mig.migrated, replayed: !!rep.replayed, fallback: false };
    } catch (e) {
      storeMode = 'localStorage';
      activeAdapter = null;
      fallbackNotice = FALLBACK_STATUS_TEKST;
      return { mode: 'localStorage', migrated: false, replayed: false, fallback: true };
    }
  })();
  return initPromise;
}

// For pure unit tests only: resets singleton state between isolated test cases.
export function resetSlotStoreForTest() {
  storeMode = 'localStorage';
  activeAdapter = null;
  fallbackLs = null;
  initPromise = null;
  fallbackNotice = '';
}
