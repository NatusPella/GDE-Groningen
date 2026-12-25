// Dynamic IndexedDB save slots, real boot sequence, non-destructive migration, downgrade safety,
// unavailable-DB guard, full-storage error reporting, and multi-window conflict protection tests.
// Never touches real localStorage: runs on in-memory storage and memorySlotBackend().
//   node scripts/dynamic_slots_idb_test.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadEsbuild } from './lib/esbuildstep.mjs';
import { bundleGame } from './lib/esbuildbundle.mjs';
import { reachableFromMain } from '../web/preload.mjs';
import { KEYS, slotKey, slotRecoveryKey, slotThumbKey } from '../game/js/storagekeys.js';
import { SAVE_VERSION } from '../game/js/savemigrate.js';
import { ARC_ID } from '../game/js/storyarc.js';
import { getSlotIdbBackend } from '../game/js/savestoreidb.js';
const { memorySlotBackend, SLOT_STORES, DB_NAAM, DB_VERSIE, SLOT_DB_NAAM, SLOT_DB_VERSIE } = getSlotIdbBackend._test;
import {
  initSlotStore, writeUnloadBuffer, clearUnloadBuffer,
  getActiveSlotStorage, getSlotStorageMode, isIdbSlotMode, isSlotStoreUnavailable,
  getFallbackStatusText, getUnavailableStatusText, UNAVAILABLE_STATUS_TEKST,
  setSlotWriteErrorHandler, flushSlotWrites, trackSlotWrites,
} from '../game/js/slotstore.js';
const {
  FALLBACK_STATUS_TEKST, migrateLocalToIdb, replayUnloadBuffer,
  createIdbStorageAdapter, resetSlotStoreForTest,
} = initSlotStore._test;
const stashKey = (n, k) => `gde-scope-${n}:${k}`;
import { activateBootScope, bootApp } from '../game/js/savescopeactivate.js';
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

// 1. Separate DB & untouched v1 on existing gde-saves database (#1829)
ok(DB_NAAM === KEYS.saveStore && DB_VERSIE === 1, 'existing gde-saves DB stays at version 1 for downgrade safety', `${DB_NAAM} v${DB_VERSIE}`);
ok(SLOT_DB_NAAM === KEYS.slotStore && SLOT_DB_NAAM !== DB_NAAM && SLOT_DB_VERSIE === 1, 'dynamic slots use a separate v1 IndexedDB database', `${SLOT_DB_NAAM} v${SLOT_DB_VERSIE}`);
ok(SLOT_STORES.includes('slots') && SLOT_STORES.includes('slotRecovery') && SLOT_STORES.includes('slotThumbs') && SLOT_STORES.includes('slotScope'), 'all 4 slot object stores defined');

// 2. Non-destructive one-time boot migration of 8 existing localStorage slots + downgrade compatibility (#1829)
{
  resetSlotStoreForTest();
  const ls = new Mem();
  const backend = memorySlotBackend();
  for (let i = 1; i <= 8; i++) {
    S.createSlot(ls, `Spel ${i}`, i);
    S.writeSlot(ls, i, save(i * 100, { savedAt: 1000 + i * 10 }));
    S.writeSlot(ls, i, save(i * 100 + 50, { savedAt: 2000 + i * 10 })); // creates recovery copy too
    S.writeThumb(ls, i, jpg);
    ls.setItem(stashKey(i, KEYS.achievements), JSON.stringify({ slot: i }));
  }
  S.writeBackupOnce(ls, JSON.stringify(save(777)), 8, 500);
  ls.setItem(KEYS.saveScope, JSON.stringify({ v: 1, owner: 8 }));

  const res = await initSlotStore({ backend, ls });
  ok(res.mode === 'idb' && res.migrated && isIdbSlotMode(), 'boot migration switches to IndexedDB mode');
  ok(getFallbackStatusText() === '' && getUnavailableStatusText() === '', 'no warning in healthy IndexedDB mode');

  const list = await S.listSlotsAsync(null);
  ok(list.length === 8, 'all 8 migrated slots listed from IndexedDB', list.length);
  ok(list.every((s, idx) => s.n === idx + 1 && s.name === `Spel ${idx + 1}` && s.summary && s.summary.money === (idx + 1) * 100 + 50), 'all 8 slot names and saves intact');
  ok(S.readThumb(null, 4) === jpg, 'thumbnails migrated intact');
  ok(S.readBackup(null) !== null && JSON.parse(S.readBackup(null).raw).money === 777, 'pre-migration backup migrated intact');
  ok((await backend.get('slotScope', `3:${KEYS.achievements}`)) === JSON.stringify({ slot: 3 }), 'scoped progress migrated into slotScope store');
  ok((await backend.get('slotRecovery', '2')) !== null, 'recovery copies migrated into slotRecovery store');

  // Legacy localStorage keys MUST stay intact so downgrading to a previous version keeps working
  ok(ls.getItem(KEYS.saveIdbMigrated) === '1', 'migration flag persisted in localStorage');
  ok(ls.getItem(slotKey(1)) !== null && ls.getItem(slotKey(8)) !== null, 'legacy slot keys preserved in localStorage for downgrade');
  ok(ls.getItem(slotRecoveryKey(1)) !== null && ls.getItem(slotThumbKey(1)) !== null, 'legacy recovery and thumb keys preserved');
  ok(ls.getItem(stashKey(3, KEYS.achievements)) !== null, 'legacy scoped stash keys preserved');

  // Simulate downgrade writing a newer save to legacy localStorage slot 2, then upgrading back
  ls.setItem(slotKey(2), JSON.stringify(save(9999, { savedAt: 99_999 })));
  resetSlotStoreForTest();
  const res2 = await initSlotStore({ backend, ls });
  ok(res2.mode === 'idb' && !res2.migrated && S.listSlots(null).length === 8, 'second boot loads 8 slots from IndexedDB without re-migrating');
  ok(S.readSlot(null, 2).data.money === 9999, 'newer save written during a downgrade is synced back into IndexedDB on re-upgrade');
}

