// Samen spelen: hostwissel midden in het landwerk (G4, kwaliteitsronde 0.70, #1460). Een gast ploegt met de trekker en de ploeg van de gastheer; de gastheer
// valt weg en een ander neemt het spel over. Eerst kwam de trekker bij de nieuwe host terug als kale auto (missionCar, nooit opgeruimd, zonder werktuig of veld).
// Nu: de momentopname weet dat het een machine van een boerderij is (boer = uid); bij een ander dan de eigenaar komt hij niet als verkeer terug (hij hoort bij
// diens boerderij, bezit per speler #429) en wie erin zat leest waarom; bij de eigenaar zelf staat hij met zijn werktuig weer op die plek.
//   node scripts/multiplayer_hostwissel_trekker_test.mjs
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

// De oude gastheer: zijn boerderij met een trekker en een ploeg eraan; een gast (plek 1) zit in de trekker op het veld.
Live.zetBoerderijVoorTest(null, nepOpslag());
WW.resetBoerderijWereld();
const oud = { map, player: { x: ex + 20, y: ey + 30, angle: 0, inVehicle: null }, vehicles: [], money: 200000, input: { wasPressed: () => false, consume() {} }, time: 0, clock: 8, addMessage() {} };
const koop = (type) => { const r = Live.koopMachineCat(oud, type, PC.START_ERF); assert.ok(r.ok, r.reden); return r.uid; };
const trek = koop('trekker-klein'), ploeg = koop('ploeg-3');
tik(oud, 1);
const trekker = oud.vehicles.find((v) => v.farm === trek);
WW._staat().rigs.get(trek).werktuig = ploeg;                                    // de ploeg hangt eraan (zoals na koppelen met E)
trekker.x = ex + 80; trekker.y = ey + 60; trekker.angle = 1.2; trekker.driver = 'coop';
oud.coopFigures = { 1: { slot: 1, x: trekker.x, y: trekker.y, inVeh: trekker } };

let lijst;
await t('de momentopname weet dat de trekker een machine van de boerderij is, ook na coderen en lezen', () => {
  lijst = H.leesVoertuigen(oud);
  assert.equal(lijst.length, 1);
  assert.equal(lijst[0].boer, String(trek));
  const m = C.maakMomentopname({ ver: {}, tijd: { dag: 3, uur: 12 }, wanted: {}, spelers: [{ slot: 1, x: trekker.x, y: trekker.y, voertuig: String(trekker.id) }], voertuigen: lijst });
  const terug = C.leesMomentopname(C.codeerMomentopname(m).json);
  assert.equal(terug.voertuigen[0].boer, String(trek));
  assert.equal(C.maakMomentopname({ ver: {}, tijd: {}, wanted: {}, voertuigen: [{ x: 1, y: 1, soort: 'hatch' }] }).voertuigen[0].boer, null, 'een gewone auto heeft geen boer');
  lijst = terug.voertuigen;
});

await t('nieuwe host is niet de eigenaar: geen kale auto, geen missionCar, wel een melding', () => {
  Live.zetBoerderijVoorTest(null, nepOpslag());                                 // de eigen boerderij van de nieuwe host: andere machines
  const meldingen = [];
  const nieuw = { map, player: { x: trekker.x + 3, y: trekker.y, z: 0, angle: 0, inVehicle: null }, vehicles: [], addMessage: (x) => meldingen.push(x) };
  const m = { v: 1, ver: {}, zaad: 1, tijd: { dag: 3, uur: 12, tempo: 1 }, weer: '', weerstaat: null, wanted: { niveau: 0, hitte: 0 }, scène: null, opdracht: null,
    spelers: [{ slot: 1, naam: 'Rik', wie: 'Nieuwe host', char: 'rik', geld: 0, health: 100, x: trekker.x, y: trekker.y, z: 0, voertuig: String(trekker.id), mee: '' }], kapot: [], voertuigen: lijst };
  HW.pasMomentopnameToe(nieuw, m, { zetVoertuigen: H.zetVoertuigen }, { slot: 1, eigenPlek: true });
  assert.equal(nieuw.vehicles.length, 0, 'geen trekker als verkeer of missionCar');
  assert.ok(meldingen.includes(H.MACHINE_ANDER_TEKST), 'wie erin zat leest waarom');
});

await t('nieuwe host is de eigenaar: de trekker staat op die plek en de ploeg hangt er nog aan', () => {
  const r = H.zetVoertuigen({ map, vehicles: [], addMessage() {} }, [{ ...lijst[0], x: ex + 50, y: ey + 40, hoek: 0.5 }], { machine: (uid, x, y, h) => { assert.equal(uid, String(trek)); return 'eigen'; } });
  assert.ok(r);
  // de echte haak op de boerderij van de eigenaar (de oude gastheer zelf, met zijn rig nog in de module)
  Live.zetBoerderijVoorTest(null, nepOpslag()); WW.resetBoerderijWereld();
  const eigen = { map, player: { x: ex + 20, y: ey + 30, angle: 0, inVehicle: null }, vehicles: [], money: 200000, input: { wasPressed: () => false, consume() {} }, time: 0, clock: 8, addMessage() {} };
  const r2 = Live.koopMachineCat(eigen, 'trekker-klein', PC.START_ERF), r3 = Live.koopMachineCat(eigen, 'ploeg-3', PC.START_ERF);
  tik(eigen, 1);
  WW._staat().rigs.get(r2.uid).werktuig = r3.uid;
  assert.equal(WW.machineUitOverdracht(r2.uid, ex + 70, ey + 50, 0.8), 'eigen');
  assert.equal(WW.machineUitOverdracht('bestaat-niet', ex, ey, 0), 'ander');
  tik(eigen, 1);
  const v = eigen.vehicles.find((x) => x.farm === r2.uid);
  assert.ok(v && Math.hypot(v.x - (ex + 70), v.y - (ey + 50)) < 0.5, 'op de plek uit de momentopname');
  assert.ok(!v.missionCar && v.playerOwned, 'een eigen machine, geen missionCar');
  assert.equal(WW._staat().rigs.get(r2.uid).werktuig, r3.uid, 'de ploeg hangt er nog aan');
  assert.ok(WW._staat().werktuigen.get(r3.uid), 'en staat in de wereld');
});

await t('een gewone auto komt nog steeds terug zoals voorheen', () => {
  const w = { map: { ...map, tiles: [] }, vehicles: [], addMessage() {} };
  assert.ok(H.zetVoertuigen(w, [{ id: '3', soort: 'hatch', x: 5, y: 5, z: 0, hoek: 0, schade: 0, uiterlijk: { naam: 'hatch' }, boer: null }], { machine: () => { throw new Error('geen machine'); } }));
});

console.log(`multiplayer_hostwissel_trekker_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
