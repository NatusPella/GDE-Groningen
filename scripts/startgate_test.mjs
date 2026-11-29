// Het ene startgate (game/js/startgate.js): elke combinatie van wat er loopt en wat er probeert te starten (matrix), dat nooit
// twee exclusieve dingen tegelijk lopen, dat de melding klopt, dat een gast per speler wordt beoordeeld en dat alle starters
// (bijbaan, busdienst bij een halte, minigame, ov, heli, missie) het slot gebruiken.
//   node scripts/startgate_test.mjs
import fs from 'node:fs';
import { SLOT_HOUDERS, SLOT_SOORTEN, SLOT_STARTERS, startBlock, startReden, slotHouder, breekAf, registerSlotStop } from '../game/js/startgate.js';
import { registerBusyProbe } from '../game/js/busy.js';

let bad = 0, n = 0;
const ok = (c, name, info = '') => { n++; if (!c) { bad++; console.log('FAIL', name, info); } };

// Een wereld waarin precies één houder loopt (via de busy-vlaggen die de modules echt zetten).
const ZET = {
  missie: (w) => { w.mission = { phase: 'active' }; },
  bijbaan: (w) => { w.sideJob = { active: true }; },
  uitdaging: (w) => { w.challenge = { id: 'x' }; },
  activiteit: (w) => { w.activityGame = { id: 'darts' }; },
  heli: (w) => { w.heliRun = {}; },
  ballon: (w) => { w.balloonRide = {}; },
  duif: (w) => { w.pigeonMode = true; },
  trein: (w) => { w.trainDriving = {}; },
};
const wereld = (...ids) => { const w = {}; for (const id of ids) ZET[id](w); return w; };
const IDS = SLOT_HOUDERS.map((h) => h.id);
ok(IDS.every((id) => ZET[id]), 'elke houder heeft een testwereld', IDS.join());
ok(SLOT_STARTERS.length >= 6, 'alle starters staan in de tabel', SLOT_STARTERS.join());

// 1. de matrix: elke houder x elke starter
let cellen = 0;
for (const soort of SLOT_STARTERS) {
  const leeg = startBlock({}, soort);
  ok(leeg.ok && leeg.reden === '' && leeg.aanbod === null, `${soort}: in een lege wereld mag het`);
  for (const id of IDS) {
    cellen++;
    const b = startBlock(wereld(id), soort);
    const hoortTeBlokkeren = SLOT_SOORTEN[soort].includes(id);
    ok(b.ok === !hoortTeBlokkeren, `${soort} tijdens ${id}: ${hoortTeBlokkeren ? 'geblokkeerd' : 'toegestaan'}`, JSON.stringify(b));
    if (!b.ok) {
      const h = SLOT_HOUDERS.find((x) => x.id === id);
      ok(b.houder === id && b.reden === h.tekst && /^Niet nu/.test(b.reden), `${soort} tijdens ${id}: de melding noemt de lopende ${id}`, b.reden);
      ok(!!b.aanbod === h.afbreekbaar, `${soort} tijdens ${id}: aanbod om af te breken alleen waar dat veilig is`, JSON.stringify(b.aanbod));
    }
  }
}
// alles behalve de missie zelf wacht op alles; de missie wacht op diensten, uitdagingen, minigames en vluchten
for (const soort of SLOT_STARTERS.filter((s) => s !== 'missie')) ok(SLOT_SOORTEN[soort].length === IDS.length, `${soort} wacht op elke houder`);
for (const id of ['bijbaan', 'uitdaging', 'activiteit', 'heli']) ok(SLOT_SOORTEN.missie.includes(id), `een missie start niet tijdens ${id}`);
ok(!SLOT_SOORTEN.missie.includes('missie'), 'de missie zelf staat niet in zijn eigen lijst (de keten bewaakt dat)');
console.log(`  matrix: ${cellen} cellen (${SLOT_STARTERS.length} starters x ${IDS.length} houders)`);

// 2. de busdienst: precies de gemelde bug. Een busdienst start niet in een missie, uitdaging, minigame, vlucht, race of op de trein
for (const id of IDS) {
  const r = startReden(wereld(id), 'bijbaan');
  ok(typeof r === 'string' && r.length > 0, `busdienst/bijbaan tijdens ${id} krijgt een reden`, r);
}
for (const vlag of ['mission', 'race', 'activeRace']) {
  // race (world.race) en de actieve missiekeuze van de keten tellen als missie
  const w = vlag === 'activeRace' ? (registerBusyProbe('activeRace', () => true), {}) : vlag === 'mission' ? { mission: { phase: 'active' } } : { race: {} };
  ok(startReden(w, 'bijbaan') === 'Niet nu: maak eerst je missie af', `busdienst tijdens ${vlag} meldt de missie`, startReden(w, 'bijbaan'));
}
registerBusyProbe('activeRace', () => false);
ok(startReden({ mission: { phase: 'cooldown' } }, 'bijbaan') === null, 'een missie in afkoeling houdt niets tegen');
ok(startReden({ mission: { phase: 'idle' } }, 'bijbaan') === null, 'een missie die nog moet beginnen houdt niets tegen');