// 3. Real startup order (#1820 review #1 & #1829): 2nd boot with slot 3 active & slot 1 stashed
{
  resetSlotStoreForTest();
  const ls = new Mem();
  const backend = memorySlotBackend();

  // Initial state before migration: slot 1 has stashed progress, slot 3 is the active latest game
  S.createSlot(ls, 'Eerste spel', 1);
  S.writeSlot(ls, 1, save(100, { savedAt: 10_000 }));
  S.createSlot(ls, 'Derde spel', 3);
  S.writeSlot(ls, 3, save(300, { savedAt: 30_000 }));
  ls.setItem(KEYS.saveScope, JSON.stringify({ v: 1, owner: 3 }));
  ls.setItem(KEYS.achievements, '{"v":1,"slot":3}');
  ls.setItem(stashKey(1, KEYS.achievements), '{"v":1,"slot":1,"precious":true}');

  // Boot 1: exact real boot order via activateBootScope()
  const b1 = await activateBootScope({ ls, backend, force: true });
  ok(b1.init.mode === 'idb' && b1.want === 3, 'boot 1 migrates and keeps slot 3 active', JSON.stringify(b1.init));
  ok(ls.getItem(KEYS.achievements) === '{"v":1,"slot":3}', 'boot 1 keeps slot 3 work keys');

  // Player progresses on slot 3 in IndexedDB (slot 3 is now newer in IDB than in legacy localStorage)
  await S.writeSlotAsync(null, 3, save(350, { savedAt: 50_000 }));
  await flushSlotWrites();

  // Boot 2: fresh reload with the EXACT real startup sequence (initSlotStore -> savescopeactivate BEFORE modules read)
  resetSlotStoreForTest();
  const b2 = await activateBootScope({ ls, backend, force: true });
  ok(b2.init.mode === 'idb' && b2.want === 3, 'boot 2 reads slot 3 from IndexedDB BEFORE savescopeactivate runs', b2.want);
  ok(SC.readOwner(ls) === 3, 'boot 2 keeps scope owner at slot 3', SC.readOwner(ls));
  ok(ls.getItem(KEYS.achievements) === '{"v":1,"slot":3}', 'boot 2 preserves slot 3 work keys');

  // Now switch to slot 1: its stashed progress MUST still be intact!
  const sw = await SC.activateScopeAsync(ls, 1, 0, getActiveSlotStorage());
  ok(sw.changed && sw.from === 3 && sw.to === 1, 'switching from slot 3 to slot 1 succeeds');
  ok(ls.getItem(KEYS.achievements) === '{"v":1,"slot":1,"precious":true}', 'slot 1 stashed progress survived 2nd boot completely intact!', ls.getItem(KEYS.achievements));
}

// 4. Temporary IndexedDB unavailability after migration (#1820 review #2 & #1829)
{
  resetSlotStoreForTest();
  const ls = new Mem();
  const backend = memorySlotBackend();
  S.createSlot(ls, 'Spel A', 1);
  S.writeSlot(ls, 1, save(111, { savedAt: 1000 }));
  S.createSlot(ls, 'Spel B', 2);
  S.writeSlot(ls, 2, save(222, { savedAt: 2000 }));
  ls.setItem(KEYS.saveScope, JSON.stringify({ v: 1, owner: 2 }));
  ls.setItem(KEYS.achievements, '{"v":1,"slot":2}');

  // Boot 1: migrate 2 games into IndexedDB
  await activateBootScope({ ls, backend, force: true });
  ok(S.listSlots(null).length === 2, 'boot 1 has 2 games in IndexedDB');

  // Boot 2: IndexedDB is temporarily unavailable (backend = null)
  resetSlotStoreForTest();
  const b2 = await activateBootScope({ ls, backend: null, force: true });
  ok(b2.init.mode === 'unavailable' && isSlotStoreUnavailable(), 'previously migrated device enters unavailable mode when IDB fails');
  ok(getUnavailableStatusText() === UNAVAILABLE_STATUS_TEKST, 'clear Dutch unavailable-DB message is shown');
  ok(S.freeSlot(null) === 0, 'cannot allocate a new slot while DB is unavailable');
  ok((await S.createSlotAsync(null, 'Ongemerkt nieuw')) === 0, 'createSlotAsync refuses to start a new game alongside unavailable DB');
  ok(!S.writeSlotRaw(null, 1, JSON.stringify(save(999))), 'writeSlotRaw refuses to write while DB is unavailable');
  ok(ls.getItem(KEYS.achievements) === '{"v":1,"slot":2}' && SC.readOwner(ls) === 2, 'scope work keys untouched while DB is unavailable');
  const diag = saveDiagLines(getActiveSlotStorage(), S.readSlot);
  ok(diag[0].includes('niet beschikbaar'), 'diagnostics report unavailable IndexedDB', diag[0]);

  // Boot 3: IndexedDB comes back -> both games are still there untouched!
  resetSlotStoreForTest();
  const b3 = await activateBootScope({ ls, backend, force: true });
  ok(b3.init.mode === 'idb' && S.listSlots(null).length === 2, 'when IndexedDB returns, both games are intact');
}

