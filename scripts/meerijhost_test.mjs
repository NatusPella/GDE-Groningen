// Samen spelen (#1565): de opener rijdt als passagier mee in het voertuig van een gast (meerijhost.js), en een gast rijdt in de eigen
// voertuigen van de opener (coopbestuur.js haak deelt). Met de echte modules; alleen de voertuigfysica is nep.
import assert from 'node:assert/strict';
import * as M from '../game/js/meerijhost.js';
import * as B from '../game/js/coopbestuur.js';
import * as N from '../game/js/coopnet.js';
import { meerijCamVoertuig } from '../game/js/multiplayermeerijcam.js';
import { rechtVan, zetDeelRecht, nieuweDeelStaat } from '../game/js/coopbezit.js';

let n = 0;
const t = (naam, f) => { f(); n++; };
const toets = (...k) => ({ wasPressed: (x) => k.includes(x) });
const auto = (extra = {}) => ({ id: 5, x: 2, y: 0, angle: 0, speed: 0, halfLen: 2.2, halfWid: 1, model: { len: 4.4 }, ...extra });
const wereld = (v) => {
  const w = {
    player: { x: 2, y: 2, angle: 0, gz: 0, character: 'tammo' }, coopRole: 'host', coop: { local: false }, vehicles: [v], pedestrians: [], time: 0, money: 0, wanted: 0,
    coopFigures: { 1: { slot: 1, x: 2, y: -1.5, gz: 0, angle: 0, char: 'rik', input: { mx: 0, my: 0, buttons: 0 } } },
    messages: [], addMessage(m) { this.messages.push(m); }, coopMeld() {},
  };
  return w;
};
B.zetBestuurHaken({
  vind: (x, y, lijst) => lijst[0] || null, vindProp: null, misdaad: null, droog: null, los: () => ({}),
  enter(l, v) { v.driver = 'player'; l.inVehicle = v; }, exit(l) { l.inVehicle.driver = null; l.inVehicle = null; }, drive() {},
});

t('de opener stapt als passagier in bij een rijdende gast, gaat mee en stapt weer uit', () => {
  const v = auto(), w = wereld(v), p = w.player;
  assert.equal(M.meerijStap(w, p), false, 'niemand rijdt: de gewone E gaat verder');
  assert.equal(B.bestuurGebruik(w, 1).gedaan, true);
  assert.equal(M.meerijStap(w, p), true);
  assert.equal(p.inVeh, v); assert.equal(p.inVehicle, undefined, 'hij bestuurt niets'); assert.equal(p.stoel, 2);
  const rec = N.spelerRecord(w, p, 0);
  assert.equal(rec.inVeh, true); assert.equal(rec.driver, false); assert.equal(rec.seat, 2, 'de gasten tekenen hem op zijn stoel');
  assert.equal(N.spelerRecord(w, w.coopFigures[1], 1).driver, true);
  assert.equal(meerijCamVoertuig(w), v, 'zijn camera volgt de auto');
  v.x = 40; v.speed = 12;
  assert.equal(M.meerijTik(w, p, toets()), true); assert.equal(p.x, 40);
  assert.equal(M.meerijTik(w, p, toets('e')), true); assert.equal(p.inVeh, v, 'rijdend stap je niet uit');
  v.speed = 0;
  assert.equal(M.meerijTik(w, p, toets('e')), true); assert.equal(p.inVeh, null);
  assert.ok(Math.hypot(p.x - 40, p.y) > 1.5, 'naast de auto, niet erin'); assert.equal(meerijCamVoertuig(w), null);
});

