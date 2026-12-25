// Save slots (#208), the pure side:  node scripts/saveslots_test.mjs
// Never touches real storage: everything runs on an in-memory storage.
import { slotKey, slotRecoveryKey, slotThumbKey, KEYS, LEGACY_SLOT_SCAN_MAX } from '../game/js/storagekeys.js';
import { SAVE_VERSION } from '../game/js/savemigrate.js';
import { ARC_ID } from '../game/js/storyarc.js';
import * as S from '../game/js/saveslots.js';
import { SCOPED_KEYS, activateScope, readOwner, readScope } from '../game/js/savescope.js';

let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`); } };

class Mem {
  constructor(quota = Infinity) { this.m = new Map(); this.quota = quota; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) {
    v = String(v);
    const before = this.m.get(k);
    this.m.set(k, v);
    let size = 0; for (const [a, b] of this.m) size += a.length + b.length;
    if (size > this.quota) { if (before === undefined) this.m.delete(k); else this.m.set(k, before); const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; }
  }
  removeItem(k) { this.m.delete(k); }
}
const save = (money, extra = {}) => ({ v: SAVE_VERSION, arc: ARC_ID, savedAt: 1000 + money, money, speeltijd: 3725, missions: { index: 1, completed: [0, 1], seen: [0, 1] }, character: 'tammo', ...extra });

// keys
ok(slotKey(1) === KEYS.save, 'slot 1 is the old save key');
ok(new Set(Array.from({ length: LEGACY_SLOT_SCAN_MAX + 4 }, (_, i) => slotKey(i + 1))).size === LEGACY_SLOT_SCAN_MAX + 4, 'slot keys differ');
ok(slotKey(2) !== KEYS.save && slotRecoveryKey(1) !== slotKey(1) && slotRecoveryKey(2) !== slotKey(2), 'recovery keys differ');
ok(slotKey(2).startsWith('gde-'), 'slot keys are gde-*');

// names and text
ok(S.cleanName('  Mijn   <b>save</b>\n') === 'Mijn b save /b', 'cleanName strips markup and whitespace', S.cleanName('  Mijn   <b>save</b>\n'));
ok(S.cleanName('x'.repeat(100)).length === S.NAME_MAX, 'name length capped');
ok(S.cleanName('', 'Opgeslagen spel 3') === 'Opgeslagen spel 3', 'fallback name');
ok(S.formatPlaytime(0) === 'net begonnen' && S.formatPlaytime(540) === '9 min' && S.formatPlaytime(3725) === '1 u 02 min' && S.formatPlaytime(NaN) === 'net begonnen', 'formatPlaytime');
ok(S.exportFileName('Mijn Grunn-save!', new Date('2026-08-01T10:00:00Z')) === 'gde-save-mijn-grunn-save-2026-08-01.json', 'export file name');

// the single save of a 1.x player is slot 1, untouched
{
  const ls = new Mem();
  const text = JSON.stringify(save(500));
  ls.setItem(KEYS.save, text);
  const l = S.listSlots(ls);
  ok(l.length === 1 && l[0].n === 1 && l[0].active && l[0].name === 'Opgeslagen spel 1' && l[0].state === 'ok', 'old save appears as slot 1');
  ok(l[0].summary.money === 500 && l[0].summary.playSeconds === 3725 && l[0].summary.missionsDone === 2, 'summary');
  ok(ls.getItem(KEYS.save) === text, 'listing does not change the save');
  ok(S.activeSlot(ls) === 1, 'active is 1 without a list');
}

// robust write: recovery copy of the previous good save
{
  const ls = new Mem();
  ok(S.writeSlot(ls, 1, save(1)), 'first write');
  ok(ls.getItem(slotRecoveryKey(1)) === null, 'no recovery copy for a first write');
  S.writeSlot(ls, 1, save(2));
  ok(JSON.parse(ls.getItem(slotRecoveryKey(1))).money === 1, 'previous save kept as recovery copy');
  // the main save breaks (cut off): read comes from the recovery copy
  ls.setItem(slotKey(1), '{"v":9,"money":');
  const r = S.readSlot(ls, 1);
  ok(r.state === 'hersteld' && r.data.money === 1, 'broken save read from recovery copy');
  // a broken save is not copied over the good recovery copy
  S.writeSlot(ls, 1, save(3));
  ok(JSON.parse(ls.getItem(slotRecoveryKey(1))).money === 1 && S.readSlot(ls, 1).state === 'ok', 'broken text never becomes the recovery copy');
  // both broken
  ls.setItem(slotKey(1), 'rommel'); ls.setItem(slotRecoveryKey(1), '[]');
  const r2 = S.readSlot(ls, 1);
  ok(r2.state === 'kapot' && !r2.data, 'both broken: state kapot');
  const l = S.listSlots(ls);
  ok(l.length === 1 && l[0].state === 'kapot' && l[0].summary === null, 'broken slot still listed');
}
// a write that reads back wrong puts the old save back
{
  const ls = new Mem();
  S.writeSlot(ls, 2, save(10));
  const set = ls.setItem.bind(ls);
  let torn = false;
  ls.setItem = (k, v) => { if (k === slotKey(2) && !torn) { torn = true; set(k, v.slice(0, 5)); return; } set(k, v); };
  ok(S.writeSlot(ls, 2, save(11)) === false, 'torn write reported');
  ls.setItem = set;
  ok(JSON.parse(ls.getItem(slotKey(2))).money === 10, 'old save restored after a torn write');
}
{
  // full storage: never loses the old save
  const ls = new Mem();
  S.writeSlot(ls, 1, save(1));
  const used = [...ls.m].reduce((a, [k, v]) => a + k.length + v.length, 0);
  ls.quota = used + 20;
  const res = S.writeSlot(ls, 1, save(2, { x: 'y'.repeat(10) }));
  ok(res || JSON.parse(ls.getItem(slotKey(1))).money === 1, 'full storage never loses the old save');
}
// newer game: not readable, but kept as recovery copy and not "kapot"
{
  const ls = new Mem();
  ls.setItem(slotKey(1), JSON.stringify({ v: SAVE_VERSION + 5, money: 9 }));
  ok(S.readSlot(ls, 1).state === 'nieuwer', 'newer save state');
  S.writeSlot(ls, 1, save(1));
  ok(JSON.parse(ls.getItem(slotRecoveryKey(1))).v === SAVE_VERSION + 5, 'newer save kept aside before overwrite');
}
// an old version migrates on read
{
  const ls = new Mem();
  ls.setItem(slotKey(1), JSON.stringify({ v: 1, money: 7, arc: ARC_ID, stats: { kills: 3 } }));
  const r = S.readSlot(ls, 1);
  ok(r.state === 'ok' && r.data.v === SAVE_VERSION && r.from === 1, 'old save migrated on read', r.state);
}

// create, rename, active, delete
{
  const ls = new Mem();
  S.writeSlot(ls, 1, save(1));
  const n2 = S.createSlot(ls, '  Tweede  ');
  ok(n2 === 2 && S.activeSlot(ls) === 2 && S.nameOf(ls, 2) === 'Tweede', 'createSlot picks the free slot and names it');
  ok(S.listSlots(ls).length === 1, 'empty new slot is not listed');
  S.writeSlot(ls, 2, save(2));
  ok(S.listSlots(ls).length === 2, 'listed after the first save');
  S.renameSlot(ls, 1, 'Eerste');
  ok(S.nameOf(ls, 1) === 'Eerste', 'rename');
  S.renameSlot(ls, 1, '');
  ok(S.nameOf(ls, 1) === 'Opgeslagen spel 1', 'empty rename gives the default name');
  S.setActive(ls, 1);
  ok(S.activeSlot(ls) === 1, 'setActive');
  ok(S.deleteSlot(ls, 1) && ls.getItem(slotKey(1)) === null && ls.getItem(slotRecoveryKey(1)) === null, 'delete removes save and recovery copy');
  ok(S.activeSlot(ls) === 2 && S.listSlots(ls).length === 1, 'active moves to a slot that is left');
  ls.setItem(KEYS.saveSlots, '{"active":-1,"names":{"x":"a","2":5}}');
  ok(S.activeSlot(ls) === 1 && S.nameOf(ls, 2) === 'Opgeslagen spel 2', 'garbage list is tolerated');
  ls.setItem(KEYS.saveSlots, 'nonsense');
  ok(S.activeSlot(ls) === 1, 'unparsable list is tolerated');
}
// pickActive: a new game that never saved
{
  const ls = new Mem();
  S.writeSlot(ls, 1, save(5));
  S.createSlot(ls, 'Leeg');
  ok(S.activeSlot(ls) === 2 && S.pickActive(ls) === 1 && S.activeSlot(ls) === 1, 'empty active slot falls back to the last saved');
}
// pickLatest: the save written last wins, even when another slot is active
{
  const ls = new Mem();
  S.writeSlot(ls, 1, save(5));
  S.writeSlot(ls, 2, save(9));
  S.setActive(ls, 1);
  ok(S.pickLatest(ls) === 2 && S.activeSlot(ls) === 2, 'pickLatest picks the newest save, not the active slot');
  S.writeSlot(ls, 3, save(12));
  S.setActive(ls, 3);
  ok(S.pickLatest(ls) === 3, 'pickLatest keeps a newer active save');
  const empty = new Mem();
  ok(S.pickLatest(empty) === S.activeSlot(empty), 'pickLatest without a save keeps the active slot');
  // the list itself cannot be written (full storage): keep the old active slot, so the boot
  // falls back to the save screen instead of loading the wrong save
  const blocked = new Mem();
  S.writeSlot(blocked, 1, save(5));
  S.writeSlot(blocked, 2, save(9));
  S.setActive(blocked, 1);
  const set = blocked.setItem.bind(blocked);
  blocked.setItem = (k, v) => { if (k === KEYS.saveSlots) throw new Error('full'); set(k, v); };
  ok(S.pickLatest(blocked) === 0 && S.activeSlot(blocked) === 1, 'pickLatest reports no reliable latest when the list cannot be written');
}
// #562: een bewust gestart nieuw spel op een lege plek gaat bij de boot voor de laatst geschreven save
{
  const ls = new Mem();
  S.writeSlot(ls, 1, save(5));
  const n = S.createSlot(ls, '', 0, true);
  ok(n === 2 && S.activeSlot(ls) === 2 && S.isFresh(ls), 'nieuw spel: lege plek actief en gemarkeerd');
  ok(S.pickLatest(ls) === 2, 'de boot respecteert de nieuwe lege plek in plaats van de oude save');
  ok(S.pickActive(ls) === 2, 'ook het menu respecteert de nieuwe lege plek');
  ok(S.readSlot(ls, 2).state === 'leeg' && S.listSlots(ls).length === 1, 'de nieuwe plek is leeg; de oude save blijft staan');
  // zodra de nieuwe plek een save heeft, telt gewoon weer de laatst geschreven save (en verdwijnt de vlag)
  S.writeSlot(ls, 2, save(1));
  ok(S.pickLatest(ls) === 1, 'na de eerste save telt de laatst geschreven save weer');
  ok(!S.isFresh(ls), 'de vlag is opgeruimd');
}
{
  // meer dan 8 plekken: er komt een 9e plek bij en geen enkele bestaande save gaat weg
  const ls = new Mem();
  for (let i = 1; i <= LEGACY_SLOT_SCAN_MAX; i++) S.writeSlot(ls, i, save(i));
  const before = Array.from({ length: LEGACY_SLOT_SCAN_MAX }, (_, i) => S.readSlot(ls, i + 1).data.money);
  ok(S.freeSlot(ls) === 9 && S.createSlot(ls, '', 0, true) === 9, 'dynamische plekken: 9e plek wordt aangemaakt');
  ok(Array.from({ length: LEGACY_SLOT_SCAN_MAX }, (_, i) => S.readSlot(ls, i + 1).data.money).join() === before.join(), 'dynamische plekken: geen enkele save is gewist');
  const leeg = new Mem();
  S.writeSlot(leeg, 1, save(1));
  S.createSlot(leeg, '', 0, true);
  ok(S.clearFresh(leeg) && !S.isFresh(leeg) && S.activeSlot(leeg) === 2, 'clearFresh ruimt alleen de vlag op');
  const gewoon = new Mem();
  S.writeSlot(gewoon, 1, save(1));
  ok(S.createSlot(gewoon, '', 0) === 2 && !S.isFresh(gewoon), 'een gewone nieuwe plek is geen nieuw spel');
}

// dynamic slots beyond 8
{
  const ls = new Mem();
  for (let i = 1; i <= LEGACY_SLOT_SCAN_MAX; i++) S.writeSlot(ls, i, save(i));
  ok(S.freeSlot(ls) === 9 && S.createSlot(ls, 'Negende') === 9, '9th dynamic slot created');
  S.writeSlot(ls, 9, save(9));
  const im = S.importAsNewSlot(ls, S.exportSlot(ls, 1).text);
  ok(im.ok && im.n === 10 && S.listSlots(ls).length === 10, 'import beyond 8 slots succeeds');
}

// export / import
{
  const a = new Mem();
  S.writeSlot(a, 1, save(42));
  S.renameSlot(a, 1, 'Zomer');
  const ex = S.exportSlot(a, 1, new Date('2026-08-01T10:00:00Z'));
  ok(ex.ok && ex.filename === 'gde-save-zomer-2026-08-01.json', 'export');
  const b = new Mem();
  S.writeSlot(b, 1, save(7));
  const im = S.importAsNewSlot(b, ex.text);
  ok(im.ok && im.n === 2 && im.name === 'Zomer' && S.readSlot(b, 2).data.money === 42, 'import round trip');
  ok(S.readSlot(b, 1).data.money === 7, 'import never touches existing slots');
  ok(S.parseImport(JSON.stringify(save(3))).ok, 'a bare save is accepted');
  ok(S.parseImport(JSON.stringify({ v: 1, money: 3, arc: ARC_ID })).ok, 'an old bare save is accepted and migrated');
  ok(S.parseImport('niets').why === 'kapot', 'not JSON');
  ok(S.parseImport('').why === 'kapot' && S.parseImport(null).why === 'kapot', 'empty');
  ok(S.parseImport('[1,2]').why === 'geen-save' && S.parseImport('{"a":1}').why === 'geen-save', 'other JSON is no save');
  ok(S.parseImport(JSON.stringify({ kind: 'GDE-save', save: 'x' })).why === 'geen-save', 'envelope without save');
  ok(S.parseImport(JSON.stringify({ kind: 'GDE-save', save: { v: SAVE_VERSION + 3, money: 1 } })).why === 'nieuwer', 'newer save refused');
  ok(S.parseImport('x'.repeat(S.MAX_IMPORT_CHARS + 1)).why === 'groot', 'too big');
  { // a save of the first version is not refused (#187): it carries on in the story that is left
    const r = S.parseImport(JSON.stringify({ kind: 'GDE-save', save: { v: 9, arc: 'oud', money: 1 } }));
    ok(r.ok === true, 'save of the first version accepted (migrated)', JSON.stringify(r).slice(0, 80));
  }
  const hostile = S.parseImport(JSON.stringify({ kind: 'GDE-save', name: '<img src=x onerror=1>', save: save(1) }));
  ok(hostile.ok && !/[<>]/.test(hostile.name), 'imported name is cleaned');
  ok(S.exportSlot(new Mem(), 3).ok === false, 'export of an empty slot');
  ok(S.importErrorText('kapot') && S.importErrorText('vol') && S.stateText('kapot') && S.stateText('ok') === '', 'texts');
}
// thumbnails, copies, time words
{
  const ls = new Mem();
  S.writeSlot(ls, 1, save(5, { doel: { name: 'Martinitoren' }, story: { done: ['a', 'b', 'c'] } }));
  const sm = S.listSlots(ls)[0].summary;
  ok(sm.goal === 'Martinitoren' && sm.storyDone === 3, 'summary has goal and story steps');
  const jpg = 'data:image/jpeg;base64,' + 'A'.repeat(200);
  ok(!S.writeThumb(ls, 1, 'javascript:alert(1)') && !S.writeThumb(ls, 1, 'data:image/svg+xml;base64,AAAA') && S.readThumb(ls, 1) === '', 'only small image data urls are kept');
  ok(S.writeThumb(ls, 1, jpg) && S.readThumb(ls, 1) === jpg, 'thumbnail round trip');
  ok(!S.writeThumb(ls, 1, 'data:image/jpeg;base64,' + 'A'.repeat(90000)), 'thumbnail too big');
  ls.setItem(slotThumbKey(1), '<script>');
  ok(S.readThumb(ls, 1) === '', 'junk in the thumbnail key is ignored');
  S.writeThumb(ls, 1, jpg);
  const cp = S.copySlot(ls, 1);
  ok(cp.ok && cp.n === 2 && S.nameOf(ls, 2) === 'Opgeslagen spel 1 (kopie)' && S.readThumb(ls, 2) === jpg, 'copy: new slot, name, thumbnail');
  ok(S.readSlot(ls, 2).data.money === 5 && S.readSlot(ls, 1).data.money === 5, 'copy keeps the original');
  ok(!S.copySlot(ls, 5).ok, 'copy of an empty slot');
  const c3 = S.createSlot(ls, 'x', 6);
  ok(c3 === 6 && S.createSlot(ls, 'y', 1) === 3, 'createSlot takes the wanted free place, else the first free');
  S.deleteSlot(ls, 2);
  ok(S.readThumb(ls, 2) === '' && S.listSlots(ls).length === 1, 'delete removes the thumbnail');
  const eight = new Mem(); for (let i = 1; i <= LEGACY_SLOT_SCAN_MAX; i++) S.writeSlot(eight, i, save(i));
  const cp9 = S.copySlot(eight, 1);
  ok(cp9.ok && cp9.n === 9, 'copy beyond 8 slots allocates dynamic slot 9');
  const now = Date.UTC(2026, 6, 10, 12);
  ok(S.agoText(now - 5000, now) === 'zojuist' && S.agoText(now - 12 * 60000, now) === '12 min geleden' && S.agoText(now - 3 * 3600000, now) === '3 u geleden' && S.agoText(now - 30 * 3600000, now) === 'gisteren' && S.agoText(now - 5 * 86400000, now) === '5 dagen geleden' && S.agoText(now - 40 * 86400000, now) === '' && S.agoText(0, now) === '', 'agoText');
}
// #590: a slot read from its recovery copy says so and can be repaired; the pre-migration backup is
// written once per version, in half the room (the save object, not the raw text twice), and both the
// old and the new form are read back
{
  const ls = new Mem();
  S.writeSlot(ls, 1, save(1));
  S.writeSlot(ls, 1, save(2));
  ls.setItem(slotKey(1), '{"v":9,"money":');
  const r = S.readSlot(ls, 1);
  ok(r.state === 'hersteld' && r.data.money === 1, 'hersteld before repair');
  ok(S.repairSlot(ls, 1, r.data) && S.readSlot(ls, 1).state === 'ok' && S.readSlot(ls, 1).data.money === 1, 'repairSlot puts the recovered save back');
  ok(JSON.parse(ls.getItem(slotRecoveryKey(1))).money === 1, 'repair keeps the good recovery copy');

  const raw = JSON.stringify(save(7));
  ok(S.writeBackupOnce(ls, raw, 8, 1000), 'backup written');
  ok(!S.writeBackupOnce(ls, JSON.stringify(save(8)), 8, 2000), 'backup not written twice for the same version');
  ok(S.writeBackupOnce(ls, JSON.stringify(save(9)), 9, 2000), 'backup for a newer version');
  const b = S.readBackup(ls);
  ok(b && b.v === 9 && b.at === 2000 && JSON.parse(b.raw).money === 9, 'backup round trip', JSON.stringify(b && b.v));
  ok(!S.writeBackupOnce(ls, null, 9) && !S.writeBackupOnce(null, raw, 9), 'backup refuses junk storage');
  // a backup from the first form (the save as a double-encoded string) is still read
  ls.setItem(KEYS.saveBackup, JSON.stringify({ v: 7, at: 500, save: raw }));
  ok(JSON.parse(S.readBackup(ls).raw).money === 7, 'old double-encoded backup read');
  ls.setItem(KEYS.saveBackup, 'nonsense');
  ok(S.readBackup(ls) === null, 'unreadable backup is ignored');
  // the backup becomes a normal save in a free place, never over an existing one
  const target = new Mem();
  S.writeSlot(target, 1, save(3));
  ls.setItem(KEYS.saveBackup, JSON.stringify({ v: 8, at: 1000, save: JSON.parse(raw) }));
  const im = S.importAsNewSlot(target, S.readBackup(ls).raw);
  ok(im.ok && im.n === 2 && S.readSlot(target, 2).data.money === 7 && S.readSlot(target, 1).data.money === 3, 'backup restored as a new slot, over nothing');
}
// blocked storage never throws
{
  const blocked = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
  let threw = false;
  try { S.listSlots(blocked); S.readSlot(blocked, 1); S.writeSlot(blocked, 1, save(1)); S.activeSlot(blocked); S.createSlot(blocked, 'a'); S.deleteSlot(blocked, 1); } catch (e) { threw = true; console.log(e); }
  ok(!threw, 'blocked storage does not throw');
}
// bundled scoped keys: v2 export-import round trip, v1/bare compatibility, copySlot isolation, sanitization, quota rollback
{
  // v2 export-import round trip across all 19 SCOPED_KEYS (active slot and inactive slot)
  const a = new Mem();
  S.writeSlot(a, 1, save(100));
  S.renameSlot(a, 1, 'Actief');
  activateScope(a, 1, 1);
  for (const k of SCOPED_KEYS) a.setItem(KEYS[k], JSON.stringify({ src: 1, key: k }));
  S.writeSlot(a, 2, save(200));
  S.renameSlot(a, 2, 'Inactief');
  a.setItem(`gde-scope-2:${KEYS.boerderij}`, '{"graan":12}');
  a.setItem(`gde-scope-2:${KEYS.tuning}`, '{"auto":"golf"}');

  const ex1 = S.exportSlot(a, 1, new Date('2026-08-01T10:00:00Z'));
  ok(ex1.ok, 'v2 export active slot succeeds');
  const env1 = JSON.parse(ex1.text);
  ok(env1.v === 2 && SCOPED_KEYS.every((k) => env1.scope[k] === JSON.stringify({ src: 1, key: k })), 'v2 export bundles all 19 SCOPED_KEYS');

  const b = new Mem();
  S.writeSlot(b, 1, save(50));
  activateScope(b, 1, 1);
  b.setItem(KEYS.exploration, '{"eigen":1}');
  const im1 = S.importAsNewSlot(b, ex1.text);
  ok(im1.ok && im1.n === 2 && readOwner(b) === 1, 'v2 import keeps existing owner unchanged');
  ok(b.getItem(KEYS.exploration) === '{"eigen":1}', 'v2 import does not touch active work keys');
  const importedScope = readScope(b, 2);
  ok(SCOPED_KEYS.every((k) => importedScope[k] === JSON.stringify({ src: 1, key: k })), 'v2 import restores all 19 SCOPED_KEYS into new slot stash');
  activateScope(b, 2, 1);
  ok(SCOPED_KEYS.every((k) => b.getItem(KEYS[k]) === JSON.stringify({ src: 1, key: k })), 'activating imported slot loads all 19 SCOPED_KEYS');

  // inactive slot export-import round trip
  const ex2 = S.exportSlot(a, 2, new Date('2026-08-01T10:00:00Z'));
  const env2 = JSON.parse(ex2.text);
  ok(ex2.ok && env2.v === 2 && env2.scope.boerderij === '{"graan":12}' && env2.scope.tuning === '{"auto":"golf"}' && Object.keys(env2.scope).length === 2, 'v2 export of inactive slot reads only its stashed scope');
  const im2 = S.importAsNewSlot(b, ex2.text);
  ok(im2.ok && im2.n === 3 && readScope(b, 3).boerderij === '{"graan":12}' && readScope(b, 3).tuning === '{"auto":"golf"}', 'v2 import of inactive slot restores its stashed scope');

  // v1 envelope (without scope) and bare save import compatibility
  const c = new Mem();
  S.writeSlot(c, 1, save(10));
  activateScope(c, 1, 1);
  c.setItem(KEYS.bezit, '{"huis":1}');
  c.setItem(`gde-scope-2:${KEYS.bezit}`, '{"stale":9}');
  const v1Text = JSON.stringify({ kind: S.FILE_KIND, v: 1, name: 'V1Save', save: save(15) });
  const pV1 = S.parseImport(v1Text);
  ok(pV1.ok && Object.keys(pV1.scope).length === 0, 'v1 envelope parses with empty scope');
  const imV1 = S.importAsNewSlot(c, v1Text);
  ok(imV1.ok && imV1.n === 2 && readOwner(c) === 1 && c.getItem(KEYS.bezit) === '{"huis":1}' && Object.keys(readScope(c, 2)).length === 0, 'v1 import succeeds and clears stale stash');
  const pBare = S.parseImport(JSON.stringify(save(16)));
  ok(pBare.ok && Object.keys(pBare.scope).length === 0, 'bare save parses with empty scope');
  const imBare = S.importAsNewSlot(c, JSON.stringify(save(16)));
  ok(imBare.ok && imBare.n === 3 && Object.keys(readScope(c, 3)).length === 0, 'bare save imports cleanly');

  // unknown-key and non-string-value stripping in parseImport
  const hostileScopeText = JSON.stringify({
    kind: S.FILE_KIND,
    v: 2,
    name: 'Hostile',
    save: save(25),
    scope: {
      exploration: '{"ok":true}',
      settings: '{"evil":1}',
      save: '{"overwrite":1}',
      evilKey: 'bad',
      boerderij: 42,
      bezit: null,
      tuning: { x: 1 },
      dieren: ['koe'],
      help: true,
    },
  });
  const pHostile = S.parseImport(hostileScopeText);
  ok(pHostile.ok && Object.keys(pHostile.scope).length === 1 && pHostile.scope.exploration === '{"ok":true}', 'parseImport strips unknown keys and non-string values from scope');
  const d = new Mem();
  const imHostile = S.importAsNewSlot(d, hostileScopeText);
  ok(imHostile.ok && d.getItem(KEYS.settings) === null && d.getItem(`gde-scope-${imHostile.n}:${KEYS.settings}`) === null && d.getItem(`gde-scope-${imHostile.n}:evilKey`) === null, 'importAsNewSlot never writes stripped keys');

  // copySlot isolation (active and inactive slots)
  const cpMem = new Mem();
  S.writeSlot(cpMem, 1, save(300));
  activateScope(cpMem, 1, 1);
  for (const k of SCOPED_KEYS) cpMem.setItem(KEYS[k], JSON.stringify({ v: 1, k }));
  const cp1 = S.copySlot(cpMem, 1);
  ok(cp1.ok && cp1.n === 2 && readOwner(cpMem) === 1, 'copySlot of active slot keeps readOwner unchanged');
  ok(SCOPED_KEYS.every((k) => readScope(cpMem, 2)[k] === JSON.stringify({ v: 1, k })), 'copySlot copies all 19 SCOPED_KEYS');
  cpMem.setItem(KEYS.boerderij, '{"mutated":true}');
  ok(readScope(cpMem, 2).boerderij === JSON.stringify({ v: 1, k: 'boerderij' }), 'copySlot isolates copied slot from later mutations on active slot');
  const cp2 = S.copySlot(cpMem, 2);
  ok(cp2.ok && cp2.n === 3 && readOwner(cpMem) === 1 && readScope(cpMem, 3).boerderij === JSON.stringify({ v: 1, k: 'boerderij' }), 'copySlot of inactive slot copies its stashed scope');
  activateScope(cpMem, 2, 1);
  ok(cpMem.getItem(KEYS.boerderij) === JSON.stringify({ v: 1, k: 'boerderij' }), 'activating copied slot restores snapshot from copy time');

  // quota failure rollback in importAsNewSlot
  {
    const q = new Mem();
    S.writeSlot(q, 1, save(10));
    activateScope(q, 1, 1);
    q.setItem(KEYS.exploration, '{"orig":1}');
    const origSet = q.setItem.bind(q);
    let scopeWrites = 0;
    q.setItem = (k, v) => {
      if (k.startsWith('gde-scope-2:')) {
        scopeWrites++;
        if (scopeWrites === 2) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; }
      }
      origSet(k, v);
    };
    const r = S.importAsNewSlot(q, ex1.text);
    ok(!r.ok && r.why === 'opslaan', 'importAsNewSlot returns opslaan on scope quota failure');
    ok(q.getItem(slotKey(2)) === null && q.getItem(slotRecoveryKey(2)) === null, 'importAsNewSlot removes new slot key on scope quota failure');
    ok(SCOPED_KEYS.every((k) => q.getItem(`gde-scope-2:${KEYS[k]}`) === null), 'importAsNewSlot removes partial stash keys on quota failure');
    ok(S.listSlots(q).length === 1 && readOwner(q) === 1 && q.getItem(KEYS.exploration) === '{"orig":1}', 'importAsNewSlot rollback leaves existing slot and owner intact');
  }

  // quota failure rollback in copySlot
  {
    const q = new Mem();
    S.writeSlot(q, 1, save(10));
    activateScope(q, 1, 1);
    q.setItem(KEYS.achievements, '{"a":1}');
    q.setItem(KEYS.exploration, '{"e":2}');
    const origSet = q.setItem.bind(q);
    let scopeWrites = 0;
    q.setItem = (k, v) => {
      if (k.startsWith('gde-scope-2:')) {
        scopeWrites++;
        if (scopeWrites === 2) { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; }
      }
      origSet(k, v);
    };
    const r = S.copySlot(q, 1);
    ok(!r.ok && r.why === 'opslaan', 'copySlot returns opslaan on scope quota failure');
    ok(q.getItem(slotKey(2)) === null && q.getItem(slotRecoveryKey(2)) === null, 'copySlot removes new slot key on scope quota failure');
    ok(SCOPED_KEYS.every((k) => q.getItem(`gde-scope-2:${KEYS[k]}`) === null), 'copySlot removes partial stash keys on quota failure');
    ok(S.listSlots(q).length === 1 && readOwner(q) === 1 && q.getItem(KEYS.exploration) === '{"e":2}', 'copySlot rollback leaves original slot and owner intact');
  }
}
// een lege plek die nog eigenaar van de werksleutels is (boot van een nieuw spel zonder save): import en kopie erven niets en verliezen niets
{
  const bron = new Mem();
  S.writeSlot(bron, 1, save(5));
  activateScope(bron, 1, 1);
  bron.setItem(KEYS.boerderij, '{"uit":"bestand"}');
  const tekst = S.exportSlot(bron, 1).text;
  const vers = new Mem();
  activateScope(vers, 1, 1);
  vers.setItem(KEYS.boerderij, '{"uit":"leeg spel"}');
  const im = S.importAsNewSlot(vers, tekst);
  activateScope(vers, im.n, 0);
  ok(im.ok && im.n === 1 && vers.getItem(KEYS.boerderij) === '{"uit":"bestand"}', 'import in een lege eigen plek laadt de voortgang uit het bestand');

  const cp = new Mem();
  S.writeSlot(cp, 1, save(6));
  activateScope(cp, 2, 0);
  cp.setItem(KEYS.boerderij, '{"uit":"leeg spel"}');
  cp.setItem(`gde-scope-1:${KEYS.boerderij}`, '{"uit":"plek 1"}');
  const k = S.copySlot(cp, 1);
  activateScope(cp, k.n, 0);
  ok(k.ok && k.n === 2 && cp.getItem(KEYS.boerderij) === '{"uit":"plek 1"}', 'kopie naar een lege eigen plek krijgt de voortgang van de bron');
}
console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