// 5. Full storage (QuotaExceededError): never report success when nothing is on disk (#1820 review #3 & #1829)
{
  resetSlotStoreForTest();
  const ls = new Mem();
  // Quota fits migration marker + index + 1 small save, but NOT a second save
  const backend = memorySlotBackend({ quota: 360 });
  await initSlotStore({ backend, ls });

  const errorsSeen = [];
  setSlotWriteErrorHandler((err) => errorsSeen.push(err));

  const id1 = await S.createSlotAsync(null, 'Klein');
  ok(id1 === 1, 'slot 1 allocated within quota');
  const smallOk = await S.writeSlotAsync(null, id1, save(10));
  ok(smallOk, 'small save within quota succeeds');

  // Now attempt a huge save that exceeds quota
  const bigSave = save(999, { extra: 'X'.repeat(2000) });
  const bigOk = await S.writeSlotAsync(null, id1, bigSave);
  ok(!bigOk, 'oversized save reports failure (never reports gelukt!)');
  ok(errorsSeen.some((e) => e && e.name === 'QuotaExceededError'), 'write error handler notified player with QuotaExceededError');
  ok(S.readSlot(null, id1).data.money === 10, 'in-memory cache rolled back to last committed save on disk', S.readSlot(null, id1).data.money);
  ok(JSON.parse(await backend.get('slots', '1')).money === 10, 'disk still holds previous committed save');

  // Import and copy also fail honestly when storage is full
  const cp = await S.copySlotAsync(null, id1);
  ok(!cp.ok && cp.why === 'opslaan', 'copySlotAsync reports failure when quota is full');
  const imp = await S.importAsNewSlotAsync(null, JSON.stringify(bigSave));
  ok(!imp.ok && imp.why === 'opslaan', 'importAsNewSlotAsync reports failure when quota is full');
  setSlotWriteErrorHandler(null);
}

// 6. Two windows sharing the same backend never overwrite each other's games (#1820 review #4 & #1829)
{
  resetSlotStoreForTest();
  const backend = memorySlotBackend();
  const initialSnap = await backend.loadAll();

  const win1Errors = [];
  const win2Errors = [];
  const win1 = createIdbStorageAdapter(initialSnap, backend, { onWriteError: (e) => win1Errors.push(e), channelName: null });
  const win2 = createIdbStorageAdapter(initialSnap, backend, { onWriteError: (e) => win2Errors.push(e), channelName: null });

  // Scenario A: Both windows start with empty slot 1; win1 saves first, win2 tries to save over slot 1
  const w1Ok = await S.writeSlotAsync(win1, 1, save(1111, { savedAt: 1000 }));
  ok(w1Ok, 'window 1 saves slot 1 successfully');

  const w2Ok = await S.writeSlotAsync(win2, 1, save(2222, { savedAt: 2000 }));
  ok(!w2Ok, 'window 2 is BLOCKED from overwriting window 1 slot 1');
  ok(win2Errors.some((e) => e && e.conflict && e.name === 'SlotConflictError'), 'window 2 receives SlotConflictError');
  ok(S.saveFailText(win2Errors[0]).includes('ander venster'), 'Dutch fail text explains another window changed the save', S.saveFailText(win2Errors[0]));
  ok(JSON.parse(await backend.get('slots', '1')).money === 1111, 'window 1 save on slot 1 is completely untouched on disk');
  ok(S.readSlot(win2, 1).data.money === 1111, 'window 2 cache synced to window 1 live save after conflict rollback');

  // Scenario B: Concurrent createSlotAsync from both windows allocates distinct slots without clobbering index
  const slotA = await S.createSlotAsync(win1, 'Van venster 1');
  const slotB = await S.createSlotAsync(win2, 'Van venster 2');
  ok(slotA === 2 && slotB === 3, 'two windows allocate distinct dynamic slots (2 and 3) without colliding', `${slotA}, ${slotB}`);
  const idx = JSON.parse(await backend.get('slots', '__index__'));
  ok(idx.ids.includes(2) && idx.ids.includes(3) && idx.names[2] === 'Van venster 1' && idx.names[3] === 'Van venster 2', 'shared index preserves both windows slots and names');

  win1.close();
  win2.close();
}

