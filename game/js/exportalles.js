// Alles exporteren: één JSON-bestand met alles wat het spel op dit apparaat bewaart, zodat bij een overstap niets verloren gaat.
//
// - slots: elke savegame-plek met naam, de save als letterlijke tekst, de herstelkopie, het plaatje en de voortgang per save (scope).
// - localStorage: elke gde-*- en gte-*-sleutel letterlijk (instellingen en apparaatgegevens horen erbij).
// - indexedDB: beide databases van het spel letterlijk (de plekken en de bewaarde saves per spel).
// - overgeslagen: wat er bewust niet in zit (sessiecodes en sleutels met een IP-adres erin), met de reden.
// Lokaal: een bestand, geen netwerk. Puur (opslag wordt meegegeven), scripts/exportalles_test.mjs.
import { KEYS, slotKey, slotRecoveryKey, slotThumbKey } from './storagekeys.js';
import { listSlotIds, readIndex, readSlot, defaultName } from './saveslots.js';
import { readScope } from './savescope.js';
import { getActiveSlotStorage, isIdbSlotMode, isSlotStoreUnavailable } from './slotstore.js';
import { getSlotIdbBackend, getSaveIdbBackend } from './savestoreidb.js';
import { VERSION } from './version.js';

const ALL_KIND = 'GDE-alles';
const ALL_VERSION = 1;
// desktop/main.js hanteert dezelfde grens bij het schrijven van een .json-bestand
const MAX_ALL_CHARS = 128_000_000;

const OWN_KEY = /^(?:gde|gte)-/;
const PREFIXES = /^(?:(?:gde|gte)-dev:|gde-scope-\d+:)+/;
// een save, de lijst met plekken en de instellingen gaan altijd mee, wat er ook in staat
const ALWAYS_KEPT = /^(?:gde-save|gte-save|gde-settings|gte-settings)/;
const DIRECT_CODE = /GDE2-[0-9.:A-Z-]{10,}/;
const IPV4 = /(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.])/g;
const IPV6 = /\b(?:[23][0-9a-f]{3}|fe80|f[cd][0-9a-f]{2}):[0-9a-f:]{2,}:[0-9a-f]{1,4}\b/i;

// 127.x, 0.0.0.0 en versienummers als 140.0.0.0 zijn geen adres van iemand
const hasIp = (text) =>
  (text.match(IPV4) || []).some((a) => !a.startsWith('127.') && !a.endsWith('.0.0.0') && a !== '0.0.0.0') ||
  IPV6.test(text);

function skipReason(key, value) {
  const base = key.replace(PREFIXES, '');
  if (base === KEYS.coopSession) return 'sessiecode van Samen spelen';
  if (ALWAYS_KEPT.test(base)) return '';
  if (DIRECT_CODE.test(value) || hasIp(value)) return 'bevat een IP-adres';
  return '';
}

const allFileName = (now = new Date()) => `gde-alles-${now.toISOString().slice(0, 10)}.json`;

function dumpKeys(ls, skipped) {
  const names = [];
  for (let i = 0; i < ls.length; i++) {
    const k = ls.key(i);
    if (k && OWN_KEY.test(k)) names.push(k);
  }
  const out = {};
  for (const k of names.sort()) {
    const v = ls.getItem(k);
    if (v == null) continue;
    const why = skipReason(k, v);
    if (why) skipped.push({ key: k, reden: why });
    else out[k] = v;
  }
  return out;
}

function dumpSlots(ls, stash) {
  const idx = readIndex(stash);
  const out = [];
  for (const n of listSlotIds(stash, idx)) {
    const save = stash.getItem(slotKey(n));
    const recovery = stash.getItem(slotRecoveryKey(n));
    if (save == null && recovery == null) continue;
    out.push({
      n,
      name: idx.names[n] || defaultName(n),
      active: idx.active === n,
      state: readSlot(stash, n).state,
      save,
      recovery,
      thumb: stash.getItem(slotThumbKey(n)),
      scope: readScope(ls, n, stash),
    });
  }
  return out;
}

async function dumpSaveStore(backend) {
  const meta = await backend.all();
  const tekst = {};
  for (const m of meta) {
    const t = await backend.getText(m.id);
    if (t != null) tekst[m.id] = t;
  }
  return { meta, tekst };
}

// { ok, filename, text, slots, bewaard, skipped, missing } of { ok: false, why: 'niet-beschikbaar' | 'lezen' | 'groot' }.
// missing: opslag die niet gelezen kon worden terwijl de rest wel in het bestand staat.
export async function exportAll({
  ls = localStorage,
  slotStorage = getActiveSlotStorage(),
  slotBackend = isIdbSlotMode() ? getSlotIdbBackend() : null,
  saveBackend = getSaveIdbBackend(),
  unavailable = isSlotStoreUnavailable(),
  now = new Date(),
} = {}) {
  if (unavailable) return { ok: false, why: 'niet-beschikbaar' };
  if (slotStorage && typeof slotStorage.flush === 'function') {
    try {
      await slotStorage.flush();
    } catch (e) {
      /* een geweigerde schrijfactie staat niet op schijf; wat er wel staat gaat mee */
    }
  }
  const skipped = [],
    missing = [],
    indexedDB = {};
  let keys, slots;
  try {
    keys = dumpKeys(ls, skipped);
    slots = dumpSlots(ls, slotStorage || ls);
    if (slotBackend) indexedDB[KEYS.slotStore] = await slotBackend.loadAll();
  } catch (e) {
    return { ok: false, why: 'lezen' };
  }
  if (saveBackend) {
    try {
      indexedDB[KEYS.saveStore] = await dumpSaveStore(saveBackend);
    } catch (e) {
      missing.push(KEYS.saveStore);
    }
  }
  const text = JSON.stringify({
    kind: ALL_KIND,
    v: ALL_VERSION,
    game: VERSION,
    exportedAt: now.toISOString(),
    slots,
    localStorage: keys,
    indexedDB,
    overgeslagen: skipped,
    nietGelezen: missing,
  });
  if (text.length > MAX_ALL_CHARS) return { ok: false, why: 'groot' };
  const bewaard = indexedDB[KEYS.saveStore] ? indexedDB[KEYS.saveStore].meta.length : 0;
  return { ok: true, filename: allFileName(now), text, slots: slots.length, bewaard, skipped, missing };
}

export function exportAllMessage(r, filename) {
  const delen = [`Bestand gemaakt: ${filename}`];
  if (r.skipped.length) delen.push('De sessiecode van Samen spelen en gegevens met een IP-adres zitten er niet in');
  if (r.missing.length) delen.push('Let op: de extra savegames konden niet gelezen worden en zitten er niet in');
  return `${delen.join('. ')}.`;
}

export function exportAllErrorText(why) {
  switch (why) {
    case 'niet-beschikbaar':
      return 'De opslag is nu niet beschikbaar; er is niets geëxporteerd.';
    case 'groot':
      return 'Alles samen is te groot voor één bestand. Verwijder eerst een paar savegames.';
    default:
      return 'Exporteren mislukt: de opslag kon niet gelezen worden.';
  }
}
