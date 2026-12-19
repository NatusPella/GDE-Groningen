// Samen spelen (kwaliteitsronde 0.70, #1460; verhaal.md (d), #452, #492): start een gast zijn eigen verhaalopdracht, dan blijft de
// verhaalketen van wie het spel opende (de host) staan. Alleen met zijn eigen J telt de opdracht in zijn verhaal; is die opdracht
// in zijn eigen verhaal nog niet aan de beurt, dan krijgt hij eerst een spoilerwaarschuwing (zoals een gast, coopverhaal.js).
//   node scripts/gastopdracht_hostketen_test.mjs
// De echte missions.js op een platte testkaart (zoals coopmissie_motor_test); alleen de kaart, de opslag en de sessie zijn nagebouwd.
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Tests schrijven nooit naar echte opslag (AGENTS.md)
const mem = new Map();
const ECHT = /^gde-(save-v1|settings|prestaties-v1)$/;
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k) => { assert.ok(!ECHT.test(k), `test leest echte opslag: ${k}`); return mem.has(k) ? mem.get(k) : null; },
    setItem: (k, v) => { assert.ok(!ECHT.test(k), `test schrijft echte opslag: ${k}`); mem.set(k, String(v)); },
    removeItem: (k) => { mem.delete(k); },
    clear: () => mem.clear(),
  },
});
document.body = document.createElement('div');

const M = await import('../game/js/missions.js');
const { ververs } = await import('../game/js/spelersregister.js');
const { maakMeedoen, beginGast, antwoord } = await import('../game/js/coopmeedoen.js');
const { opdrachtId, MISSIE_TEKST } = await import('../game/js/coopmissie.js');
const { hostStartTekst } = await import('../game/js/coopglue.js');

// Mutatiebewijs (#1298, 19-12): in missions.js `if (mee)` rond het geld, de telling, hooks.passed of coopDeel weghalen, of gastStartMee altijd waar, laat deze test falen (gemeten).
let n = 0, fails = 0;
const t = (naam, f) => { n++; try { f(); console.log('ok  ', naam); } catch (e) { fails++; process.exitCode = 1; console.log('FAIL', naam, '\n    ' + (e.message || e)); } };

const spot = (x, y) => ({ x, y, road: null });
const KAART = {
  meta: { bounds: null, shops: [], garages: [], neighbourhoodPoints: [] }, water: [], roads: [], buildings: [], tiles: [],
  isOpenSpot: () => true, nearestRoadPoint: (x, y) => ({ x, y, road: { pts: [[x, y], [x + 1, y + 1]] } }),
  openSpotNear: (x, y) => spot(x, y), findOpenSpawn: (x, y) => spot(x, y), spawnZ: () => 0,
  buildingsNear: () => [], roadsNear: () => [], isOnBridge: () => false, escapeBuilding: (x, y) => [x + 1, y + 1], roadAt: () => null,
  groundHeightAt: () => 0, surfaceAt: () => ({ z: 0 }), spawnState: () => ({}),
};

// de host in een sessie, met een gast op plek 1 naast zich
function hostWereld() {
  const w = {
    map: KAART, onRespawn: [], player: { x: 0, y: 0, z: 0, gz: 0, angle: 0, inVehicle: null, radius: 0.35, exitVehicle() { this.inVehicle = null; } },
    vehicles: [], pedestrians: [], wildlife: [], stats: { pedKills: 0, copKills: 0 }, health: 100, armor: 0,
    money: 0, wanted: 0, time: 0, coopPartners: [{ slot: 1, x: 2, y: 0, status: 'voet', zichtbaar: true }], meldingen: [],
    input: { wasPressed: () => false, consume() {} },
    addMessage(t) { this.meldingen.push(t); },
  };
  w.coopNet = { role: 'host', meedoen: maakMeedoen() };
  w.coopMeespelers = () => [1];
  ververs(w, 0);
  M.initMissions(w);
  return w;
}

// de verhaalhaken zoals story.js ze zet, met een teller voor wat het verhaal van de host te horen krijgt
function haken() {
  const log = { passed: [], failed: [] };
  M.setMissionHooks({ waived: () => false, skipped: () => false, passed: (w, i) => log.passed.push(i), failed: (w, i) => log.failed.push(i), gated: () => {}, canStart: () => true });
  return log;
}

// een latere verhaalmissie dan de eerste (de gast is verder in zijn eigen verhaal)
const defs = () => M.getMissionDefs();
const laterIndex = () => { const ds = defs(); for (let i = ds.length - 1; i > 0; i--) if (!ds[i].solo && !ds[i].side && !ds[i].mid) return i; return 1; };

function gastStart(w, i, hostJa) {
  const def = defs()[i];
  const id = opdrachtId({ phase: 'active', index: i, label: def.label });
  beginGast(w.coopNet.meedoen, id, [0], null, null, 1);
  if (hostJa !== null) antwoord(w.coopNet.meedoen, 0, hostJa, id);
  return { ok: w.coopMissieStart(i, 1), id };
}
const metGroep = (w, id, f) => { const was = w.coopGroepSleutel; w.coopGroepSleutel = 'groep:' + id; try { return f(); } finally { w.coopGroepSleutel = was; } };

t('een gast start een latere opdracht: de keten van de host blijft bij zijn eigen volgende opdracht', () => {
  const w = hostWereld(); haken();
  const eigen = M.missionDebug.state().index;
  const i = laterIndex();
  assert.notEqual(i, eigen);
  const { ok } = gastStart(w, i, null);
  assert.equal(ok, true, 'de opdracht van de gast begint');
  assert.equal(M.missionDebug.state().index, eigen, 'de host staat nog bij zijn eigen opdracht');
  assert.notEqual(M.missionDebug.state().phase, 'active', 'de eigen keten van de host loopt niet');
});