// 7. Guardrail: failed migration / read-back mismatch leaves legacy localStorage keys intact & falls back on first-time device
{
  resetSlotStoreForTest();
  const ls = new Mem();
  S.writeSlot(ls, 1, save(500));
  S.writeSlot(ls, 2, save(600));
  const brokenBackend = {
    async loadAll() { return { slots: {}, slotRecovery: {}, slotThumbs: {}, slotScope: {} }; },
    async get() { return undefined; },
    async put() {},
    async del() {},
    async batch() {},
  };
  const mig = await migrateLocalToIdb(ls, brokenBackend);
  ok(!mig.ok && mig.why === 'verify', 'read-back mismatch fails migration cleanly');
  ok(ls.getItem(slotKey(1)) !== null && ls.getItem(slotKey(2)) !== null, 'legacy localStorage keys preserved when read-back verification fails');
  ok(ls.getItem(KEYS.saveIdbMigrated) === null, 'migration flag not set on failed migration');

  const initRes = await initSlotStore({ backend: brokenBackend, ls });
  ok(initRes.mode === 'localStorage' && !isIdbSlotMode(), 'first-time failed migration falls back cleanly to localStorage');
  ok(getFallbackStatusText() === FALLBACK_STATUS_TEKST, 'clear Dutch fallback status message shown');
  ok(S.readSlot(null, 1).data.money === 500, 'active save readable in fallback mode');
}

// 8. Creating 9th, 10th, and 11th dynamic slots + import & backup restore when 8+ slots exist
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

  const n9 = await S.createSlotAsync(null, 'Negende spel', 0, true);
  ok(n9 === 9 && S.isFresh(null) && S.activeSlot(null) === 9, '9th dynamic slot created as fresh game');
  await S.writeSlotAsync(null, n9, save(90, { spelId: ST.nieuwSpelId() }));
  ok(S.listSlots(null).length === 9, '9 slots exist without overwriting 1..8');

  const ex = S.exportSlot(null, 1);
  const im = await S.importAsNewSlotAsync(null, ex.text);
  ok(im.ok && im.n === 10 && S.listSlots(null).length === 10, 'import succeeds into slot 10 when 9 slots exist');

  S.writeBackupOnce(null, JSON.stringify(save(444)), 8, 1000);
  const b = S.readBackup(null);
  const res = await S.importAsNewSlotAsync(null, b.raw);
  ok(res.ok && res.n === 11 && S.listSlots(null).length === 11, 'backup restore succeeds into slot 11 when 10 slots exist');

  await flushSlotWrites();
  ok((await backend.get('slots', '9')) !== null, 'slot 9 persisted in IndexedDB');
  ok((await backend.get('slots', '11')) !== null, 'slot 11 persisted in IndexedDB');

  const diag = saveDiagLines(getActiveSlotStorage(), S.readSlot);
  ok(diag[0].startsWith('Opslag (IndexedDB): 11 plekken bezet'), 'diagnostics report IndexedDB mode and 11 slots', diag[0]);
}

// 9. Inline delete of corrupted and healthy slots removes slot, recovery, thumb, scoped progress, and linked savestore saves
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

  const linkedSid = B.spelIdVanSlot(null, id1);
  ok(linkedSid === sid, 'linked spelId found before deletion');
  const del1 = await S.deleteSlotAsync(null, id1);
  const removedSaves = await B.verwijderSpelSaves(saveStore, linkedSid);
  ok(del1 && removedSaves === 1 && (await saveStore.lijst(sid)).eigen.length === 0, 'deleting healthy slot removes linked per-game saves');
  ok((await backend.get('slotScope', `${id1}:${KEYS.achievements}`)) == null, 'scoped progress removed from slotScope');
}

// 10. Unload buffer safety: beforeunload writes sync localStorage buffer, next boot replays into IndexedDB
{
  resetSlotStoreForTest();
  const ls = new Mem();
  const backend = memorySlotBackend();
  await initSlotStore({ backend, ls });

  const id = await S.createSlotAsync(null, 'Laatste rit');
  await S.writeSlotAsync(null, id, save(100, { savedAt: 10_000 }));
  await flushSlotWrites();

  const newerText = JSON.stringify(save(999, { savedAt: 20_000 }));
  ok(writeUnloadBuffer(ls, id, newerText, 20_000), 'sync unload buffer written');

  resetSlotStoreForTest();
  await initSlotStore({ backend, ls });
  ok(S.readSlot(null, id).data.money === 999, 'newer unload buffer replayed into IndexedDB on next boot');
  ok(ls.getItem(KEYS.saveUnloadBuffer) === null, 'unload buffer cleared after replay');

  const staleText = JSON.stringify(save(50, { savedAt: 5_000 }));
  writeUnloadBuffer(ls, id, staleText, 5_000);
  const replayed = await replayUnloadBuffer(ls, backend);
  ok(!replayed.replayed && S.readSlot(null, id).data.money === 999, 'stale unload buffer ignored in favor of newer IndexedDB save');
  ok(ls.getItem(KEYS.saveUnloadBuffer) === null, 'stale unload buffer cleared');
  clearUnloadBuffer(ls);
}

