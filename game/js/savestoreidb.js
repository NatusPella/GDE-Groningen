// De opslag van savestore.js in IndexedDB (database KEYS.saveStore): twee tabellen, 'meta' (de lijst: naam, tijd, plaatje) en 'tekst'
// (de save zelf), en een eigen save is één transactie over beide, dus nooit een half geschreven save. De webversie en Electron gebruiken
// dezelfde weg (Electron bewaart IndexedDB als bestanden in het profiel); de grens is een deel van de vrije schijf, niet de paar MB van
// localStorage. Is IndexedDB er niet (een test in Node, een privévenster dat het weigert), dan is er geen store: de lopende save werkt
// gewoon en de schermen zeggen dat bewaarde saves hier niet kunnen.
import { makeSaveStore } from './savestore.js';
import { KEYS } from './storagekeys.js';

export const DB_NAAM = KEYS.saveStore;
const DB_VERSIE = 1;

export function idbBackend(idb = (typeof indexedDB !== 'undefined' ? indexedDB : null)) {
  if (!idb) return null;
  let dbp = null;
  const open = () => {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      let r;
      try { r = idb.open(DB_NAAM, DB_VERSIE); } catch (e) { rej(e); return; }
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('tekst')) db.createObjectStore('tekst');
      };
      r.onsuccess = () => {
        const db = r.result;
        db.onversionchange = () => { try { db.close(); } catch (e) { /* al dicht */ } dbp = null; };
        res(db);
      };
      r.onerror = () => rej(r.error || new Error('indexeddb'));
      r.onblocked = () => rej(new Error('indexeddb geblokkeerd'));
    });
    dbp.catch(() => { dbp = null; }); // de volgende poging opent opnieuw
    return dbp;
  };
  // fn(t, uit) vult uit.v; de belofte wacht op het einde van de transactie, zodat een geslaagde put echt op schijf staat
  const tx = (stores, mode, fn) => open().then((db) => new Promise((res, rej) => {
    const uit = { v: undefined };
    let t;
    try { t = db.transaction(stores, mode); } catch (e) { rej(e); return; }
    t.oncomplete = () => res(uit.v);
    t.onerror = () => rej(t.error || new Error('indexeddb'));
    t.onabort = () => rej(t.error || new Error('afgebroken'));
    try { fn(t, uit); } catch (e) { try { t.abort(); } catch (e2) { /* al klaar */ } rej(e); }
  }));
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

let store;
// De ene store van dit venster (of null zonder IndexedDB).
export function getSaveStore() {
  if (store === undefined) {
    let b = null;
    try { b = idbBackend(); } catch (e) { b = null; }
    store = b ? makeSaveStore(b) : null;
  }
  return store;
}

// Vraagt de browser één keer de saves niet op te ruimen bij weinig schijfruimte (zonder vraag aan de speler in Chromium en Electron).
let persistGevraagd = false;
export function vraagBlijvendeOpslag() {
  if (persistGevraagd) return;
  persistGevraagd = true;
  try { if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* niet ondersteund */ }
}