t('de gast valt weg: de opener zit in een stilstaande auto; verplaatst of wrak: eruit', () => {
  const v = auto(), w = wereld(v), p = w.player;
  B.bestuurGebruik(w, 1); M.meerijStap(w, p);
  B.bestuurLos(w, 1);
  assert.equal(M.meerijTik(w, p, toets()), true, 'hij blijft zitten tot hij E drukt');
  p.x = 500; // snelreizen of opstaan zette hem ergens anders
  assert.equal(M.meerijTik(w, p, toets()), false); assert.equal(p.inVeh, null); assert.equal(p.x, 500);
  p.x = 2; p.y = 2; B.bestuurGebruik(w, 1); w.time = 10; M.meerijStap(w, p);
  v.wrecked = true;
  assert.equal(M.meerijTik(w, p, toets()), false); assert.equal(p.inVeh, null);
});

t('vol is vol: de opener telt mee als meerijder', () => {
  const v = auto(), w = wereld(v), p = w.player;
  B.bestuurGebruik(w, 1);
  for (const s of [2, 3, 4]) w.coopFigures[s] = { slot: s, inVeh: v, stoel: s };
  assert.equal(M.meerijStap(w, p), false, 'drie meerijders in een auto');
  delete w.coopFigures[4]; assert.equal(M.meerijStap(w, p), true); assert.equal(p.stoel, 4);
  w.coopFigures[5] = { slot: 5, x: 3, y: 0, gz: 0 };
  assert.equal(N.meerijdenVoorgaat(w, 5), false, 'de opener bezet de laatste plek');
});

t('een gast rijdt in de eigen auto van de opener zolang die hem deelt', () => {
  const staat = nieuweDeelStaat();
  B.zetBestuurHaken({ deelt: () => rechtVan(staat, 'hero') !== 'ik' });
  const v = auto({ isHeroCar: true, homeStored: true }), w = wereld(v);
  assert.equal(B.weigerReden(v, 1), null);
  assert.equal(B.bestuurGebruik(w, 1).gedaan, true); assert.equal(v.coopBestuurder, 1); assert.equal(v.homeStored, false);
  B.bestuurLos(w, 1);
  zetDeelRecht(staat, 'hero', 'ik');
  assert.equal(B.weigerReden(v, 1), 'gedeeld');
  const gezegd = []; w.coopMeld = (s, m) => gezegd.push(m); w.time = 20;
  B.bestuurGebruik(w, 1);
  assert.equal(v.driver, null); assert.ok(gezegd.includes(B.BESTUUR_TEKST.gedeeld), JSON.stringify(gezegd));
  assert.equal(B.weigerReden(auto({ playerOwned: true, storyCar: true }), 1), 'niet', 'een verhaalauto blijft dicht');
  B.zetBestuurHaken({ deelt: null });
});

t('ook de opener als meerijder vraagt en krijgt het stuur (Y), en kan het daarna teruggeven', () => {
  const v = auto(), w = wereld(v), p = w.player, gezegd = [];
  w.coopMeld = (s, m) => gezegd.push([s, m]);
  B.bestuurGebruik(w, 1); M.meerijStap(w, p);
  w.coopNet = { role: 'host' };
  assert.equal(N.wielGebaar(w), true, 'Y als passagier: een vraag aan de bestuurder');
  assert.ok(gezegd.some(([s, m]) => s === 1 && /vraagt om het stuur/.test(m)), JSON.stringify(gezegd));
  assert.equal(B.stuurGebaar(w, 1), true, 'de gast geeft het met Y');
  assert.equal(p.inVehicle, v); assert.equal(p.inVeh, null); assert.equal(v.driver, 'player'); assert.equal(v.coopBestuurder, null);
  assert.equal(w.coopFigures[1].inVeh, v); assert.equal(w.coopFigures[1].coopBestuurt, false); assert.equal(Object.keys(w.coopRijders).length, 0);
  assert.equal(M.meerijTik(w, p, toets()), false, 'hij rijdt nu zelf');
});

t('een gast die rijdt geeft het stuur aan de opener, ook als die de enige meerijder is', () => {
  const v = auto(), w = wereld(v), p = w.player;
  B.bestuurGebruik(w, 1); M.meerijStap(w, p);
  assert.equal(B.stuurGebaar(w, 1), true);
  assert.equal(p.inVehicle, v);
});

console.log(`meerijhost_test: ${n} groepen ok`);
