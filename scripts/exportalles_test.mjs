// Alles exporteren:  node scripts/exportalles_test.mjs
// Raakt nooit echte opslag: alles in het geheugen.
import { KEYS, slotKey, slotThumbKey } from '../game/js/storagekeys.js';
import { SAVE_VERSION } from '../game/js/savemigrate.js';
import { ARC_ID } from '../game/js/storyarc.js';
import * as S from '../game/js/saveslots.js';
import { activateScope } from '../game/js/savescope.js';
import { memoryBackend } from '../game/js/savestore.js';
import { getSlotIdbBackend } from '../game/js/savestoreidb.js';
import { exportAll, exportAllMessage } from '../game/js/exportalles.js';

let n = 0,
  fails = 0;
const ok = (c, name, info = '') => {
  n++;
  if (!c) {
    fails++;
    console.log(`FAIL ${name}${info ? ' (' + info + ')' : ''}`);
  }
};

class Mem {
  constructor() {
    this.m = new Map();
  }
  getItem(k) {
    return this.m.has(k) ? this.m.get(k) : null;
  }
  setItem(k, v) {
    this.m.set(k, String(v));
  }
  removeItem(k) {
    this.m.delete(k);
  }
  key(i) {
    return [...this.m.keys()][i] ?? null;
  }
  get length() {
    return this.m.size;
  }
}
const save = (money) => ({
  v: SAVE_VERSION,
  arc: ARC_ID,
  savedAt: 1000 + money,
  money,
  speeltijd: 60,
  missions: { index: 0, completed: [], seen: [] },
  character: 'tammo',
});
const now = new Date('2026-12-27T10:00:00Z');

const ls = new Mem();
S.writeSlot(ls, 1, save(10));
S.writeSlot(ls, 1, save(11));
S.writeSlot(ls, 12, save(12));
S.renameSlot(ls, 12, 'Proefrit');
activateScope(ls, 1, 1);
ls.setItem(KEYS.boerderij, '{"graan":1}');
ls.setItem(`gde-scope-12:${KEYS.boerderij}`, '{"graan":12}');
ls.setItem(slotThumbKey(1), 'data:image/jpeg;base64,' + 'A'.repeat(80));
ls.setItem(KEYS.settings, '{"v":1,"fov":70}');
ls.setItem('gte-muted', '1');
ls.setItem('gde-dev:gde-muted', '0');
ls.setItem(KEYS.coopSession, '{"v":1,"laatsteCode":"ABCDE-FGHJK"}');
ls.setItem('gde-dev:' + KEYS.coopSession, '{"v":1,"laatsteCode":"ABCDE-FGHJK"}');
ls.setItem(KEYS.errorLog, '[{"msg":"verbinding met 203.0.113.7 mislukt"}]');
ls.setItem('vreemd-van-een-ander', 'x');
const saves = memoryBackend();
await saves.put({ id: 'eigen-1', spelId: 'sp-abcd', soort: 'eigen', naam: 'Vismarkt' }, JSON.stringify(save(99)));

