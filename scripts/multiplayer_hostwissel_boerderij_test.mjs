// Samen spelen: de boerderij in de momentopname bij een hostwissel (#1474, #1476). Naast de trekker (multiplayer_hostwissel_trekker_test.mjs) gaat nu ook de
// stand van de rig mee: welk werktuig aan welke trekker hangt, aftakas, hef, lading en waar losse werktuigen staan. De nieuwe host zet het terug voor wat van
// zijn eigen boerderij is; van een ander (bezit per speler, #429) blijft het weg en er ontstaat nooit iets uit niets. Pure kant, zonder beeld of netwerk.
//   node scripts/multiplayer_hostwissel_boerderij_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
const PC = await import('../game/js/percelen.js');
const Live = await import('../game/js/boerderijlive.js');
const WW = await import('../game/js/boerderijwereld.js');
const H = await import('../game/js/coophostwisselwereld.js');
const HW = await import('../game/js/coophostwisselnet.js');
const C = await import('../game/js/coophostwissel.js');
const { wgsToWorld } = await import('../game/js/rdnew.js');
document.body = document.createElement('div');

let n = 0, fails = 0;
const t = async (naam, f) => { n++; try { await f(); } catch (e) { fails++; console.log('FAIL', naam, '\n  ', String(e.stack || e.message).split('\n').slice(0, 3).join('\n  ')); } };
const nepOpslag = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
const [ex, ey] = wgsToWorld(PC.erfDef(PC.START_ERF).lat, PC.erfDef(PC.START_ERF).lon);
const map = { groundHeightAt: () => 0, buildingsNear: () => [], nearestRoadPoint: (x, y) => ({ x, y, road: { pts: [[x, y], [x + 1, y]] } }), spawnZ: () => 0, surfaceAt: () => ({ z: 0 }) };
const tik = (w, s = 1, dt = 0.1) => { for (let i = 0; i < s / dt; i++) { w.time += dt; WW.updateBoerderijWereld(dt, w); } };
const nieuweWereld = () => ({ map, player: { x: ex + 20, y: ey + 30, angle: 0, inVehicle: null }, vehicles: [], money: 400000, input: { wasPressed: () => false, consume() {} }, time: 0, clock: 8, addMessage() {} });

// de oude host: trekker met een aanhanger (geladen, hef omlaag, aftakas aan) en een losse ploeg ver van het erf
const opslag = nepOpslag();
Live.zetBoerderijVoorTest(null, opslag); WW.resetBoerderijWereld();
const oud = nieuweWereld();
const koop = (w, type) => { const r = Live.koopMachineCat(w, type, PC.START_ERF); assert.ok(r.ok, r.reden); return r.uid; };
const trek = koop(oud, 'trekker-klein'), ploeg = koop(oud, 'ploeg-3');
tik(oud, 1);
const rig = WW._staat().rigs.get(trek);
rig.werktuig = ploeg; rig.pto = true; rig.hef = 'omlaag'; rig.lading = { gewas: 'aardappel', kg: 1234.4, kwaliteit: 0.9, veld: null };