// 3. nooit twee tegelijk: start om de beurt elke starter vanuit elke stand; de lijst van houders groeit nooit voorbij één
function houders(w) { return IDS.filter((id) => ZET[id] && SLOT_HOUDERS.find((h) => h.id === id).flags.some((f) => probeVlag(w, f))); }
function probeVlag(w, f) {
  return ({ mission: !!(w.mission && w.mission.phase === 'active'), missionPhase: !!(w.mission && w.mission.phase === 'active'), race: !!w.race, activeRace: false,
    sideJob: !!(w.sideJob && w.sideJob.active), challenge: !!w.challenge, padel: !!w.padelGame, activityGame: !!w.activityGame, activity: false,
    heliRun: !!w.heliRun, balloon: !!w.balloonRide, pigeon: !!w.pigeonMode, train: !!w.trainDriving })[f];
}
let sim = 0, dubbel = 0;
const START = { missie: 'missie', bijbaan: 'bijbaan', uitdaging: 'uitdaging', activiteit: 'activiteit', heli: 'heli', ballon: 'ballon', duif: 'duif', trein: 'trein' };
const STARTSOORT = { missie: 'missie', bijbaan: 'bijbaan', uitdaging: 'uitdaging', activiteit: 'minigame', heli: 'heli', ballon: 'vrij', duif: 'heli', trein: 'ov' };
function reeks(w, diepte) {
  if (diepte === 0) return;
  for (const id of IDS) {
    if (startBlock(w, STARTSOORT[id]).ok) {
      const w2 = { ...w }; ZET[START[id]](w2);
      sim++;
      if (houders(w2).length > 1 && !(id === 'missie')) dubbel++;
      reeks(w2, diepte - 1);
    }
  }
}
reeks({}, 3);
ok(sim > 0 && dubbel === 0, 'na elke toegestane start loopt hoogstens één houder (behalve de missie met zijn eigen voertuig)', `${sim} starts, ${dubbel} dubbel`);
console.log(`  doorloop: ${sim} toegestane starts achter elkaar, ${dubbel} dubbel`);

// 4. gasten: per speler. Een groepsmissie houdt de gast tegen, zijn eigen baan ook, de baan van een ander niet
ok(!startBlock(wereld('missie'), 'bijbaan', { owner: 2 }).ok, 'gast: een groepsmissie houdt een baan tegen');
ok(startBlock(wereld('uitdaging', 'activiteit', 'heli', 'bijbaan'), 'bijbaan', { owner: 2 }).ok, 'gast: de minigame, vlucht of baan van de host houdt de gast niet tegen');
ok(!startBlock({}, 'bijbaan', { owner: 2, eigenBezig: ['bijbaan'] }).ok, 'gast: de eigen lopende baan houdt hem tegen');
ok(startBlock({}, 'bijbaan', { owner: 2, eigenBezig: [] }).ok, 'gast: zonder eigen baan mag hij starten');
ok(startBlock(wereld('missie'), 'bijbaan', { owner: 2 }).aanbod === null, 'gast: geen aanbod om de missie van de groep te stoppen');
ok(startBlock({}, 'bijbaan', { owner: 2, eigenBezig: ['bijbaan'] }).aanbod === null, 'gast: het aanbod om af te breken loopt via de host, niet via de gast');
ok(slotHouder(null, 'bijbaan') === null && slotHouder({}, 'onbekend') === null, 'ontbrekende wereld of soort geeft geen blokkade');

// 5. afbreken: alleen een dienst of activiteit, nooit een missie
let gestopt = 0;
registerSlotStop('bijbaan', (w) => { gestopt++; w.sideJob = null; });
const wj = wereld('bijbaan');
ok(breekAf(wj, 'bijbaan') && gestopt === 1 && startBlock(wj, 'ov').ok, 'afbreken stopt de dienst en geeft het slot vrij');
const wm = wereld('missie');
ok(!breekAf(wm, 'missie') && !startBlock(wm, 'ov').ok, 'een missie is niet af te breken via het slot');
ok(!breekAf(wereld('heli'), 'heli') && !breekAf(wereld('uitdaging'), 'uitdaging'), 'een vlucht of uitdaging is niet af te breken via het slot');

// 6. alle starters gebruiken het slot (de acht losse kopieën zijn weg)
const bron = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
const GEBRUIKERS = { 'sidejobs.js': "startReden(w, 'bijbaan')", 'activitykit.js': "startReden(w, 'minigame')", 'helirun.js': "startReden(w, 'heli')", 'stationtravel.js': "startReden(w, 'ov')",
  'postgame.js': "startReden(w, 'uitdaging')", 'dorpsuitjes.js': "startReden(w, 'vrij')", 'pigeonspots.js': "startReden(w, 'heli')", 'missions.js': "startBlock(world, 'missie')", 'bushalte.js': "startBlock(world, 'ov')" };
for (const [f, regel] of Object.entries(GEBRUIKERS)) ok(bron(f).includes(regel), `${f} gebruikt het startgate`, regel);
// de busdienst bij de halte en het overnemen van een bus gaan allebei door blockReason van sidejobs.js
const sj = bron('sidejobs.js');
ok(/export function startBusDienstBijHalte[\s\S]{0,200}blockReason\(w\)/.test(sj) && /export function startBusShift[\s\S]{0,200}blockReason\(w\)/.test(sj), 'busdienst bij een halte en bus overnemen gaan door dezelfde blokkade');
ok(/function blockReason[\s\S]{0,900}startReden\(w, 'bijbaan'\)/.test(sj), 'blockReason van de bijbaan gebruikt het slot');
for (const f of ['sidejobs.js', 'activitykit.js', 'helirun.js', 'stationtravel.js', 'postgame.js', 'dorpsuitjes.js', 'pigeonspots.js']) {
  ok(!/playerBusy\(w, \['mission', 'activeRace'/.test(bron(f)), `${f} heeft geen eigen missie-lijst meer`);
}

console.log(bad ? `startgate_test: ${bad} van ${n} fout` : `startgate_test: ${n} controles ok`);
process.exit(bad ? 1 : 0);
