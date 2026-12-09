// Samen spelen (#452, #1474): een hostwissel hervat de opdracht van de vorige host bij de nieuwe host, zonder diens eigen
// verhaalketen te verzetten. Met de ECHTE missions.js-keten (de oude tests stubden missionDebug.hervat):
// - wie bij de vorige host N zei, krijgt na de overname geen geld, geen verhaalstap en houdt zijn eigen volgende opdracht;
// - wie J zei, speelt mee zoals voorheen;
// - de meedoen-stand van de anderen gaat mee (per naam), zodat niemand opnieuw J hoeft te zeggen.
//   node scripts/hostwissel_keten_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';

// Tests schrijven nooit naar echte opslag (AGENTS.md).
const mem = new Map();
const ECHT = /^gde-(save-v1|settings|prestaties-v1)$/;
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k) => { assert.ok(!ECHT.test(k), `test leest echte opslag: ${k}`); return mem.has(k) ? mem.get(k) : null; },
    setItem: (k, v) => { assert.ok(!ECHT.test(k), `test schrijft echte opslag: ${k}`); mem.set(k, String(v)); },
    removeItem: (k) => { assert.ok(!ECHT.test(k), `test wist echte opslag: ${k}`); mem.delete(k); },
    clear: () => mem.clear(),
  },
});

const M = await import('../game/js/missions.js');
const W = await import('../game/js/coophostwisselwereld.js');
const MD = await import('../game/js/coopmeedoen.js');
const HW = await import('../game/js/coophostwisselnet.js');
const { ververs } = await import('../game/js/spelersregister.js');
document.body = document.createElement('div');

let n = 0, fails = 0;
const t = (naam, f) => {
  n++;
  try { f(); console.log('ok  ', naam); } catch (e) { fails++; process.exitCode = 1; console.log('FAIL', naam, '\n    ' + (e.stack || e.message || e)); }
};

const spot = (x, y) => ({ x, y, road: null });
const KAART = {
  meta: { bounds: null, shops: [], garages: [], neighbourhoodPoints: [] }, water: [], roads: [], buildings: [], tiles: [],
  isOpenSpot: () => true, nearestRoadPoint: (x, y) => ({ x, y, road: { pts: [[x, y], [x + 1, y + 1]] } }),
  openSpotNear: (x, y) => spot(x, y), findOpenSpawn: (x, y) => spot(x, y), spawnZ: () => 0,
  buildingsNear: () => [], roadsNear: () => [], isOnBridge: () => false, escapeBuilding: (x, y) => [x + 1, y + 1], roadAt: () => null,
  groundHeightAt: () => 0, surfaceAt: () => ({ z: 0 }), spawnState: () => ({}),
};

// De nieuwe host: een eigen spel met een eigen verhaalstand, en een verse sessie (geen gasten nog).
function nieuweHost({ sessie = true } = {}) {
  const w = {
    map: KAART, onRespawn: [], player: { x: 5, y: 5, z: 0, gz: 0, angle: 0, inVehicle: null, radius: 0.35, exitVehicle() { this.inVehicle = null; } },
    vehicles: [], pedestrians: [], wildlife: [], stats: { pedKills: 0, copKills: 0, missionsDone: 0, heistsDone: 0 }, health: 100, armor: 0,
    money: 0, wanted: 0, time: 0, coopPartners: [], meldingen: [],
    input: { wasPressed: () => false, consume() {} },
    addMessage(t) { this.meldingen.push(t); },
  };
  ververs(w, 0);
  M.initMissions(w);
  if (sessie) w.coopNet = { role: 'host', meedoen: MD.maakMeedoen(), hub: { roster: { spelers: [{ slot: 0 }] }, announce() { return true; } } };
  return w;
}

const kroegIndex = () => M.missionIndexById('kroegentocht');
// De eigen stand van de nieuwe host: hij staat vroeg in zijn verhaal (de eerste opdracht van de lijst die niet de kroegentocht is).
function eigenStand(w) {
  const defs = M.getMissionDefs();
  const eigen = defs.findIndex((d, i) => i !== kroegIndex() && !d.solo);
  M.setMissionProgress(w, { index: eigen, completed: [], seen: [] });
  return eigen;
}
// De momentopname van de vorige host: de kroegentocht liep, met wie meedeed per naam.
function momentopname({ ikMee = 'nee', anderen = {} } = {}) {
  const def = M.getMissionDefs()[kroegIndex()];
  const spelers = [
    { slot: 0, naam: 'Tammo', wie: 'Oude host', char: 'tammo', geld: 0, health: 100, x: 0, y: 0, z: 0, voertuig: null, mee: 'ja' },
    { slot: 1, naam: 'Rik', wie: 'Nieuwe host', char: 'rik', geld: 0, health: 100, x: 5, y: 5, z: 0, voertuig: null, mee: ikMee },
  ];
  let s = 2;
  for (const [wie, mee] of Object.entries(anderen)) spelers.push({ slot: s++, naam: 'X', wie, char: 'x', geld: 0, health: 100, x: 0, y: 0, z: 0, voertuig: null, mee });
  return {
    v: 1, ver: {}, zaad: 1, tijd: { dag: 3, uur: 12, tempo: 1 }, weer: '', weerstaat: null, wanted: { niveau: 0, hitte: 0 }, scène: null,
    opdracht: { id: def.label, stap: kroegIndex(), deel: 0, tijd: null, staat: 'active', t: 3 }, spelers, kapot: [], voertuigen: [],
  };
}
const haken = { zetOpdracht: W.zetOpdracht };
const sleutel = (w) => MD.opdrachtSleutel({ actief: true, index: w.mission.index, label: w.mission.label });
// De tik van coopnet.js die de meedoen-stand opent (nodigUit): hier direct, zonder gasten.
const opent = (w) => MD.begin(w.coopNet.meedoen, sleutel(w), [], null, null);