const r = await exportAll({ ls, slotStorage: ls, slotBackend: null, saveBackend: saves, unavailable: false, now });
ok(r.ok && r.filename === 'gde-alles-2026-12-27.json', 'export lukt');
const d = JSON.parse(r.text);
ok(d.kind === 'GDE-alles' && d.v === 1 && d.exportedAt === now.toISOString(), 'envelop met versie');
ok(
  d.slots.map((s) => s.n).join() === '1,12' && d.slots[1].name === 'Proefrit' && d.slots[1].active === false,
  'alle plekken',
);
ok(
  d.slots[0].save === ls.getItem(slotKey(1)) &&
    JSON.parse(d.slots[0].recovery).money === 10 &&
    d.slots[0].thumb.startsWith('data:'),
  'save, herstelkopie en plaatje letterlijk',
);
ok(d.slots[0].scope.boerderij === '{"graan":1}' && d.slots[1].scope.boerderij === '{"graan":12}', 'voortgang per plek');
ok(
  d.localStorage[KEYS.settings] === '{"v":1,"fov":70}' &&
    d.localStorage['gte-muted'] === '1' &&
    d.localStorage['gde-dev:gde-muted'] === '0',
  'sleutels letterlijk',
);
ok(!('vreemd-van-een-ander' in d.localStorage), 'alleen eigen sleutels');
ok(!r.text.includes('ABCDE-FGHJK') && !r.text.includes('203.0.113.7'), 'geen sessiecode en geen IP-adres');
ok(
  d.overgeslagen
    .map((s) => s.key)
    .sort()
    .join() === ['gde-coop-sessie', 'gde-dev:gde-coop-sessie', KEYS.errorLog].sort().join(),
  'overgeslagen sleutels worden genoemd',
  JSON.stringify(d.overgeslagen),
);
ok(
  d.indexedDB[KEYS.saveStore].meta.length === 1 &&
    JSON.parse(d.indexedDB[KEYS.saveStore].tekst['eigen-1']).money === 99 &&
    r.bewaard === 1,
  'bewaarde saves',
);
ok(exportAllMessage(r, r.filename).includes('IP-adres'), 'melding noemt wat ontbreekt');

// IndexedDB-modus: de plekken komen uit de slot-opslag, niet uit de oude localStorage-kopie
{
  const oud = new Mem();
  S.writeSlot(oud, 1, save(1));
  const actief = new Mem();
  S.writeSlot(actief, 1, save(2));
  S.writeSlot(actief, 30, save(30));
  const be = getSlotIdbBackend._test.memorySlotBackend();
  await be.put('slots', '30', actief.getItem(slotKey(30)));
  const x = await exportAll({
    ls: oud,
    slotStorage: actief,
    slotBackend: be,
    saveBackend: null,
    unavailable: false,
    now,
  });
  const e = JSON.parse(x.text);
  ok(
    e.slots.map((s) => s.n).join() === '1,30' && JSON.parse(e.slots[0].save).money === 2,
    'plekken uit de actieve opslag',
  );
  ok(JSON.parse(e.localStorage[slotKey(1)]).money === 1, 'de oude kopie gaat letterlijk mee');
  ok(e.indexedDB[KEYS.slotStore].slots['30'] === actief.getItem(slotKey(30)), 'slot-database letterlijk');
}
{
  const stuk = {
    all: async () => {
      throw new Error('geblokkeerd');
    },
  };
  const x = await exportAll({ ls, slotStorage: ls, slotBackend: null, saveBackend: stuk, unavailable: false, now });
  ok(x.ok && x.missing[0] === KEYS.saveStore, 'onleesbare database wordt gemeld');
  const u = await exportAll({ ls, slotStorage: ls, slotBackend: null, saveBackend: null, unavailable: true, now });
  ok(!u.ok && u.why === 'niet-beschikbaar', 'geen export als de opslag weg is');
}
// het filter op IP-adressen: wat er wel en niet in het bestand komt
{
  const exported = async (key, value) => {
    const mem = new Mem();
    mem.setItem(key, value);
    const x = await exportAll({
      ls: mem,
      slotStorage: mem,
      slotBackend: null,
      saveBackend: null,
      unavailable: false,
      now,
    });
    return JSON.parse(x.text).localStorage[key] === value;
  };
  ok(
    (await exported(KEYS.save, '{"naam":"10.1.2.3"}')) &&
      (await exported(KEYS.hitchLog, 'Chrome/140.0.0.0 op 127.0.0.1 om 12:34:56')),
    'saves en versienummers blijven',
  );
  ok(
    !(await exported(KEYS.errorLog, 'GDE2-192.168.1.2:5000-ABC')) &&
      !(await exported(KEYS.errorLog, 'fe80:0:0:0:1:2:3:4')),
    'directe code en IPv6',
  );
}

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