// 11. First-time fallback when IndexedDB is unavailable (never migrated before)
{
  resetSlotStoreForTest();
  const ls = new Mem();
  S.writeSlot(ls, 1, save(321));
  const res = await initSlotStore({ backend: null, ls });
  ok(res.mode === 'localStorage' && getSlotStorageMode() === 'localStorage' && !isIdbSlotMode() && !isSlotStoreUnavailable(), 'first-time device falls back to localStorage when IDB is unavailable');
  ok(getFallbackStatusText() === FALLBACK_STATUS_TEKST, 'fallback status message is set');
  ok(S.readSlot(null, 1).data.money === 321, 'active save remains readable in localStorage fallback');
  const diag = saveDiagLines(getActiveSlotStorage(), S.readSlot);
  ok(diag[0].startsWith('Opslag (browseropslag): 1 plek bezet'), 'diagnostics report browseropslag fallback mode', diag[0]);
}

// 12. Boot-order & UI wiring checks
{
  const bootSrc = fs.readFileSync(path.join(ROOT, 'game/js/boot.js'), 'utf8');
  const actSrc = fs.readFileSync(path.join(ROOT, 'game/js/savescopeactivate.js'), 'utf8');
  const htmlSrc = fs.readFileSync(path.join(ROOT, 'game/index.html'), 'utf8');
  const webSrc = fs.readFileSync(path.join(ROOT, 'web/web.js'), 'utf8');
  const iBootKeys = bootSrc.indexOf("'./storagekeys.js'");
  const iBootAct = bootSrc.indexOf("'./savescopeactivate.js'");
  const iAwaitBoot = bootSrc.indexOf('await bootApp(');
  const iDynMain = bootSrc.indexOf("import('./main.js')");
  ok(iBootKeys >= 0 && iBootAct > iBootKeys, 'boot.js imports storagekeys.js before savescopeactivate.js');
  ok(iAwaitBoot >= 0 && iDynMain >= 0, 'boot.js awaits bootApp before dynamically importing main.js');
  ok(actSrc.indexOf('await activateBootScope(') > actSrc.indexOf('export async function bootApp('), 'savescopeactivate.js has no top-level await (only inside bootApp)');
  ok(/<script type="module" src="js\/boot\.js"><\/script>/.test(htmlSrc), 'game/index.html loads js/boot.js as entry point');
  ok(webSrc.includes("import('./js/boot.js')"), 'web/web.js imports js/boot.js as entry point');
  const walkJs = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkJs(path.join(d, e.name)) : [path.join(d, e.name)]));
  const allJs = walkJs(path.join(ROOT, 'game/js')).map((f) => path.relative(path.join(ROOT, 'game'), f).split(path.sep).join('/')).filter((f) => /\.m?js$/.test(f));
  const bootReach = reachableFromMain(allJs, (f) => fs.readFileSync(path.join(ROOT, 'game', f), 'utf8'), 'js/boot.js');
  ok(!bootReach.has('js/main.js') && !bootReach.has('js/achievements.js'), 'boot.js static graph does not import main.js or achievements.js');

  const ui = fs.readFileSync(path.join(ROOT, 'game/js/saveslotsui.js'), 'utf8');
  ok(!ui.includes('MAX_SLOTS'), 'saveslotsui.js no longer imports or uses MAX_SLOTS');
  ok(!ui.includes('ssl-del-inline'), 'already-merged inline delete button is not duplicated in saveslotsui.js');
  ok(ui.includes('ssl-fallback'), 'saveslotsui.js renders fallback / unavailable status notice');
  ok(ui.includes('isSlotStoreUnavailable'), 'saveslotsui.js handles unavailable DB state without showing 0 games');
  ok(ui.includes('saveGameAsync'), 'saveslotsui.js awaits saveGameAsync before reporting save success');
  ok(!ui.includes('Alle plekken zijn in gebruik'), 'no disabled full-slot import/restore tooltips in saveslotsui.js');
}

// 13. trackSlotWrites catches a failed slot > 8 write even when the subsequent index write succeeds
{
  resetSlotStoreForTest();
  const base = memorySlotBackend();
  const selectiveFailBackend = {
    ...base,
    async putIfMatch(store, key, val, expectedPrev) {
      if (store === 'slots' && key === '9') {
        const err = new Error('QuotaExceededError: disk full');
        err.name = 'QuotaExceededError';
        throw err;
      }
      return base.putIfMatch(store, key, val, expectedPrev);
    },
  };
  const ls = new Mem();
  await initSlotStore({ backend: selectiveFailBackend, ls });
  const tracked = trackSlotWrites(() => S.writeSlotRaw(null, 9, JSON.stringify(save(900))));
  let rejected = false;
  try { await tracked.promise; } catch (e) { rejected = e && e.name === 'QuotaExceededError'; }
  ok(rejected, 'trackSlotWrites rejects when slot 9 write fails even though index write succeeds');
  ok((await base.get('slots', '9')) == null, 'failed slot 9 write left nothing on disk');
}