t('N bij de vorige host: de overname hervat de opdracht, maar het verhaal van de nieuwe host blijft van hemzelf', () => {
  const w = nieuweHost();
  const eigen = eigenStand(w);
  const uit = HW.pasMomentopnameToe(w, momentopname({ ikMee: 'nee' }), haken, { slot: 1, eigenPlek: true });
  assert.equal(uit.opdracht, true, 'de opdracht is hervat');
  assert.equal(M.missionDebug.state().index, kroegIndex(), 'de keten speelt nu de opdracht van de vorige host');
  opent(w);
  const geld = w.money;
  M.missionDebug.win(w);
  assert.equal(w.money, geld, 'wie N zei krijgt geen beloning');
  assert.ok(!M.isMissionCompleted(kroegIndex()), 'geen verhaalstap voor wie N zei');
  assert.equal(M.missionDebug.state().index, eigen, 'de eigen volgende opdracht staat weer klaar');
});

t('J bij de vorige host: de nieuwe host speelt mee, krijgt de beloning en de verhaalstap', () => {
  const w = nieuweHost();
  eigenStand(w);
  HW.pasMomentopnameToe(w, momentopname({ ikMee: 'ja' }), haken, { slot: 1, eigenPlek: true });
  opent(w);
  M.missionDebug.win(w);
  assert.ok(w.money > 0, 'de beloning');
  assert.ok(M.isMissionCompleted(kroegIndex()), 'de verhaalstap');
});

t('niets gezegd bij de vorige host: de nieuwe host krijgt de vraag Meedoen? (J/N) in plaats van stil mee of stil niet', () => {
  const w = nieuweHost();
  eigenStand(w);
  HW.pasMomentopnameToe(w, momentopname({ ikMee: 'wacht' }), haken, { slot: 1, eigenPlek: true });
  opent(w);
  assert.ok(w.coopGastVraag, 'de vraag staat open');
  assert.equal(w.coopNet.meedoen.keuze[0], 'wacht');
});

t('de meedoen-stand van de anderen gaat mee: wie J of N zei, wordt niet opnieuw gevraagd', () => {
  const w = nieuweHost();
  eigenStand(w);
  HW.pasMomentopnameToe(w, momentopname({ ikMee: 'ja', anderen: { Sanne: 'ja', Joost: 'nee', Pim: 'wacht' } }), haken, { slot: 1, eigenPlek: true });
  const st = w.coopNet.meedoen;
  const namen = { 1: 'Oude host', 2: 'Sanne', 3: 'Joost', 4: 'Pim' };
  const uit = MD.begin(st, sleutel(w), [1, 2], null, null, (s) => namen[s]);
  assert.deepEqual(uit.map((u) => [u.slot, u.hersteld || 'vraag']), [[1, 'ja'], [2, 'ja']], 'de vorige host en Sanne doen gewoon weer mee');
  assert.equal(MD.laat(st, 3, null, true, undefined, namen[3]).hersteld, 'nee', 'Joost zei N en blijft toeschouwer');
  assert.ok(!MD.laat(st, 4, null, true, undefined, namen[4]).hersteld, 'Pim had nog niets gezegd: hij krijgt de vraag opnieuw');
  assert.deepEqual(MD.meespelers(st).sort(), [0, 1, 2], 'de meespelers na de overname');
});

t('zonder sessie (een test of een losse hervat): het oude pad, de opdracht telt voor de speler', () => {
  const w = nieuweHost({ sessie: false });
  eigenStand(w);
  assert.equal(W.zetOpdracht(w, momentopname().opdracht), true);
  M.missionDebug.win(w);
  assert.ok(M.isMissionCompleted(kroegIndex()));
});

// ---- de PvP-arena (#1474): loopt niet stil door of weg bij een wissel
const A = await import('../game/js/pvparena.js');
t('een lopende arenaronde houdt het overdragen tegen met een reden; zonder ronde niet', () => {
  assert.equal(A.arenaLoopt({ pvpArena: { fase: 'bezig' } }), true);
  assert.equal(A.arenaLoopt({ pvpArenaGast: { klaar: false } }), true, 'ook een gast die meedoet');
  assert.equal(A.arenaLoopt({ pvpArena: { fase: 'klaar' } }), false);
  const w = { coopNet: { role: 'host', route: 'kamer', hub: { roster: { spelers: [{ slot: 0 }, { slot: 1, verbinding: 'ok' }] } } }, pvpArena: { fase: 'bezig' } };
  HW.zetCoopNet({ canJoin: () => ({ ok: true }) });
  HW.zetWisselDeps(w, { verbind() {}, opKamer() {} });
  assert.deepEqual(HW.kanOverdragen(w, 1), { ok: false, tekst: A.ARENA_TEKST.wachtOverdragen });
  w.pvpArena = null;
  assert.equal(HW.kanOverdragen(w, 1).ok, true);
});

console.log(`\n${n - fails}/${n} geslaagd`);
