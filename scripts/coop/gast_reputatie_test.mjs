// Samen spelen (#1609, audit3-npcmechanismen 4): een gast die een avond bij een ander werkt bouwt zijn EIGEN naam op.
// Tien ronden bij een ander (sidejobs.js boekGastRonde, zoals coopnet.js ze boekt): zijn rondes, verdiensten, baanniveau, de statistieken
// en zijn reputatie (reputationlive.js, per speler in zijn eigen opslag) stijgen; er komt niets in de opslag van een ander.
//   node scripts/coop/gast_reputatie_test.mjs
import '../node3d.mjs';
import assert from 'node:assert/strict';
const SJ = await import('../../game/js/sidejobs.js');
const REP = await import('../../game/js/reputationlive.js');
const WORLD = await import('../../game/js/world.js');
const ACH = await import('../../game/js/achievements.js');
let n = 0;
const ok = (c, m) => { n++; assert.ok(c, m); };

const meldingen = [];
const w = { stats: { ...WORLD.STAT_DEFAULTS }, player: { x: 0, y: 0, angle: 0, character: 'anita', inVehicle: null }, companion: null, vehicles: [], money: 100, ammo: {}, weapon: 'fists', health: 100, armor: 0,
  addMessage(t) { meldingen.push(String(t)); }, map: { nearestRoadPoint: () => null, findOpenSpawn: (x, y) => ({ x, y }), escapeBuilding: (x, y) => [x, y], meta: {} } };
const ce = console.error; console.error = () => {};
try { SJ.initSideJobs(w); } catch (e) { /* de nepkaart heeft geen ankers; de wereld staat dan wel in de module */ } finally { console.error = ce; }

const voor = REP.reputationScore();
for (let i = 0; i < 10; i++) SJ.boekGastRonde('bezorger', 35);
const na = REP.reputationScore();
ok(na > voor, `tien ronden bij een ander verhogen de naam van de gast (${voor} naar ${na})`);
ok(Math.abs((na - voor) - 5) < 1e-6, 'elke ronde telt voor een halve punt, net als bij de speler die het spel opende (recordJobDone)');
const rec = SJ.getSideJobSave().jobs.bezorger;
ok(rec.rounds === 10 && rec.earned === 350, 'rondes en verdiensten staan in zijn eigen voortgang');
ok(SJ.jobLevel('bezorger') >= 2, 'ook zijn baanniveau is gestegen');
ok(ACH.getStat('sjRounds') === 10 && ACH.getStat('sjEarned') === 350, 'en zijn statistieken voor de prestaties');
console.log(`gast_reputatie_test: ${n} controles ok`);
