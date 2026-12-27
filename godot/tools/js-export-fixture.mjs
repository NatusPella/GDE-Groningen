// Bouwt tests/Gde.Tests/fixtures/js-export-alles.json met de echte exportcode van de JavaScript-game op een
// nagebootste localStorage.  node godot/tools/js-export-fixture.mjs <pad naar game/js van een checkout met exportalles.js>
// De inhoud (namen, bedragen) is verzonnen.
import { writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';

const js = resolve(process.argv[2] || 'game/js');
const laad = (f) => import(pathToFileURL(join(js, f)).href);
const { KEYS, slotKey } = await laad('storagekeys.js');
const S = await laad('saveslots.js');
const { activateScope } = await laad('savescope.js');
const { makeSaveStore, memoryBackend } = await laad('savestore.js');
const { exportAll } = await laad('exportalles.js');
const { SAVE_VERSION } = await laad('savemigrate.js');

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
const save = (money, savedAt, spelId) => ({
  v: SAVE_VERSION,
  arc: 'nieuw',
  spelId,
  savedAt,
  money,
  speeltijd: 3725,
  health: 80,
  character: 'tammo',
  pos: { x: 120, y: -40 },
  missions: { index: 1, completed: [0], seen: [0] },
  story: { v: 2, done: ['M00'], skipped: [], flags: [] },
});

const ls = new Mem();
S.writeSlot(ls, 1, save(100, 1800000000000, 'sp-proefeen'));
S.writeSlot(ls, 3, save(300, 1800000300000, 'sp-proefdrie'));
S.writeSlot(ls, 12, save(1200, 1800000100000, 'sp-proeftwaalf'));
S.writeSlot(ls, 12, save(1201, 1800000200000, 'sp-proeftwaalf'));
ls.setItem(slotKey(12), '{"v":11,"money":'); // afgebroken: de herstelkopie telt
ls.setItem(slotKey(5), 'rommel');
S.renameSlot(ls, 1, 'Zomerrit');
S.setActive(ls, 3);
activateScope(ls, 3, 3);
ls.setItem(KEYS.achievements, JSON.stringify({ v: 1, unlocked: { eerste: 1700000000000 } }));
ls.setItem(`gde-scope-1:${KEYS.boerderij}`, '{"graan":12}');
ls.setItem(
  KEYS.settings,
  JSON.stringify({
    v: 13,
    masterVolume: 0.5,
    fov: 80,
    hudMode: 'alles',
    quality: 'laag',
    liveBussen: false,
    liveTreinen: true,
    subtitleBox: true,
    subtitleVlak: 'zacht',
    ruzie: 'uit',
  }),
);
ls.setItem('gde-muted', '1');
ls.setItem('gte-muted', '0');
ls.setItem('gde-onbekend-later', 'blijft woordelijk');
ls.setItem(KEYS.coopSession, JSON.stringify({ v: 1, laatsteCode: 'ABCDE-FGHJK' }));

const store = makeSaveStore(memoryBackend());
const bewaar = (spelId, money, at) => ({
  spelId,
  spelNaam: 'Zomerrit',
  at,
  speeltijd: 60,
  text: JSON.stringify(save(money, at, spelId)),
});
await store.eigenOpslaan({ ...bewaar('sp-proefeen', 55, 1799999000000), naam: 'Voor de missie' });
await store.snelOpslaan(bewaar('sp-proefeen', 66, 1799999500000));
await store.autoPunt(bewaar('sp-proefeen', 77, 1799999900000));
const backend = {
  all: async () => {
    const l = await store.lijst('sp-proefeen');
    return [...l.auto, ...l.eigen, l.snel].filter(Boolean);
  },
  getText: async (id) => (await store.haal(id))?.text ?? null,
};

const r = await exportAll({
  ls,
  slotStorage: ls,
  slotBackend: null,
  saveBackend: backend,
  unavailable: false,
  now: new Date('2026-12-27T10:00:00Z'),
});
if (!r.ok) throw new Error(r.why);
const uit = new URL('../tests/Gde.Tests/fixtures/', import.meta.url);
mkdirSync(uit, { recursive: true });
writeFileSync(new URL('js-export-alles.json', uit), r.text);
console.log(
  `js-export-alles.json: ${r.slots} plekken, ${r.bewaard} bewaard, overgeslagen ${r.skipped.map((s) => s.key).join(', ')}`,
);