let stand;
await t('de stand van de eigen boerderij wordt gelezen: de rig met werktuig, aftakas, hef en lading', () => {
  stand = WW.leesBoerStandVoorOverdracht();
  const r = stand.rigs.find((x) => x.uid === String(trek));
  assert.ok(r, 'de rig staat erin'); assert.equal(r.werktuig, String(ploeg)); assert.equal(r.pto, true); assert.equal(r.hef, 'omlaag'); assert.equal(r.lading.kg, 1234.4);
  assert.equal(stand.werktuigen.length, 0, 'wat aan een trekker hangt staat niet ook los');
});
await t('een rig zonder werk (geen werktuig, aftakas uit, geen lading) hoeft er niet in', () => {
  const w2 = nieuweWereld(); Live.zetBoerderijVoorTest(null, nepOpslag()); WW.resetBoerderijWereld(); koop(w2, 'trekker-klein'); tik(w2, 1);
  assert.equal(WW.leesBoerStandVoorOverdracht().rigs.length, 0);
  Live.zetBoerderijVoorTest(null, opslag);
});
await t('de momentopname neemt de stand mee, begrenst hem en een oude momentopname heeft hem niet', () => {
  const m = C.maakMomentopname({ ver: {}, tijd: {}, wanted: {}, boer: stand });
  const terug = C.leesMomentopname(C.codeerMomentopname(m).json);
  assert.equal(terug.boer.rigs[0].werktuig, String(ploeg)); assert.equal(terug.boer.rigs[0].lading.kg, 1234);
  assert.equal(C.maakMomentopname({ ver: {}, tijd: {}, wanted: {} }).boer, null);
  assert.equal(C.maakMomentopname({ ver: {}, tijd: {}, wanted: {}, boer: { rigs: [], werktuigen: [] } }).boer, null, 'een lege stand is geen stand');
  const groot = C.maakMomentopname({ ver: {}, tijd: {}, wanted: {}, boer: { rigs: Array.from({ length: 50 }, (_, i) => ({ uid: 'm' + i, werktuig: 'w' + i })), werktuigen: Array.from({ length: 80 }, (_, i) => ({ uid: 'w' + i, x: i, y: i, hoek: 0 })) } });
  assert.ok(groot.boer.rigs.length <= 12 && groot.boer.werktuigen.length <= 24);
  const rommel = C.maakMomentopname({ ver: {}, tijd: {}, wanted: {}, boer: { rigs: [null, { uid: '' }, { uid: 'a', hef: 'raar', lading: { kg: -4 } }], werktuigen: [{ uid: 'b', x: NaN, y: 1 }, 'x'] } });
  assert.equal(rommel.boer.rigs.length, 1); assert.equal(rommel.boer.rigs[0].hef, 'omhoog'); assert.equal(rommel.boer.rigs[0].lading, null); assert.equal(rommel.boer.werktuigen.length, 0);
});
await t('de nieuwe host met dezelfde boerderij: de ploeg hangt er weer aan, aftakas, hef en lading zoals ze waren', () => {
  const m = C.leesMomentopname(C.codeerMomentopname(C.maakMomentopname({ ver: {}, tijd: {}, wanted: {}, boer: stand })).json);
  WW.resetBoerderijWereld();                                                       // de wereld van de nieuwe host heeft nog geen rigs
  assert.equal(WW._staat().rigs.size, 0);
  assert.equal(H.zetBoer({}, m.boer), true);
  const r = WW._staat().rigs.get(trek);
  assert.equal(r.werktuig, ploeg); assert.equal(r.pto, true); assert.equal(r.hef, 'omlaag'); assert.equal(r.lading.kg, 1234);
});
await t('de nieuwe host met een andere boerderij: niets komt mee en er ontstaat geen rig uit niets', () => {
  Live.zetBoerderijVoorTest(null, nepOpslag()); WW.resetBoerderijWereld();
  assert.equal(H.zetBoer({}, stand), false);
  assert.equal(WW._staat().rigs.size, 0);
  const r = WW.zetBoerStandNaOverdracht(stand); assert.equal(r.eigen, 0); assert.ok(r.ander >= 1);
});
await t('een rommelstand doet niets en gooit niet', () => {
  Live.zetBoerderijVoorTest(null, opslag); WW.resetBoerderijWereld();
  for (const s of [null, undefined, 5, 'x', {}, { rigs: 'nee', werktuigen: 3 }, { rigs: [null, { uid: 'bestaat-niet' }], werktuigen: [null, { uid: 'x', x: 'a', y: 1 }] }]) WW.zetBoerStandNaOverdracht(s);
  assert.equal(WW._staat().rigs.size, 0);
});
await t('een losse werktuigplek komt terug voor een eigen werktuig (de pose), niet voor een vreemd', () => {
  Live.zetBoerderijVoorTest(null, opslag); WW.resetBoerderijWereld();
  const r = WW.zetBoerStandNaOverdracht({ rigs: [], werktuigen: [{ uid: String(ploeg), x: ex + 5, y: ey + 6, hoek: 0.4 }, { uid: 'vreemd', x: 1, y: 2, hoek: 0 }] });
  assert.equal(r.eigen, 1); assert.equal(r.ander, 1);
  const p = WW._staat().pose.get(ploeg); assert.ok(p && p.x === ex + 5 && p.angle === 0.4);
  assert.equal(WW.leesBoerStandVoorOverdracht().werktuigen.length, 1, 'en wordt weer gelezen bij een volgende wissel');
});
await t('de haken zitten in de wereldhaken en in verzamel en toepassen van de overdracht', () => {
  assert.equal(typeof H.wisselWereldHaken({}).leesBoer, 'function'); assert.equal(typeof H.wisselWereldHaken({}).zetBoer, 'function');
  const gezet = [];
  const nep = { clock: 1, calendar: null, wanted: 0, player: { x: 0, y: 0 }, vehicles: [], addMessage() {} };
  HW.pasMomentopnameToe(nep, C.maakMomentopname({ ver: {}, tijd: {}, wanted: {}, boer: stand }), { zetBoer: (w, b) => gezet.push(b) }, { eigenPlek: true });
  assert.equal(gezet.length, 1); assert.equal(gezet[0].rigs[0].uid, String(trek));
  HW.pasMomentopnameToe(nep, C.maakMomentopname({ ver: {}, tijd: {}, wanted: {} }), { zetBoer: (w, b) => gezet.push(b) }, { eigenPlek: true });
  assert.equal(gezet.length, 1, 'een momentopname zonder boerderij roept niets aan');
});

console.log(`multiplayer_hostwissel_boerderij_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
