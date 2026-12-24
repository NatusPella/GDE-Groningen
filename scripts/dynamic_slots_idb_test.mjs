// Dynamic IndexedDB save slots, boot migration, unload buffer, inline delete & fallback tests.
// Never touches real localStorage: runs on in-memory storage and memorySlotBackend().
//   node scripts/dynamic_slots_idb_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { KEYS, slotKey, slotRecoveryKey, slotThumbKey } from '../game/js/storagekeys.js';
import { SAVE_VERSION } from '../game/js/savemigrate.js';
import { ARC_ID } from '../game/js/storyarc.js';
import { memorySlotBackend, SLOT_STORES, DB_VERSIE } from '../game/js/savestoreidb.js';
import { initSlotStore, migrateLocalToIdb, writeUnloadBuffer, clearUnloadBuffer, replayUnloadBuffer, getActiveSlotStorage, getSlotStorageMode, isIdbSlotMode, getFallbackStatusText, FALLBACK_STATUS_TEKST, resetSlotStoreForTest, flushSlotWrites } from '../game/js/slotstore.js';
import * as S from '../game/js/saveslots.js';
import * as SC from '../game/js/savescope.js';
import * as ST from '../game/js/savestore.js';
import * as B from '../game/js/savebewaard.js';
import { saveDiagLines } from '../game/js/savediag.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

class Mem {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
  key(i) { return [...this.m.keys()][i] ?? null; }
  get length() { return this.m.size; }
}

let n = 0, fails = 0;
const ok = (c, msg, info = '') => { n++; if (!c) { fails++; console.log('FAIL', msg, info); } };

const save = (money, extra = {}) => ({
  v: SAVE_VERSION,
  arc: ARC_ID,
  savedAt: Date.UTC(2026, 6, 10, 12, 0, money % 60),
  money,
  speeltijd: money * 60,
  missions: { completed: [] },
  character: 'tammo',
  ...extra,
});
const jpg = 'data:image/jpeg;base64,' + 'A'.repeat(200);

// 1. DB schema version and store names
ok(DB_VERSIE >= 2, 'IndexedDB upgraded to version >= 2');
ok(SLOT_STORES.includes('slots') && SLOT_STORES.includes('slotRecovery') && SLOT_STORES.includes('slotThumbs') && SLOT_STORES.includes('slotScope'), 'all 4 slot object stores defined');

// 2. One-time boot migration of 8 existing localStorage slots + recovery + thumbs + scoped progress
{
  resetSlotStoreForTest();
  const ls = new Mem();
  const backend = memorySlotBackend();
  for (let i = 1; i <= 8; i++) {
    S.createSlot(ls, `Spel ${i}`, i);
    S.writeSlot(ls, i, save(i * 100, { savedAt: 1000 + i * 10 }));
    S.writeSlot(ls, i, save(i * 100 + 50, { savedAt: 2000 + i * 10 })); // creates recovery copy too
    S.writeThumb(ls, i, jpg);
    ls.setItem(SC.stashKey(i, KEYS.achievements), JSON.stringify({ slot: i }));
  }
  S.writeBackupOnce(ls, JSON.stringify(save(777)), 8, 500);
  ls.setItem(KEYS.saveScope, '8');

  const res = await initSlotStore({ backend, ls });
  ok(res.mode === 'idb' && res.migrated && isIdbSlotMode(), 'boot migration switches to IndexedDB mode');
  ok(getFallbackStatusText() === '', 'no fallback warning in IndexedDB mode');

  const list = await S.listSlotsAsync(null);
  ok(list.length === 8, 'all 8 migrated slots listed from IndexedDB', list.length);
  ok(list.every((s, idx) => s.n === idx + 1 && s.name === `Spel ${idx + 1}` && s.summary && s.summary.money === (idx + 1) * 100 + 50), 'all 8 slot names and saves intact');
  ok(S.readThumb(null, 4) === jpg, 'thumbnails migrated intact');
  ok(S.readBackup(null) !== null && JSON.parse(S.readBackup(null).raw).money === 777, 'pre-migration backup migrated intact');
  ok((await backend.get('slotScope', `3:${KEYS.achievements}`)) === JSON.stringify({ slot: 3 }), 'scoped progress migrated into slotScope store');
  ok((await backend.get('slotRecovery', '2')) !== null, 'recovery copies migrated into slotRecovery store');

  // Legacy localStorage keys removed ONLY after verified commit
  ok(ls.getItem(KEYS.saveIdbMigrated) === '1', 'migration flag persisted in localStorage');
  ok(ls.getItem(slotKey(1)) === null && ls.getItem(slotKey(8)) === null, 'legacy slot keys cleaned from localStorage after verified migration');
  ok(ls.getItem(slotRecoveryKey(1)) === null && ls.getItem(slotThumbKey(1)) === null, 'legacy recovery and thumb keys cleaned');
  ok(ls.getItem(SC.stashKey(3, KEYS.achievements)) === null, 'legacy scoped stash keys cleaned');
  ok(ls.getItem(KEYS.saveScope) === '8', 'active localStorage scope owner preserved');

  // Re-booting reads directly from IndexedDB without re-migrating
  resetSlotStoreForTest();
  const res2 = await initSlotStore({ backend, ls });
  ok(res2.mode === 'idb' && !res2.migrated && S.listSlots(null).length === 8, 'second boot loads 8 slots directly from IndexedDB');
}