// 14. Downgrade & return safety for stashed scoped progress (#1820 review on 7cd41eefe)
// Scenario: slot 1 active at migration (with bezit + achievements), open slot 2 in new version,
// downgrade to older version (localStorage-only) and open slot 1, then return to new version.
{
  resetSlotStoreForTest();
  const ls = new Mem();
  const backend = memorySlotBackend();

  // Pre-migration state: slot 1 active with bezit & achievements, slot 2 has its own stashed bezit
  S.createSlot(ls, 'Spel 1', 1);
  S.writeSlot(ls, 1, save(100, { savedAt: 20_000 }));
  S.createSlot(ls, 'Spel 2', 2);
  S.writeSlot(ls, 2, save(200, { savedAt: 10_000 }));
  S.setActive(ls, 1);
  ls.setItem(KEYS.saveScope, JSON.stringify({ v: 1, owner: 1 }));
  ls.setItem(KEYS.bezit, '{"huizen":["herestraat"]}');
  ls.setItem(KEYS.achievements, '{"v":1,"slot":1}');
  ls.setItem(stashKey(2, KEYS.bezit), '{"huizen":["vismarkt"]}');

  // Boot 1 in new version: migrates with slot 1 active
  const b1 = await activateBootScope({ ls, backend, force: true });
  ok(b1.init.mode === 'idb' && SC.readOwner(ls) === 1, 'downgrade test: boot 1 keeps slot 1 active');

  // In new version: player opens slot 2
  S.setActive(null, 2);
  await SC.activateScopeAsync(ls, 2, 0, getActiveSlotStorage());
  ok(SC.readOwner(ls) === 2, 'downgrade test: owner is now slot 2 in localStorage');
  ok(ls.getItem(KEYS.bezit) === '{"huizen":["vismarkt"]}', 'downgrade test: slot 2 bezit loaded into work key');
  ok(ls.getItem(stashKey(1, KEYS.bezit)) === '{"huizen":["herestraat"]}', 'downgrade test: slot 1 bezit mirrored to legacy localStorage stash');
  ok(ls.getItem(stashKey(1, KEYS.achievements)) === '{"v":1,"slot":1}', 'downgrade test: slot 1 achievements mirrored to legacy localStorage stash');
  ok(ls.getItem(stashKey(2, KEYS.bezit)) === null, 'downgrade test: slot 2 legacy stash cleared after restoring to work key');

  // Downgrade to older version (uses ONLY localStorage): player opens slot 1
  const oldSwitch = SC.activateScope(ls, 1, 0, ls);
  ok(oldSwitch.changed && SC.readOwner(ls) === 1, 'downgrade test: older version switches back to slot 1');
  ok(ls.getItem(KEYS.bezit) === '{"huizen":["herestraat"]}', 'downgrade test: older version sees slot 1 bezit intact!', ls.getItem(KEYS.bezit));
  ok(ls.getItem(KEYS.achievements) === '{"v":1,"slot":1}', 'downgrade test: older version sees slot 1 achievements intact!');
  ok(ls.getItem(stashKey(2, KEYS.bezit)) === '{"huizen":["vismarkt"]}', 'downgrade test: older version stashed slot 2 bezit in localStorage');

  // Player progresses on slot 1 in the older version and saves
  ls.setItem(KEYS.bezit, '{"huizen":["herestraat","grote-markt"]}');
  ls.setItem(slotKey(1), JSON.stringify(save(150, { savedAt: 30_000 })));

  // Return to new version: reconcile legacy scope owner + stashes with IndexedDB
  resetSlotStoreForTest();
  const b2 = await activateBootScope({ ls, backend, force: true });
  ok(b2.init.mode === 'idb' && SC.readOwner(ls) === 1, 'downgrade test: return to new version keeps slot 1 active');
  ok(ls.getItem(KEYS.bezit) === '{"huizen":["herestraat","grote-markt"]}', 'downgrade test: slot 1 progress from older version preserved on return');

  // Switch back to slot 2 in new version: slot 2 bezit MUST still be intact!
  await SC.activateScopeAsync(ls, 2, 0, getActiveSlotStorage());
  ok(ls.getItem(KEYS.bezit) === '{"huizen":["vismarkt"]}', 'downgrade test: slot 2 bezit survived downgrade + return intact!', ls.getItem(KEYS.bezit));
  ok(await backend.get('slotScope', `1:${KEYS.bezit}`) === '{"huizen":["herestraat","grote-markt"]}', 'downgrade test: slot 1 updated bezit persisted in IndexedDB');

  // forkScope & dropScope also mirror to localStorage
  SC.forkScope(ls, 3, getActiveSlotStorage());
  ok(ls.getItem(stashKey(2, KEYS.bezit)) === '{"huizen":["vismarkt"]}', 'forkScope mirrors old owner stash to localStorage');
  SC.dropScope(ls, 2, getActiveSlotStorage());
  ok(ls.getItem(stashKey(2, KEYS.bezit)) === null, 'dropScope clears mirrored stash from localStorage');
}

