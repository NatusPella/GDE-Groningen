// Dynamic IndexedDB slot storage, non-destructive one-time localStorage migration, multi-window
// conflict protection, unavailable-DB guard, and beforeunload safety buffer.
//
// Primary mode ('idb'): top-level slots, recovery copies, thumbnails, and stashed per-slot scoped
// progress live in separate IndexedDB database KEYS.slotStore (v1: 'slots',
// 'slotRecovery', 'slotThumbs', 'slotScope') with an in-memory write-through mirror, atomic
// compare-and-swap (putIfMatch) to prevent two windows from overwriting each other, cache rollback
// on write failure, and a serialized async write queue.
//
// Unavailable mode ('unavailable'): when this device previously migrated to IndexedDB
// (KEYS.saveIdbMigrated === '1') and IndexedDB is temporarily unavailable, we DO NOT silently fall
// back to localStorage with 0/stale games; instead we lock writes and show a clear Dutch notice
// that the player's games are not gone.
//
// Fallback mode ('localStorage'): only when IndexedDB has never been used on this device (e.g.
// strict private mode from first launch).
//
// Downgrade safety: legacy localStorage keys are NEVER deleted during migration, and KEYS.saveStore
// stays at version 1, so downgrading to an older version keeps working.
import { KEYS, LEGACY_SLOT_SCAN_MAX, slotKey, slotRecoveryKey, slotThumbKey } from './storagekeys.js';
import { getSlotIdbBackend } from './savestoreidb.js';

const FALLBACK_STATUS_TEKST = 'Beperkte opslagmodus (zonder IndexedDB): opgeslagen spellen staan in de browseropslag.';
export const UNAVAILABLE_STATUS_TEKST = 'De opslagdatabase is tijdelijk niet beschikbaar. Je opgeslagen spellen blijven bewaard; laden lukt nu even niet. Sluit andere vensters van het spel en laad de pagina opnieuw.';

const INDEX_KEY = '__index__';
const BACKUP_KEY = '__backup__';
const MIGRATED_KEY = '__migrated__';
const SCOPE_OWNER_KEY = '__owner__';

const SLOT_RE = /^gde-save-slot-(\d+)-nieuw$/;
const RECOVERY_RE = /^gde-save-slot-(\d+)-herstel-nieuw$/;
const THUMB_RE = /^gde-save-thumb-(\d+)-nieuw$/;
const SCOPE_STASH_RE = /^gde-scope-(\d+):(.+)$/;
const NUMERIC_KEY_RE = /^\d+$/;

function defaultLocalStorage() {
  try { return typeof window !== 'undefined' ? window.localStorage : null; } catch (e) { return null; }
}

function safeGet(ls, k) {
  if (!ls) return null;
  try { return ls.getItem(k); } catch (e) { return null; }
}