// 3. Guardrail: failed migration / read-back mismatch MUST NOT delete legacy localStorage keys
{
  resetSlotStoreForTest();
  const ls = new Mem();
  S.writeSlot(ls, 1, save(500));
  S.writeSlot(ls, 2, save(600));
  const brokenBackend = {
    async loadAll() { return { slots: {}, slotRecovery: {}, slotThumbs: {}, slotScope: {} }; },
    async get() { return undefined; }, // causes read-back verification mismatch!
    async put() {},
    async del() {},
    async batch() {},
  };
  const mig = await migrateLocalToIdb(ls, brokenBackend);
  ok(!mig.ok && mig.why === 'verify', 'read-back mismatch fails migration cleanly');
  ok(ls.getItem(slotKey(1)) !== null && ls.getItem(slotKey(2)) !== null, 'legacy localStorage keys preserved when read-back verification fails');
  ok(ls.getItem(KEYS.saveIdbMigrated) === null, 'migration flag not set on failed migration');

  const initRes = await initSlotStore({ backend: brokenBackend, ls });
  ok(initRes.mode === 'localStorage' && !isIdbSlotMode(), 'failed migration falls back cleanly to localStorage');
  ok(getFallbackStatusText() === FALLBACK_STATUS_TEKST, 'clear Dutch fallback status message shown');
  ok(S.readSlot(null, 1).data.money === 500, 'active save readable in fallback mode');
}

