// golf3-p27: een autosave doet minder localStorage-werk. node scripts/autosave_aanroepen_test.mjs
// Telt de aanroepen van een nepopslag per schrijfactie: het volle pad (handmatig) tegen het lichte pad (autosave).
import { slotKey, slotRecoveryKey } from '../game/js/storagekeys.js';
import { SAVE_VERSION } from '../game/js/savemigrate.js';
import { ARC_ID } from '../game/js/storyarc.js';
import * as S from '../game/js/saveslots.js';
let n = 0, fails = 0;
const ok = (c, m, i = '') => { n++; if (!c) { fails++; console.log('FAIL', m, i); } };
class Mem {
  constructor() { this.m = new Map(); this.get = 0; this.set = 0; }
  getItem(k) { this.get++; return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.set++; this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
  reset() { this.get = 0; this.set = 0; }
}
const save = (money) => JSON.stringify({ v: SAVE_VERSION, arc: ARC_ID, savedAt: 1000 + money, money, speeltijd: 100, missions: { index: 1, completed: [0], seen: [0] }, character: 'tammo' });

// volledig pad (handmatig): leest de vorige tekst, schrijft de herstelkopie en leest terug
const vol = new Mem();
S.writeSlotRaw(vol, 1, save(1)); S.writeSlotRaw(vol, 1, save(2));
vol.reset(); S.writeSlotRaw(vol, 1, save(3));
const volGet = vol.get, volSet = vol.set;
ok(volGet >= 2 && volSet === 2, 'volledig pad: lezen en twee schrijfacties', `get ${volGet}, set ${volSet}`);

// licht pad (autosave): na de eerste save geen leesbeurt en geen herstelkopie per save
const licht = new Mem();
ok(S.writeSlotRaw(licht, 2, save(1), { light: true }), 'eerste lichte save');
ok(JSON.parse(licht.getItem(slotKey(2))).money === 1, 'de eerste lichte save staat er');
let sumGet = 0, sumSet = 0;
const rondes = 20;
for (let i = 2; i < 2 + rondes; i++) {
  licht.reset();
  ok(S.writeSlotRaw(licht, 2, save(i), { light: true }), 'lichte save ' + i);
  sumGet += licht.get; sumSet += licht.set;
}
ok(sumSet <= rondes + 2, 'licht pad: hoogstens één schrijfactie per save (plus een enkele herstelkopie)', `set ${sumSet} in ${rondes} saves`);
ok(sumGet <= rondes / 5 + 2, 'licht pad: de teruglezing hoogstens elke vijfde save', `get ${sumGet} in ${rondes} saves`);
console.log(`meting: volledig pad get ${volGet} / set ${volSet} per save; licht pad gemiddeld get ${(sumGet / rondes).toFixed(2)} / set ${(sumSet / rondes).toFixed(2)} per save`);
ok(JSON.parse(licht.getItem(slotKey(2))).money === 1 + rondes, 'de laatste tekst staat er');
ok(licht.getItem(slotRecoveryKey(2)) != null, 'er is wel een herstelkopie van de eerste vorige save');
// een afgebroken schrijfactie wordt nog steeds gezien als de teruglezing aan de beurt is
const torn = new Mem();
S.writeSlotRaw(torn, 3, save(1), { light: true });
let kapot = false; const origSet = torn.setItem.bind(torn);
torn.setItem = (k, v) => { if (k === slotKey(3) && !kapot) { kapot = true; origSet(k, v.slice(0, 5)); return; } origSet(k, v); };
for (let i = 2; i < 8; i++) S.writeSlotRaw(torn, 3, save(i), { light: true });
ok(kapot && JSON.parse(torn.getItem(slotKey(3))).money === 7, 'een afgebroken autosave herstelt zich bij de volgende', torn.getItem(slotKey(3)).slice(0, 30));
// mislukte schrijfactie (vol): oude tekst blijft
const vol2 = new Mem(); S.writeSlotRaw(vol2, 4, save(1), { light: true });
const os = vol2.setItem.bind(vol2); vol2.setItem = (k, v) => { if (v.length > 50) throw new Error('quota'); os(k, v); };
ok(S.writeSlotRaw(vol2, 4, save(2), { light: true }) === false, 'te grote lichte save mislukt netjes');
console.log(`autosave_aanroepen_test: ${n - fails}/${n}`);
process.exit(fails ? 1 : 0);
