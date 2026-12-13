// Scouting (#1374 V5): scripts/voetbal_scout_test.mjs. Puur plus de live-laag.
import assert from 'node:assert/strict';
import PARKDATA from '../game/js/voetbalparkendata.js';
import { makeParkIndex } from '../game/js/voetbalparken.js';
import * as C from '../game/js/voetbalcarriere.js';
import * as V from '../game/js/voetbalcarrierelive.js';
import * as SC from '../game/js/voetbalscout.js';
import * as T from '../game/js/voetbaltransfers.js';

let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };
const index = makeParkIndex(PARKDATA);
const metMarkt = () => { const c = C.createCareer({ char: 'anita', index }); return { ...c, market: { ...c.market, pool: T.freeAgents(C.WORLD_SEED, c.seasonNr, 8) } }; };

t('zonder scouting is niets bekend; de tip wijst het hoogste plafond aan en kan een keer per seizoen', () => {
  const c = metMarkt();
  const tip = SC.freeTip(c);
  assert.ok(tip); assert.equal(SC.isScouted(c, tip.id), false);
  assert.ok(c.market.pool.every((p) => (p.pot | 0) <= (tip.pot | 0)), 'het hoogste plafond');
  const r = SC.scout(c, tip.id, { free: true });
  assert.ok(r.ok && r.cost === 0 && SC.isScouted(r.career, tip.id));
  assert.equal(SC.freeTip(r.career), null, 'de tip van dit seizoen is op');
  const tweede = c.market.pool.find((p) => p.id !== tip.id);
  assert.equal(SC.scout(r.career, tweede.id, { free: true }).ok, false);
  const betaald = SC.scout(r.career, tweede.id);
  assert.ok(betaald.ok && betaald.cost === SC.SCOUT_COST);
});
t('het rapport noemt rating, plafond en talenten in gewone woorden; een onbekende of al gescoute speler kan niet', () => {
  const c = metMarkt(); const p = c.market.pool[0];
  const r = SC.scout(c, p.id);
  assert.ok(r.report.plafond >= r.report.rating && typeof r.report.zin === 'string' && Array.isArray(r.report.talenten));
  assert.equal(SC.scout(c, 'bestaatniet').ok, false);
  assert.equal(SC.scout(r.career, p.id).ok, false);
  assert.match(SC.marketHint(c, p), /nog niet gescout/); assert.match(SC.marketHint(r.career, p), /plafond \d+/);
});
t('de opslag bewaart de scouting, schoont rommel op en begrenst het aantal', () => {
  let c = metMarkt();
  for (const p of c.market.pool) c = SC.scout(c, p.id).career;
  const back = C.normalize(C.serialize(c));
  assert.deepEqual(Object.keys(back.scouted).sort(), Object.keys(c.scouted).sort());
  const raw = JSON.parse(C.serialize(c));
  raw.scouted = { ok1: 1, '<img>': 2, x: 'fout', y: -3, z: 5000 };
  assert.deepEqual(C.normalize(raw).scouted, { ok1: 1 });
  raw.scouted = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`s${i}`, i % 9]));
  assert.ok(Object.keys(C.normalize(raw).scouted).length <= SC.MAX_SCOUTED);
  assert.deepEqual(C.normalize(JSON.parse(C.serialize(metMarkt()))).scouted, {}, 'een oude save zonder scouting werkt');
});
t('live: de tip is gratis, een tweede scouting kost geld en zonder geld gebeurt er niets', () => {
  const mem = new Map(); V.useStorage({ getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v) });
  V.useParkData(PARKDATA);
  V.replaceCareer(metMarkt());
  const w = { money: 1000, addMessage() {} };
  const tip = SC.freeTip(V.getCareer());
  assert.ok(V.scoutPlayer(w, tip.id).ok); assert.equal(w.money, 1000, 'de tip kost niets');
  const ander = V.getCareer().market.pool.find((p) => p.id !== tip.id);
  const arm = { money: 10, addMessage() {} };
  assert.equal(V.scoutPlayer(arm, ander.id).ok, false); assert.equal(arm.money, 10);
  assert.equal(SC.isScouted(V.getCareer(), ander.id), false);
  assert.ok(V.scoutPlayer(w, ander.id).ok); assert.equal(w.money, 1000 - SC.SCOUT_COST);
  V.useStorage(null);
});
console.log(`voetbal_scout_test ok (${n} groepen)`);