// 4. Creating 9th, 10th, and 11th dynamic slots + import & backup restore when 8+ slots exist
{
  resetSlotStoreForTest();
  const ls = new Mem();
  const backend = memorySlotBackend();
  await initSlotStore({ backend, ls });

  for (let i = 1; i <= 8; i++) {
    const id = await S.createSlotAsync(null, `Oud ${i}`);
    await S.writeSlotAsync(null, id, save(i * 10, { spelId: ST.nieuwSpelId() }));
  }
  ok(S.listSlots(null).length === 8, '8 slots present in IndexedDB');

  // 9th New Game
  const n9 = await S.createSlotAsync(null, 'Negende spel', 0, true);
  ok(n9 === 9 && S.isFresh(null) && S.activeSlot(null) === 9, '9th dynamic slot created as fresh game');
  await S.writeSlotAsync(null, n9, save(90, { spelId: ST.nieuwSpelId() }));
  ok(S.listSlots(null).length === 9, '9 slots exist without overwriting 1..8');

  // 10th via Import
  const ex = S.exportSlot(null, 1);
  const im = await S.importAsNewSlotAsync(null, ex.text);
  ok(im.ok && im.n === 10 && S.listSlots(null).length === 10, 'import succeeds into slot 10 when 9 slots exist');

  // 11th via Backup Restore
  S.writeBackupOnce(null, JSON.stringify(save(444)), 8, 1000);
  const b = S.readBackup(null);
  const res = await S.importAsNewSlotAsync(null, b.raw);
  ok(res.ok && res.n === 11 && S.listSlots(null).length === 11, 'backup restore succeeds into slot 11 when 10 slots exist');

  // Verify persistence in IndexedDB backend after flush
  await flushSlotWrites();
  ok((await backend.get('slots', '9')) !== undefined, 'slot 9 persisted in IndexedDB');
  ok((await backend.get('slots', '11')) !== undefined, 'slot 11 persisted in IndexedDB');

  const diag = saveDiagLines(getActiveSlotStorage(), S.readSlot);
  ok(diag[0].startsWith('Opslag (IndexedDB): 11 plekken bezet'), 'diagnostics report IndexedDB mode and 11 slots', diag[0]);
}

// 5. Inline delete of corrupted and healthy slots removes slot, recovery, thumb, scoped progress, and linked savestore saves
{
  resetSlotStoreForTest();
  const ls = new Mem();
  const backend = memorySlotBackend();
  const saveStore = ST.makeSaveStore(ST.memoryBackend());
  await initSlotStore({ backend, ls });

  const sid = ST.nieuwSpelId();
  const id1 = await S.createSlotAsync(null, 'Gezond');
  await S.writeSlotAsync(null, id1, save(100, { spelId: sid }));
  await S.writeSlotAsync(null, id1, save(200, { spelId: sid }));
  await S.writeThumbAsync(null, id1, jpg);
  await SC.activateScopeAsync(ls, id1);
  ls.setItem(KEYS.achievements, '{"v":1,"slot":1}');
  await saveStore.eigenOpslaan({ spelId: sid, spelNaam: 'Gezond', naam: 'Mijn stand', text: JSON.stringify(save(200, { spelId: sid })), speeltijd: 120, summary: {}, at: 5000, run: 'r1' });

  // Corrupted slot 2
  const id2 = await S.createSlotAsync(null, 'Kapot spel');
  getActiveSlotStorage().setItem(slotKey(id2), '{corrupted-json');
  getActiveSlotStorage().setItem(slotRecoveryKey(id2), '{also-corrupted');
  await S.writeThumbAsync(null, id2, jpg);
  await SC.activateScopeAsync(ls, id2);
  await flushSlotWrites();

  ok(S.readSlot(null, id2).state === 'kapot', 'slot 2 is detected as corrupted');
  const del2 = await S.deleteSlotAsync(null, id2);
  ok(del2 && (await backend.get('slots', String(id2))) == null, 'corrupted slot record removed from IndexedDB');
  ok((await backend.get('slotRecovery', String(id2))) == null, 'corrupted recovery copy removed');
  ok((await backend.get('slotThumbs', String(id2))) == null, 'corrupted thumbnail removed');
  ok(S.listSlots(null).length === 1 && S.listSlots(null)[0].n === id1, 'only healthy slot 1 remains');

  // Delete healthy slot 1 + linked savestore saves
  const linkedSid = B.spelIdVanSlot(null, id1);
  ok(linkedSid === sid, 'linked spelId found before deletion');
  const del1 = await S.deleteSlotAsync(null, id1);
  const removedSaves = await B.verwijderSpelSaves(saveStore, linkedSid);
  ok(del1 && removedSaves === 1 && (await saveStore.lijst(sid)).eigen.length === 0, 'deleting healthy slot removes linked per-game saves');
  ok((await backend.get('slotScope', `${id1}:${KEYS.achievements}`)) == null, 'scoped progress removed from slotScope');
}