// Maps a logical storage key (used by saveslots.js / savescope.js) to its IndexedDB { store, key }.
function mapKeyToIdb(k) {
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
function mapIdbToKey(store, key) {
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
    if (safeGet(ls, k) !== null) found.add(k);
  }
  for (let n = 1; n <= LEGACY_SLOT_SCAN_MAX; n++) {
    for (const k of [slotKey(n), slotRecoveryKey(n), slotThumbKey(n)]) {
      if (safeGet(ls, k) !== null) found.add(k);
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
  } catch (e) { return found; }
  return found;
}

function savedAtOf(raw) {
  if (typeof raw !== 'string' || !raw) return 0;
  try {
    const d = JSON.parse(raw);
    return d && typeof d === 'object' && Number.isFinite(d.savedAt) ? d.savedAt : 0;
  } catch (e) { return 0; }
}

function parseScopeOwner(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  try {
    const d = JSON.parse(raw);
    return d && Number.isInteger(d.owner) ? d.owner : null;
  } catch (e) { return null; }
}

// After migration, if a player downgraded to an older version that wrote a newer save into legacy
// localStorage (slots 1..8) or switched the active scope owner, reconcile those changes back into
// IndexedDB. Only updates existing slots (so a deleted slot is never revived), and rescues any
// IndexedDB-only stashed scope keys if localStorage had an empty work key after a quota-limited
// downgrade so returning to the new version can never wipe IndexedDB progress.
async function syncNewerLegacyToIdb(ls, backend) {
  if (!ls || !backend) return 0;
  const ops = [];
  const syncedSlots = new Set();
  for (let n = 1; n <= LEGACY_SLOT_SCAN_MAX; n++) {
    const lsRaw = safeGet(ls, slotKey(n));
    if (!lsRaw) continue;
    let idbRaw = null;
    try { idbRaw = await backend.get('slots', String(n)); } catch (e) { continue; }
    if (typeof idbRaw !== 'string' || !idbRaw || idbRaw === lsRaw) continue;
    const lsAt = savedAtOf(lsRaw);
    const idbAt = savedAtOf(idbRaw);
    if (lsAt > 0 && idbAt > 0 && lsAt > idbAt) {
      ops.push({ type: 'put', store: 'slotRecovery', key: String(n), value: idbRaw });
      ops.push({ type: 'put', store: 'slots', key: String(n), value: lsRaw });
      syncedSlots.add(n);
    }
  }

  // Reconcile per-slot scope stashes when an older version switched slots or saved newer progress
  const lsScopeRaw = safeGet(ls, KEYS.saveScope);
  let idbScopeRaw = null;
  try { idbScopeRaw = await backend.get('slotScope', SCOPE_OWNER_KEY); } catch (e) { idbScopeRaw = null; }
  const lsOwner = parseScopeOwner(lsScopeRaw);
  const idbOwner = parseScopeOwner(idbScopeRaw);
  const ownerSwitched = lsOwner !== null && idbOwner !== null && lsOwner !== idbOwner;

  if (ownerSwitched || syncedSlots.size > 0) {
    let idbScope = {};
    try {
      const snap = await backend.loadAll();
      if (snap && snap.slotScope && typeof snap.slotScope === 'object') idbScope = snap.slotScope;
    } catch (e) { idbScope = {}; }

    if (ownerSwitched) {
      const prefix = `${lsOwner}:`;
      for (const entryKey of Object.keys(idbScope)) {
        if (!entryKey.startsWith(prefix)) continue;
        const workKey = entryKey.slice(prefix.length);
        const idbVal = idbScope[entryKey];
        const liveVal = safeGet(ls, workKey);
        if (liveVal !== null) {
          ops.push({ type: 'del', store: 'slotScope', key: entryKey });
        } else if (typeof idbVal === 'string') {
          // Rescue IDB-only stashed progress into work keys so an empty downgrade state never wipes IDB
          let restored = false;
          try { ls.setItem(workKey, idbVal); restored = true; } catch (e) { restored = false; }
          if (restored) ops.push({ type: 'del', store: 'slotScope', key: entryKey });
        }
      }
      for (const k of collectLegacyKeys(ls)) {
        const m = SCOPE_STASH_RE.exec(k);
        if (!m) continue;
        const slotNum = Number(m[1]);
        if (slotNum < 1 || slotNum === lsOwner) continue;
        const lsVal = safeGet(ls, k);
        const idbKey = `${slotNum}:${m[2]}`;
        if (lsVal !== null && idbScope[idbKey] !== lsVal) {
          ops.push({ type: 'put', store: 'slotScope', key: idbKey, value: lsVal });
        }
      }
      ops.push({ type: 'put', store: 'slotScope', key: SCOPE_OWNER_KEY, value: lsScopeRaw });
    } else {
      for (const k of collectLegacyKeys(ls)) {
        const m = SCOPE_STASH_RE.exec(k);
        if (!m) continue;
        const slotNum = Number(m[1]);
        if (!syncedSlots.has(slotNum) || slotNum === lsOwner) continue;
        const lsVal = safeGet(ls, k);
        const idbKey = `${slotNum}:${m[2]}`;
        if (lsVal !== null && idbScope[idbKey] !== lsVal) {
          ops.push({ type: 'put', store: 'slotScope', key: idbKey, value: lsVal });
        }
      }
    }
  }

  if (!ops.length) return 0;
  try { await backend.batch(ops); return syncedSlots.size || 1; } catch (e) { return 0; }
}

// One-time non-destructive migration from localStorage to the dedicated slot IndexedDB database.
// Legacy localStorage keys are NEVER deleted, so downgrading to a previous game version keeps working.
async function migrateLocalToIdb(ls, backend) {
  if (!backend) return { ok: false, migrated: false, verified: false, count: 0 };
  try {
    const already = await backend.get('slots', MIGRATED_KEY);
    if (already === true) {
      await syncNewerLegacyToIdb(ls, backend);
      if (ls && safeGet(ls, KEYS.saveIdbMigrated) !== '1') {
        try { ls.setItem(KEYS.saveIdbMigrated, '1'); } catch (e) { return { ok: true, migrated: false, verified: true, count: 0 }; }
      }
      return { ok: true, migrated: false, verified: true, count: 0 };
    }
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
  for (const k of keys) {
    const val = safeGet(ls, k);
    if (val === null) continue;
    const mapped = mapKeyToIdb(k);
    if (!mapped) continue;
    ops.push({ type: 'put', store: mapped.store, key: mapped.key, value: val });
  }
  ops.push({ type: 'put', store: 'slots', key: MIGRATED_KEY, value: true });

  // Step 1: Commit single atomic IndexedDB transaction across all stores
  try {
    await backend.batch(ops);
  } catch (e) {
    return { ok: false, migrated: false, verified: false, count: 0 };
  }

  // Step 2: Verify read-back of every written record before setting migration marker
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

  // Step 3: Verification passed — mark migrated in localStorage, keeping all legacy keys intact
  try { ls.setItem(KEYS.saveIdbMigrated, '1'); } catch (e) { return { ok: true, migrated: true, verified: true, count: ops.length - 1 }; }
  return { ok: true, migrated: true, verified: true, count: ops.length - 1 };
}

// --- beforeunload / pagehide synchronous safety buffer ----------------------------------------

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
  try { s.removeItem(KEYS.saveUnloadBuffer); } catch (e) { return; }
}

async function replayUnloadBuffer(ls, backend) {
  const s = ls || defaultLocalStorage();
  if (!s || !backend) return { replayed: false };
  const raw = safeGet(s, KEYS.saveUnloadBuffer);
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

// --- Unavailable-DB guard adapter -------------------------------------------------------------

function makeUnavailableError() {
  const e = new Error('opslagdatabase tijdelijk niet beschikbaar');
  e.name = 'SlotUnavailableError';
  e.unavailable = true;
  return e;
}

function createUnavailableStorageAdapter() {
  return {
    _isUnavailable: true,
    getItem() { return null; },
    setItem() { throw makeUnavailableError(); },
    removeItem() { throw makeUnavailableError(); },
    key() { return null; },
    get length() { return 0; },
    flush() { return Promise.reject(makeUnavailableError()); },
    lastWritePromise() { return Promise.reject(makeUnavailableError()); },
  };
}

// --- In-memory write-through storage adapter backed by IndexedDB ------------------------------

let globalWriteErrorHandler = null;
export function setSlotWriteErrorHandler(fn) {
  globalWriteErrorHandler = typeof fn === 'function' ? fn : null;
}

function createIdbStorageAdapter(snap, backend, { mirrorLs = null, onWriteError = null, channelName = KEYS.slotStore } = {}) {
  const cache = new Map();
  const knownRemote = new Map(); // `${store}:${key}` -> last confirmed string in backend, or null
  const gen = new Map(); // logicalKey -> monotonic write generation

  const remoteId = (store, key) => `${store}:${String(key)}`;

  const hydrateFromSnap = (s, { skipDirty = false } = {}) => {
    if (!s || typeof s !== 'object') return;
    const seenLogical = new Set();
    for (const [storeName, entries] of Object.entries(s)) {
      if (!entries || typeof entries !== 'object') continue;
      for (const [key, val] of Object.entries(entries)) {
        const logical = mapIdbToKey(storeName, key);
        if (!logical || typeof val !== 'string') continue;
        seenLogical.add(logical);
        if (skipDirty && pendingKeys.has(logical)) continue;
        cache.set(logical, val);
        knownRemote.set(remoteId(storeName, key), val);
      }
    }
    if (skipDirty) {
      for (const logical of [...cache.keys()]) {
        if (!seenLogical.has(logical) && !pendingKeys.has(logical)) {
          cache.delete(logical);
          const mapped = mapKeyToIdb(logical);
          if (mapped) knownRemote.set(remoteId(mapped.store, mapped.key), null);
        }
      }
    }
  };

  const pendingKeys = new Set();
  hydrateFromSnap(snap, { skipDirty: false });

  let writeQueue = Promise.resolve();
  let lastWriteP = Promise.resolve(true);
  let lastWriteError = null;
  let activeTracker = null;

  const notifyError = (err, info) => {
    lastWriteError = err;
    try { if (onWriteError) onWriteError(err, info); } catch (e) { console.warn('slot-opslag foutmelder mislukt', e); }
    try { if (globalWriteErrorHandler) globalWriteErrorHandler(err, info); } catch (e) { console.warn('slot-opslag foutmelder mislukt', e); }
  };

  // Optional cross-tab BroadcastChannel so open windows refresh their cache on remote writes
  const tabId = Math.random().toString(36).slice(2);
  let bc = null;
  try {
    if (typeof BroadcastChannel !== 'undefined' && channelName) {
      bc = new BroadcastChannel(channelName);
      bc.onmessage = (ev) => {
        if (!ev || !ev.data || ev.data.tabId === tabId) return;
        adapter.refresh().catch(() => {});
      };
    }
  } catch (e) { bc = null; }

  const broadcastChange = (logicalKey) => {
    if (!bc) return;
    try { bc.postMessage({ tabId, key: logicalKey }); } catch (e) { bc = null; }
  };

  const enqueue = (fn) => {
    const p = writeQueue.then(fn, fn);
    lastWriteP = p;
    if (activeTracker) activeTracker.push(p);
    writeQueue = p.catch(() => {});
    return p;
  };

  const adapter = {
    _isIdbAdapter: true,
    _backend: backend,
    getItem(k) {
      const key = String(k);
      if (cache.has(key)) return cache.get(key);
      if (!mapKeyToIdb(key) && mirrorLs) {
        try { return mirrorLs.getItem(key); } catch (e) { return null; }
      }
      return null;
    },
    setItem(k, v, { force = false } = {}) {
      const key = String(k);
      const val = String(v);
      const mapped = mapKeyToIdb(key);
      if (!mapped) {
        if (mirrorLs) mirrorLs.setItem(key, val);
        return;
      }
      const rk = remoteId(mapped.store, mapped.key);
      const prevVal = cache.has(key) ? cache.get(key) : undefined;
      const myGen = (gen.get(key) || 0) + 1;
      gen.set(key, myGen);
      cache.set(key, val);
      pendingKeys.add(key);

      // Keep KEYS.saveScope mirrored in localStorage so any reader sees the active owner
      if (key === KEYS.saveScope && mirrorLs) {
        try { mirrorLs.setItem(key, val); } catch (e) { void e; }
      }

      const isSlotRecord = mapped.store === 'slots' && NUMERIC_KEY_RE.test(mapped.key);
      enqueue(async () => {
        try {
          if (isSlotRecord && !force && typeof backend.putIfMatch === 'function') {
            const expectedPrev = knownRemote.has(rk) ? knownRemote.get(rk) : null;
            await backend.putIfMatch(mapped.store, mapped.key, val, expectedPrev);
          } else {
            await backend.put(mapped.store, mapped.key, val);
          }
          knownRemote.set(rk, val);
          if (isSlotRecord) clearUnloadBuffer(mirrorLs);
          broadcastChange(key);
          return true;
        } catch (err) {
          // Roll back in-memory cache if no newer write has superseded this key
          if (gen.get(key) === myGen) {
            if (err && err.conflict) {
              if (typeof err.current === 'string') {
                cache.set(key, err.current);
                knownRemote.set(rk, err.current);
              } else {
                cache.delete(key);
                knownRemote.set(rk, null);
              }
            } else if (prevVal === undefined) {
              cache.delete(key);
            } else {
              cache.set(key, prevVal);
            }
          }
          notifyError(err, { store: mapped.store, key: mapped.key, logicalKey: key });
          throw err;
        } finally {
          if (gen.get(key) === myGen) pendingKeys.delete(key);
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
      const rk = remoteId(mapped.store, mapped.key);
      const prevVal = cache.has(key) ? cache.get(key) : undefined;
      const myGen = (gen.get(key) || 0) + 1;
      gen.set(key, myGen);
      cache.delete(key);
      pendingKeys.add(key);

      if (key === KEYS.saveScope && mirrorLs) {
        try { mirrorLs.removeItem(key); } catch (e) { void e; }
      }
      enqueue(async () => {
        try {
          await backend.del(mapped.store, mapped.key);
          knownRemote.set(rk, null);
          broadcastChange(key);
          return true;
        } catch (err) {
          if (gen.get(key) === myGen && prevVal !== undefined) cache.set(key, prevVal);
          notifyError(err, { store: mapped.store, key: mapped.key, logicalKey: key });
          throw err;
        } finally {
          if (gen.get(key) === myGen) pendingKeys.delete(key);
        }
      });
    },
    // Atomic multi-window slot allocation directly against the live backend
    allocateSlot(opts = {}) {
      if (typeof backend.allocateSlot !== 'function') return Promise.resolve({ n: 0, indexJson: null });
      return enqueue(async () => {
        try {
          const res = await backend.allocateSlot(opts);
          if (res && res.n > 0 && typeof res.indexJson === 'string') {
            cache.set(KEYS.saveSlots, res.indexJson);
            knownRemote.set(remoteId('slots', INDEX_KEY), res.indexJson);
            // Newly allocated slot is known to be absent in backend until first write
            knownRemote.set(remoteId('slots', String(res.n)), null);
            broadcastChange(KEYS.saveSlots);
          }
          return res;
        } catch (err) {
          notifyError(err, { store: 'slots', key: INDEX_KEY, logicalKey: KEYS.saveSlots });
          throw err;
        }
      });
    },
    async refresh() {
      const fresh = await backend.loadAll();
      hydrateFromSnap(fresh, { skipDirty: true });
      return true;
    },
    key(i) {
      const keys = [...cache.keys()];
      return i >= 0 && i < keys.length ? keys[i] : null;
    },
    get length() {
      return cache.size;
    },
    lastWritePromise() {
      return lastWriteP;
    },
    track(fn) {
      const ops = [];
      const prev = activeTracker;
      activeTracker = ops;
      let ret;
      try { ret = fn(); } finally { activeTracker = prev; }
      const promise = ops.length ? Promise.all(ops).then(() => true) : Promise.resolve(true);
      return { ret, promise };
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
    close() {
      try { if (bc) bc.close(); } catch (e) { bc = null; }
      bc = null;
    },
  };
  return adapter;
}

// --- Singleton runtime state for the browser window ------------------------------------------

let storeMode = 'localStorage'; // 'idb' | 'localStorage' | 'unavailable'
let activeAdapter = null;
let fallbackLs = null;
let initPromise = null;
let fallbackNotice = '';
let unavailableNotice = '';

export const getSlotStorageMode = () => storeMode;
export const isIdbSlotMode = () => storeMode === 'idb' && !!activeAdapter;
export const isSlotStoreUnavailable = () => storeMode === 'unavailable';
export const getFallbackStatusText = () => (storeMode === 'localStorage' ? fallbackNotice : '');
export const getUnavailableStatusText = () => (storeMode === 'unavailable' ? unavailableNotice : '');

// Returns the active storage for default (null) callers in saveslots.js:
// IndexedDB adapter in 'idb' mode, guard adapter in 'unavailable' mode, otherwise localStorage.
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

// Returns the promise of the most recently enqueued IndexedDB slot write.
export function getLastSlotWritePromise() {
  if (activeAdapter && typeof activeAdapter.lastWritePromise === 'function') {
    return activeAdapter.lastWritePromise();
  }
  return Promise.resolve(true);
}

// Tracks all IndexedDB writes enqueued synchronously during fn() and returns { ret, promise }
// where promise resolves true ONLY when every enqueued write in that batch commits to disk.
export function trackSlotWrites(fn) {
  if (activeAdapter && typeof activeAdapter.track === 'function') {
    return activeAdapter.track(fn);
  }
  return { ret: fn(), promise: Promise.resolve(true) };
}

// Initializes IndexedDB slot storage, runs non-destructive one-time migration & unload buffer
// replay, and hydrates the in-memory mirror. Safe to call multiple times (returns the same promise).
export function initSlotStore({ ls = defaultLocalStorage(), backend = undefined, force = false } = {}) {
  if (initPromise && !force) return initPromise;
  if (activeAdapter && typeof activeAdapter.close === 'function') activeAdapter.close();
  fallbackLs = ls || null;
  initPromise = (async () => {
    const hadIdb = safeGet(ls, KEYS.saveIdbMigrated) === '1';
    const failInit = () => {
      if (hadIdb) {
        storeMode = 'unavailable';
        activeAdapter = createUnavailableStorageAdapter();
        fallbackNotice = '';
        unavailableNotice = UNAVAILABLE_STATUS_TEKST;
        return { mode: 'unavailable', migrated: false, replayed: false, fallback: false, unavailable: true };
      }
      storeMode = 'localStorage';
      activeAdapter = null;
      fallbackNotice = FALLBACK_STATUS_TEKST;
      unavailableNotice = '';
      return { mode: 'localStorage', migrated: false, replayed: false, fallback: true, unavailable: false };
    };

    const idb = backend !== undefined ? backend : getSlotIdbBackend();
    if (!idb) return failInit();
    try {
      const mig = await migrateLocalToIdb(ls, idb);
      if (!mig.ok) return failInit();
      const rep = await replayUnloadBuffer(ls, idb);
      const snap = await idb.loadAll();
      activeAdapter = createIdbStorageAdapter(snap, idb, { mirrorLs: ls });
      storeMode = 'idb';
      fallbackNotice = '';
      unavailableNotice = '';
      return { mode: 'idb', migrated: mig.migrated, replayed: !!rep.replayed, fallback: false, unavailable: false };
    } catch (e) {
      return failInit();
    }
  })();
  return initPromise;
}

// For pure unit tests only: resets singleton state between isolated test cases.
function resetSlotStoreForTest() {
  if (activeAdapter && typeof activeAdapter.close === 'function') activeAdapter.close();
  storeMode = 'localStorage';
  activeAdapter = null;
  fallbackLs = null;
  initPromise = null;
  fallbackNotice = '';
  unavailableNotice = '';
  globalWriteErrorHandler = null;
}

initSlotStore._test = {
  FALLBACK_STATUS_TEKST,
  migrateLocalToIdb,
  replayUnloadBuffer,
  createIdbStorageAdapter,
  resetSlotStoreForTest,
};