// 15. Quota-limited mirror edge case: empty downgrade state on return NEVER overwrites IndexedDB copy
{
  resetSlotStoreForTest();
  const ls = new Mem();
  const origSet = ls.setItem.bind(ls);
  let blockMirror = false;
  ls.setItem = (k, v) => {
    if (blockMirror && String(k).startsWith('gde-scope-1:')) {
      const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e;
    }
    origSet(k, v);
  };
  const backend = memorySlotBackend();

  S.createSlot(ls, 'Spel 1', 1);
  S.writeSlot(ls, 1, save(100, { savedAt: 20_000 }));
  S.createSlot(ls, 'Spel 2', 2);
  S.writeSlot(ls, 2, save(200, { savedAt: 10_000 }));
  S.setActive(ls, 1);
  ls.setItem(KEYS.saveScope, JSON.stringify({ v: 1, owner: 1 }));
  ls.setItem(KEYS.bezit, '{"huizen":["paterswoldseweg"]}');

  await activateBootScope({ ls, backend, force: true });
  // Simulate localStorage quota rejecting the legacy mirror key when switching 1 -> 2
  blockMirror = true;
  S.setActive(null, 2);
  await SC.activateScopeAsync(ls, 2, 0, getActiveSlotStorage());
  await S.writeSlotAsync(null, 2, save(250, { savedAt: 30_000 }));
  blockMirror = false;
  ok(ls.getItem(stashKey(1, KEYS.bezit)) === null, 'quota test: legacy mirror absent when localStorage was full');
  ok((await backend.get('slotScope', `1:${KEYS.bezit}`)) === '{"huizen":["paterswoldseweg"]}', 'quota test: IndexedDB still holds slot 1 bezit');

  // Downgrade opens slot 1 -> sees empty work key in localStorage
  SC.activateScope(ls, 1, 0, ls);
  ok(SC.readOwner(ls) === 1 && ls.getItem(KEYS.bezit) === null, 'quota test: older version left slot 1 work key empty');

  // Return to new version (slot 2 is latest, so boot switches 1 -> 2): IDB copy of slot 1 MUST be rescued, NOT wiped!
  resetSlotStoreForTest();
  await activateBootScope({ ls, backend, force: true });
  ok((await backend.get('slotScope', `1:${KEYS.bezit}`)) === '{"huizen":["paterswoldseweg"]}', 'quota test: returning to new version rescued slot 1 bezit instead of wiping IndexedDB!', await backend.get('slotScope', `1:${KEYS.bezit}`));
  await SC.activateScopeAsync(ls, 1, 0, getActiveSlotStorage());
  ok(ls.getItem(KEYS.bezit) === '{"huizen":["paterswoldseweg"]}', 'quota test: slot 1 bezit fully restored when opened in new version');
}

// Helper: seed slot 1 active in localStorage while slot 3 is newer in IndexedDB with async delay
async function seedDelayedSwitchScenario(delayMs = 30) {
  const ls = new Mem();
  const base = memorySlotBackend();
  const order = [];
  S.createSlot(ls, 'Spel 1', 1);
  S.writeSlot(ls, 1, save(100, { savedAt: 10_000 }));
  S.setActive(ls, 1);
  ls.setItem(KEYS.saveScope, JSON.stringify({ v: 1, owner: 1 }));
  ls.setItem(KEYS.bezit, '{"slot":1}');
  ls.setItem(KEYS.achievements, '{"slot":1}');
  // Pre-migrate into IndexedDB, then advance slot 3 in IndexedDB while localStorage still holds slot 1 work keys
  resetSlotStoreForTest();
  await initSlotStore({ ls, backend: base, force: true });
  await base.put('slots', '3', JSON.stringify(save(300, { savedAt: 90_000 })));
  await base.put('slots', '__index__', JSON.stringify({
    v: 1,
    active: 3,
    names: { 1: 'Spel 1', 3: 'Spel 3' },
  }));
  await base.put('slotScope', `3:${KEYS.bezit}`, '{"slot":3}');
  await base.put('slotScope', `3:${KEYS.achievements}`, '{"slot":3}');
  const delayedBackend = {
    ...base,
    async loadAll() {
      await new Promise((r) => setTimeout(r, delayMs));
      order.push('idb-ready');
      return base.loadAll();
    },
  };
  return { ls, base, delayedBackend, order };
}