t('de host zegt nee en de opdracht van de gast lukt: niets in zijn verhaal, zijn keten blijft staan', () => {
  const w = hostWereld(); const log = haken();
  const eigen = M.missionDebug.state().index;
  const i = laterIndex();
  const { id } = gastStart(w, i, false);
  assert.equal(metGroep(w, id, () => M.missionDebug.win(w)), true);
  assert.deepEqual(log.passed, [], 'geen verhaalstap voor de host');
  assert.equal(M.missionDebug.state().index, eigen, 'de host staat nog bij zijn eigen opdracht');
  assert.ok(!M.missionDebug.state().completed.includes(i), 'de opdracht van de gast is niet gedaan voor de host');
});

t('de host antwoordt niet en een korte opdracht van de gast is al klaar: hij kijkt mee, zijn verhaal springt niet', () => {
  const w = hostWereld(); const log = haken();
  const eigen = M.missionDebug.state().index;
  const i = laterIndex();
  const { id } = gastStart(w, i, null);
  metGroep(w, id, () => M.missionDebug.win(w));
  assert.deepEqual(log.passed, [], 'zonder J geen verhaalstap');
  assert.equal(M.missionDebug.state().index, eigen);
});

t('de host zegt nee en de opdracht van de gast mislukt: geen mislukking in zijn verhaal', () => {
  const w = hostWereld(); const log = haken();
  const i = laterIndex();
  const { id } = gastStart(w, i, false);
  assert.equal(metGroep(w, id, () => M.missionDebug.lose(w)), true);
  assert.deepEqual(log.failed, [], 'de host telt geen mislukking');
});

t('de host zegt ja: de opdracht telt in zijn verhaal (hij sprong bewust mee)', () => {
  const w = hostWereld(); const log = haken();
  const i = laterIndex();
  const { id } = gastStart(w, i, true);
  metGroep(w, id, () => M.missionDebug.win(w));
  assert.deepEqual(log.passed, [i]);
});

t('de host zegt nee en de opdracht van de gast lukt: geen geld, geen telling en geen medaille voor de host, wel het deel voor de gast (#452)', () => {
  const w = hostWereld(); haken();
  const gedeeld = []; w.coopDeel = (reward) => gedeeld.push(reward);
  const i = laterIndex();
  w.stats.missionsDone = 0; w.stats.heistsDone = 0;
  const geld = w.money, gedaan = w.stats.missionsDone;
  const klaar = M.missionDebug.state().completed.length;
  const { id } = gastStart(w, i, false);
  assert.equal(metGroep(w, id, () => M.missionDebug.win(w)), true);
  assert.equal(M.missionDebug.state().completed.length, klaar, 'en niets in zijn lijst van gedane opdrachten');
  assert.equal(w.money, geld, 'de host krijgt het geld niet');
  assert.equal(w.stats.missionsDone, gedaan, 'zijn teller van gedane opdrachten blijft staan');
  assert.equal(gedeeld.length, 1, 'de meespelende gast wordt wel uitbetaald (coopDeel)');
  assert.ok(gedeeld[0] > 0, 'met een echte beloning');
});

t('de host zegt ja en de opdracht lukt: hij krijgt het geld en de telling, en de gast zijn deel', () => {
  const w = hostWereld(); haken();
  const gedeeld = []; w.coopDeel = (reward) => gedeeld.push(reward);
  const i = laterIndex();
  w.stats.missionsDone = 0; w.stats.heistsDone = 0;
  const geld = w.money, gedaan = w.stats.missionsDone;
  const { id } = gastStart(w, i, true);
  metGroep(w, id, () => M.missionDebug.win(w));
  assert.ok(w.money > geld, 'de host krijgt het geld');
  assert.equal(w.stats.missionsDone, gedaan + 1, 'en de telling');
  assert.equal(gedeeld.length, 1);
});

t('de vraag aan de host waarschuwt voor een spoiler als de opdracht in zijn verhaal nog niet aan de beurt is', () => {
  const gewoon = hostStartTekst('Gast', 'De dijk', 'normaal');
  const vooruit = hostStartTekst('Gast', 'De dijk', 'vooruit');
  const gedaan = hostStartTekst('Gast', 'De dijk', 'gedaan');
  assert.equal(gewoon, MISSIE_TEKST.hostStart('Gast', 'De dijk'));
  assert.ok(/^Spoiler/.test(vooruit) && /springt/.test(vooruit) && /{J} = ja, {N} = nee/.test(vooruit), vooruit);
  assert.ok(/al gedaan/.test(gedaan) && /beloning/.test(gedaan), gedaan);
  assert.equal(hostStartTekst('Gast', 'Fatbikes', null), MISSIE_TEKST.hostStart('Gast', 'Fatbikes'), 'een zijmissie: de gewone vraag');
  const glue = fs.readFileSync(new URL('../game/js/coopglue.js', import.meta.url), 'utf8');
  assert.ok(/hostStartTekst\(\(rij && rij\.naam\) \|\| 'De ander', label, hostVerhaalStatus\(stap\)\)/.test(glue), 'coopglue gebruikt de tekst met de stand van de host');
});

console.log(fails ? `gastopdracht_hostketen_test: ${fails} van ${n} fout` : `gastopdracht_hostketen_test: ${n}/${n} ok`);