// 6. Unload buffer safety: beforeunload writes sync localStorage buffer, next boot replays into IndexedDB
{
  resetSlotStoreForTest();
  const ls = new Mem();
  const backend = memorySlotBackend();
  await initSlotStore({ backend, ls });

  const id = await S.createSlotAsync(null, 'Laatste rit');
  await S.writeSlotAsync(null, id, save(100, { savedAt: 10_000 }));
  await flushSlotWrites();

  // Simulate tab close where sync unload buffer succeeds with newer progress, while IDB did not finish
  const newerText = JSON.stringify(save(999, { savedAt: 20_000 }));
  ok(writeUnloadBuffer(ls, id, newerText, 20_000), 'sync unload buffer written');

  // Reboot: initSlotStore replays unload buffer into IndexedDB and clears buffer
  resetSlotStoreForTest();
  await initSlotStore({ backend, ls });
  ok(S.readSlot(null, id).data.money === 999, 'newer unload buffer replayed into IndexedDB on next boot');
  ok(ls.getItem(KEYS.saveUnloadBuffer) === null, 'unload buffer cleared after replay');

  // Stale unload buffer (older savedAt than IDB) must NOT overwrite newer IDB save
  const staleText = JSON.stringify(save(50, { savedAt: 5_000 }));
  writeUnloadBuffer(ls, id, staleText, 5_000);
  const replayed = await replayUnloadBuffer(ls, backend);
  ok(!replayed.replayed && S.readSlot(null, id).data.money === 999, 'stale unload buffer ignored in favor of newer IndexedDB save');
  ok(ls.getItem(KEYS.saveUnloadBuffer) === null, 'stale unload buffer cleared');
  clearUnloadBuffer(ls);
}

// 7. Graceful fallback when IndexedDB is unavailable
{
  resetSlotStoreForTest();
  const ls = new Mem();
  S.writeSlot(ls, 1, save(321));
  const res = await initSlotStore({ backend: null, ls });
  ok(res.mode === 'localStorage' && getSlotStorageMode() === 'localStorage' && !isIdbSlotMode(), 'falls back to localStorage when IndexedDB is unavailable');
  ok(getFallbackStatusText() === FALLBACK_STATUS_TEKST, 'fallback status message is set');
  ok(S.readSlot(null, 1).data.money === 321, 'active save remains readable in localStorage fallback');
  const diag = saveDiagLines(getActiveSlotStorage(), S.readSlot);
  ok(diag[0].startsWith('Opslag (browseropslag): 1 plek bezet'), 'diagnostics report browseropslag fallback mode', diag[0]);
}

// 8. UI wiring checks (inline delete, total count header, no disabled import/restore)
{
  const ui = fs.readFileSync(path.join(ROOT, 'game/js/saveslotsui.js'), 'utf8');
  ok(!ui.includes('MAX_SLOTS'), 'saveslotsui.js no longer imports or uses MAX_SLOTS');
  ok(ui.includes('ssl-del-inline'), 'saveslotsui.js renders direct inline delete button on corrupted cards');
  ok(ui.includes('ssl-fallback'), 'saveslotsui.js renders fallback status notice');
  ok(ui.includes("slots.length === 1 ? 'spel' : 'spellen'"), 'header counter shows total saved games');
  ok(!ui.includes('Alle plekken zijn in gebruik'), 'no disabled full-slot import/restore tooltips in saveslotsui.js');
  const pm = fs.readFileSync(path.join(ROOT, 'game/js/pausemenu.js'), 'utf8');
  ok(!pm.includes('Alle plekken zijn in gebruik'), 'pausemenu.js no longer dead-ends New Game on 8 slots');
}

resetSlotStoreForTest();
console.log(fails ? `dynamic_slots_idb_test: ${fails}/${n} FAIL` : `dynamic_slots_idb_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