// 16. Unbundled async boot order: sibling module loaded via bootApp() NEVER sees previous slot's progress
{
  const { ls, base, delayedBackend, order } = await seedDelayedSwitchScenario(30);
  const tmp = fs.mkdtempSync(path.join(process.env.GDE_TEST_TMP || os.tmpdir(), 'gde-unbundled-boot-'));
  try {
    fs.writeFileSync(path.join(tmp, 'sibling_reader.mjs'), [
      `const ls = globalThis.__gdeUnbundledLs;`,
      `globalThis.__gdeUnbundledSeen = {`,
      `  bezit: ls.getItem(${JSON.stringify(KEYS.bezit)}),`,
      `  achievements: ls.getItem(${JSON.stringify(KEYS.achievements)}),`,
      `};`,
      `globalThis.__gdeUnbundledOrder.push('sibling-evaluated');`,
    ].join('\n'));
    fs.writeFileSync(path.join(tmp, 'fake_main.mjs'), `import './sibling_reader.mjs';\nexport const started = true;\n`);
    globalThis.__gdeUnbundledLs = ls;
    globalThis.__gdeUnbundledOrder = order;
    globalThis.__gdeUnbundledSeen = null;

    resetSlotStoreForTest();
    const mod = await bootApp(() => import(pathToFileURL(path.join(tmp, 'fake_main.mjs')).href), {
      ls,
      backend: delayedBackend,
      force: true,
    });
    ok(mod && mod.started === true, 'unbundled boot: dynamic main module loaded');
    ok(order.join(',') === 'idb-ready,sibling-evaluated', 'unbundled boot: sibling module evaluated strictly AFTER async IDB + scope switch', order.join(','));
    ok(globalThis.__gdeUnbundledSeen?.bezit === '{"slot":3}', 'unbundled boot: sibling module read slot 3 bezit at load time', globalThis.__gdeUnbundledSeen);
    ok(globalThis.__gdeUnbundledSeen?.achievements === '{"slot":3}', 'unbundled boot: sibling module read slot 3 achievements at load time', globalThis.__gdeUnbundledSeen);
    ok(SC.readOwner(ls) === 3, 'unbundled boot: owner switched to slot 3', SC.readOwner(ls));
    ok((await base.get('slotScope', `1:${KEYS.bezit}`)) === '{"slot":1}', 'unbundled boot: slot 1 bezit safely stashed in IndexedDB');
  } finally {
    delete globalThis.__gdeUnbundledLs;
    delete globalThis.__gdeUnbundledOrder;
    delete globalThis.__gdeUnbundledSeen;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

// 17. Bundled (esbuild) async boot order: real bundled js/boot.js awaits scope switch before bundled js/main.js & siblings evaluate
{
  const esbuild = await loadEsbuild(ROOT);
  if (esbuild) {
    const { ls, base, delayedBackend, order } = await seedDelayedSwitchScenario(30);
    const tmp = fs.mkdtempSync(path.join(process.env.GDE_TEST_TMP || os.tmpdir(), 'gde-bundled-boot-'));
    try {
      fs.cpSync(path.join(ROOT, 'game', 'js'), path.join(tmp, 'js'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'js', 'sibling_reader.js'), [
        `import { KEYS } from './storagekeys.js';`,
        `const ls = globalThis.__gdeBundledLs;`,
        `globalThis.__gdeBundledSeen = {`,
        `  bezit: ls.getItem(KEYS.bezit),`,
        `  achievements: ls.getItem(KEYS.achievements),`,
        `};`,
        `globalThis.__gdeBundledOrder.push('bundled-sibling-evaluated');`,
      ].join('\n'));
      fs.writeFileSync(path.join(tmp, 'js', 'main.js'), [
        `import './storagekeys.js';`,
        `import './sibling_reader.js';`,
        `export const bundledStarted = true;`,
      ].join('\n'));

      await bundleGame(esbuild, tmp, { mode: 'veilig' });
      const bundledBootPath = path.join(tmp, 'js', 'boot.js');
      ok(fs.existsSync(bundledBootPath), 'bundled boot: js/boot.js emitted by esbuild');
      const rels = fs.readdirSync(path.join(tmp, 'js')).filter((f) => /\.m?js$/.test(f)).map((f) => 'js/' + f);
      const bootReach = reachableFromMain(rels, (f) => fs.readFileSync(path.join(tmp, f), 'utf8'), 'js/boot.js');
      ok(!bootReach.has('js/main.js'), 'bundled boot: js/boot.js does not statically import js/main.js');

      globalThis.__gdeBundledLs = ls;
      globalThis.__gdeBundledOrder = order;
      globalThis.__gdeBundledSeen = null;
      const prevWin = globalThis.window, prevDoc = globalThis.document;
      globalThis.window = {};
      globalThis.document = {};
      globalThis.__gdeBootOpts = { ls, backend: delayedBackend, force: true };

      try {
        await import(pathToFileURL(bundledBootPath).href);
      } finally {
        if (prevWin === undefined) delete globalThis.window; else globalThis.window = prevWin;
        if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
        delete globalThis.__gdeBootOpts;
      }
      ok(order.join(',') === 'idb-ready,bundled-sibling-evaluated', 'bundled boot: bundled sibling evaluated strictly AFTER async IDB + scope switch', order.join(','));
      ok(globalThis.__gdeBundledSeen?.bezit === '{"slot":3}', 'bundled boot: bundled sibling read slot 3 bezit at load time', globalThis.__gdeBundledSeen);
      ok(globalThis.__gdeBundledSeen?.achievements === '{"slot":3}', 'bundled boot: bundled sibling read slot 3 achievements at load time', globalThis.__gdeBundledSeen);
      ok(SC.readOwner(ls) === 3, 'bundled boot: owner switched to slot 3');
      ok((await base.get('slotScope', `1:${KEYS.bezit}`)) === '{"slot":1}', 'bundled boot: slot 1 bezit safely stashed in IndexedDB');
    } finally {
      delete globalThis.__gdeBundledLs;
      delete globalThis.__gdeBundledOrder;
      delete globalThis.__gdeBundledSeen;
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  } else {
    console.log('dynamic_slots_idb_test: esbuild niet gevonden, gebundelde boot-test overgeslagen (zet GDE_ESBUILD_DIR om mee te draaien)');
  }
}

resetSlotStoreForTest();
console.log(fails ? `dynamic_slots_idb_test: ${fails}/${n} FAIL` : `dynamic_slots_idb_test: ${n}/${n} ok`);
process.exit(fails ? 1 : 0);
