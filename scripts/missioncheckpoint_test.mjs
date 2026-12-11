// Checkpoints, grace en Opnieuw-aanbod (game/js/missioncheckpoint.js, #213 en #214), plus de
// bedrading in missions.js en storytravel.js. Pure regels, geen Electron.
import fs from 'node:fs';
import {
  CHECKPOINT_KINDS, isCheckpointStage, resumeStageFor, missionSteps, checkpointStepKind, checkpointUsable, missionFailFine, makeCheckpoint, applyCheckpointProgress, recordCheckpoint,
  GRACE_S, createGrace, stepGrace, createRetryOffer, retryOfferLive, retryOverzichtLive, RETRY_OFFER_S, RETRY_KEYS,
} from '../game/js/missioncheckpoint.js';
import { placeParty, applyTravel } from '../game/js/storytravel.js';
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name} ${info}`); } };

// --- welke stages een checkpoint zijn
const def = { stages: [{ kind: 'goto' }, { kind: 'scene' }, { kind: 'goto' }, { kind: 'hold' }, { kind: 'goto' }, { kind: 'board' }, { kind: 'bake' }, { kind: 'goto' }, { kind: 'plan' }] };
ok(!isCheckpointStage(def, 0), 'stage 0 is geen checkpoint');
// G41 (besluit eigenaar 11-12): elke stap is een hervatpunt, niet alleen de stap na een rustpunt
ok([1, 2, 3, 4, 5, 6, 7].every((k) => isCheckpointStage(def, k)), 'elke stap na de eerste is een hervatpunt');
ok(resumeStageFor(def, 8) === 7 && resumeStageFor(def, 5) === 5 && resumeStageFor(def, 0) === 0, 'het planscherm hervat bij de stap ervoor');
ok(!isCheckpointStage(def, 8) && !isCheckpointStage(def, 99) && !isCheckpointStage(null, 1) && !isCheckpointStage({}, 1), 'plan, buiten bereik en leeg');
ok(CHECKPOINT_KINDS.includes('scene') && CHECKPOINT_KINDS.includes('hold') && CHECKPOINT_KINDS.includes('board'), 'standaardsoorten');
const d2 = { stages: [{ kind: 'goto' }, { kind: 'goto', checkpoint: true }, { kind: 'scene' }, { kind: 'goto', checkpoint: false }, { kind: 'choice' }] };
ok(isCheckpointStage(d2, 1), 'checkpoint: true forceert');
ok(!isCheckpointStage(d2, 3), 'checkpoint: false verbiedt');
ok(!isCheckpointStage(d2, 4), 'een keuze-stage nooit');
ok(!isCheckpointStage({ ...def, checkpoints: false }, 2), 'def.checkpoints=false zet het uit');
const heist = { heist: {}, stages: [{ kind: 'goto' }, { kind: 'scene' }, { kind: 'getaway', checkpoint: true }, { kind: 'goto' }] };
ok(isCheckpointStage(heist, 2) && isCheckpointStage(heist, 3), 'inbraak: ook per stap (aanpak, punten en deuren gaan mee)');
const vlucht = { heist: {}, stages: [{ kind: 'plan' }, { kind: 'goto' }, { kind: 'getaway' }, { kind: 'escape' }, { kind: 'shot' }] };
ok(resumeStageFor(vlucht, 4) === 2 && resumeStageFor(vlucht, 3) === 2, 'de vlucht over het water hervat bij de boot');
const vlieg = { stages: [{ kind: 'plane' }, { kind: 'airgates' }, { kind: 'landplane' }] };
ok(resumeStageFor(vlieg, 2) === 0 && resumeStageFor(vlieg, 1) === 0, 'ringen en landing hervatten bij het opstijgen');
// soorten stappen: een tocht per punt, M01 na de stunt, een race in zijn geheel
ok(checkpointStepKind({ type: 'checkpoint', waypoints: [{}, {}] }) === 'wp' && checkpointStepKind({ type: 'checkpoint', race: 'kei', waypoints: [{}] }) === null, 'tocht per punt, race niet');
ok(checkpointStepKind({ type: 'deliver', stunt: {} }) === 'deliver' && checkpointStepKind({ type: 'fatbike' }) === null, 'M01 na de stunt; de baan in zijn geheel');
ok(missionSteps({ type: 'checkpoint', waypoints: [{}, {}, {}] }).map((s) => s.resumeAt).join() === '0,1,2', 'elk punt hervat bij zichzelf');
ok(checkpointUsable({ type: 'checkpoint', waypoints: [{}, {}, {}] }, { step: 'wp', stageIndex: 2 }) && !checkpointUsable({ type: 'checkpoint', waypoints: [{}, {}] }, { step: 'stage', stageIndex: 1 }), 'een hervatpunt hoort bij de soort van de missie');
ok(checkpointUsable({ type: 'deliver', stunt: {} }, { step: 'deliver', stageIndex: 1 }) && !checkpointUsable({ type: 'stages', stages: [{ kind: 'goto' }, { kind: 'choice' }] }, { stageIndex: 1 }), 'rit na de stunt ja, keuzemenu nee');
ok(makeCheckpoint({ missionIndex: 1, stageIndex: 1, step: 'wp', heist: { approach: 'vermomd' }, chain: {} }).heist.approach === 'vermomd', 'het hervatpunt van een inbraak onthoudt de aanpak');
// zonder kosten: geen boete tijdens een missie
ok(missionFailFine(120, true) === 0 && missionFailFine(120, false) === 120 && missionFailFine(NaN, false) === 0, 'falen in een missie kost niets');

// --- momentopname en voortgang
const chain = { eggs: 80, eggWarn: 80, clockRate: 1.5, windowT: 12, hijacked: false, stopIndex: 2, rommel: 'x', timeLeft: 300 };
const cp = makeCheckpoint({ missionIndex: 8, stageIndex: 3, timeLeft: 300, chain, player: { x: 1, y: 2, angle: 0.5 }, vehicle: { x: 3, y: 4, angle: 1, inside: true } });
ok(cp.progress.eggs === 80 && cp.progress.clockRate === 1.5 && cp.progress.rommel === undefined, 'alleen bekende velden mee');
ok(cp.vehicle.inside && cp.player.x === 1 && cp.stageIndex === 3, 'plek en stage');
const nieuw = { timeLeft: 20, eggs: 100 };
applyCheckpointProgress(cp, nieuw);
ok(nieuw.eggs === 80 && nieuw.clockRate === 1.5 && nieuw.timeLeft === 300, 'voortgang en tijd terug');
const kort = { timeLeft: 5 };
applyCheckpointProgress(makeCheckpoint({ missionIndex: 1, stageIndex: 1, timeLeft: 7, chain: {} }), kort);
ok(kort.timeLeft === 45, 'minstens 45 s over');
const zonderKlok = { timeLeft: Infinity };
applyCheckpointProgress(makeCheckpoint({ missionIndex: 1, stageIndex: 1, timeLeft: Infinity, chain: {} }), zonderKlok);
ok(zonderKlok.timeLeft === Infinity, 'zonder tijdslimiet blijft oneindig');
ok(makeCheckpoint({ missionIndex: 1, stageIndex: 1, timeLeft: NaN, chain: {} }).timeLeft === null, 'NaN wordt null');
ok(makeCheckpoint({ missionIndex: 1, stageIndex: 1, timeLeft: 9, chain: {} }).vehicle === null, 'geen voertuig');
// #1294: de missietijd tot het hervatpunt gaat mee, anders was de medailletijd ('snel') makkelijker na een bewuste mislukking
const cpTijd = makeCheckpoint({ missionIndex: 1, stageIndex: 2, timeLeft: 100, chain: { run: { elapsed: 140 } } });
ok(cpTijd.elapsed === 140, 'het hervatpunt onthoudt de verstreken missietijd');
const hervat = { timeLeft: 300, run: { elapsed: 0 } };
applyCheckpointProgress(cpTijd, hervat);
ok(hervat.run.elapsed === 140, 'na hervatten loopt de missietijd door vanaf het hervatpunt', String(hervat.run.elapsed));
const zonderRun = { timeLeft: 300 };
applyCheckpointProgress(cpTijd, zonderRun);
ok(zonderRun.run === undefined, 'zonder run-object geen nieuw veld');
ok(makeCheckpoint({ missionIndex: 1, stageIndex: 1, timeLeft: 9, chain: { run: { elapsed: NaN } } }).elapsed === null, 'NaN-tijd wordt null');

// --- opslag: nooit terug naar een eerdere stage
const store = new Map();
ok(recordCheckpoint(store, { missionIndex: 5, stageIndex: 2 }), 'eerste bewaard');
ok(recordCheckpoint(store, { missionIndex: 5, stageIndex: 4 }) && store.get(5).stageIndex === 4, 'verder is nieuwer');
ok(!recordCheckpoint(store, { missionIndex: 5, stageIndex: 3 }) && store.get(5).stageIndex === 4, 'eerder wordt genegeerd');
ok(recordCheckpoint(store, { missionIndex: 6, stageIndex: 1 }) && store.size === 2, 'per missie een');

// --- grace
const g = createGrace();
ok(stepGrace(g, 1, 'near').state === 'ok', 'dichtbij is ok');
let r = stepGrace(g, 5, 'away');
ok(r.state === 'grace' && r.left === GRACE_S - 5 && g.active, 'weg: grace loopt');
r = stepGrace(g, 5, 'near');
ok(r.state === 'ok' && g.left === GRACE_S && !g.active, 'terug: grace vol');
for (let t = 0; t < GRACE_S - 1; t++) r = stepGrace(g, 1, 'away');
ok(r.state === 'grace', 'bijna op');
r = stepGrace(g, 1.5, 'away');
ok(r.state === 'fail' && r.left === 0, 'op: mislukt');
ok(stepGrace(createGrace(), 0, 'gone').state === 'fail', 'kapot of weg: direct');
ok(GRACE_S >= 20 && GRACE_S <= 30, 'grace 20 tot 30 s');
const g3 = createGrace();
stepGrace(g3, 10, 'away'); stepGrace(g3, 0, 'near');
ok(stepGrace(g3, 24, 'away').state === 'grace', 'na terugkeer begint de klok opnieuw');

// --- Opnieuw-aanbod
const o = createRetryOffer(7, 100);
const o0 = createRetryOffer(7, 100);
ok(retryOfferLive(o, 100) && retryOfferLive(o, 100 + RETRY_OFFER_S - 1) && !retryOfferLive(o, 100 + RETRY_OFFER_S), 'aanbod verloopt');
o.done = true;
ok(!retryOfferLive(o, 101) && !retryOfferLive(null, 0), 'klaar of leeg');
ok(RETRY_KEYS.includes('enter') && RETRY_KEYS.includes('e'), 'Enter en E (pad en touch sturen E)');

// --- party naar de startplek (hergebruik van storytravel)
const w = { player: { x: 0, y: 0, vx: 3, vy: 3, inVehicle: { x: 0, y: 0, speed: 20 } }, companion: { state: 'ok', x: 9, y: 9, vx: 1, vy: 1 } };
placeParty(w, { x: 100, y: 50 });
ok(w.player.x === 100 && w.player.vx === 0 && w.player.inVehicle.x === 100 && w.player.inVehicle.speed === 0, 'speler en voertuig');
ok(w.companion.x === 101.5 && w.companion.y === 50, 'metgezel ernaast');
const w2 = { player: { x: 0, y: 0, vx: 0, vy: 0 }, companion: { state: 'dead', x: 9, y: 9 } };
placeParty(w2, { x: 5, y: 5 });
ok(w2.companion.x === 9, 'dode metgezel blijft');
ok(typeof applyTravel === 'function', 'applyTravel blijft bestaan');

// --- bedrading in missions.js (#1298: bronregex nodig; pure logica hierboven gedekt) -------
const read = (p) => fs.readFileSync(new URL(`../game/js/${p}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const m = read('missions.js');
ok(/from '\.\/missioncheckpoint\.js'/.test(m), 'missions.js importeert missioncheckpoint');
ok(/saveCheckpoint\(world, def, k\);\n\}/.test(m), 'checkpoint wordt aan het eind van enterStage bewaard');
ok(/saveCheckpoint\(world, def, chainState\(\)\.wpIndex, 'wp'\)/.test(m) && /saveCheckpoint\(world, def, 1, 'deliver'\)/.test(m), 'een tocht en de rit van M01 bewaren ook');
ok(/restoreHeistState\(cp\.heist\)/.test(m) && /vehicleToCheckpoint\(world, v, cp\)/.test(m), 'inbraakstand en voertuig gaan mee naar het hervatpunt');
ok(/missionFailFine\(moneyPenalty, isMissionActive\(\)\)/.test(read('world.js')), 'geen boete bij falen in een missie');
// #492: de keten komt nu uit de houder per groep (chainState())
ok(/if \(chainState\(\)\.resume\) resumeFromCheckpoint\(world, def\);\n\s+else enterStage\(world, def, 0\);/.test(m), 'hervatten bij het starten van de stages');
ok(/chainState\(\)\.checkpoints\.delete\(i\)/.test(m), 'succes wist het checkpoint');
ok(/chainState\(\)\.checkpoints\.clear\(\)/.test(m), 'laden wist de checkpoints');
ok(/chainState\(\)\.retry = chainState\(\)\.defs\[chainState\(\)\.index\][^\n]*createRetryOffer/.test(m), 'falen biedt Opnieuw aan');
ok(/updateRetry\(dt, world, def\);\n\n\s+if \(chainState\(\)\.phase === 'cooldown'\)/.test(m), 'Opnieuw wordt elke frame bijgehouden');
ok(/stepGrace\(g, dt, far \? 'away' : 'near'\)/.test(m), 'verlaten voertuig geeft grace');
ok(/if \(mee\) chainState\(\)\.completed\.add\(chainState\(\)\.index\)/.test(m), 'opdracht van een gast: alleen met J van de gastheer telt hij als geklaard (#452)');
ok(/sluitGastStart\(world, mee\)/.test(m), 'en zijn eigen keten blijft staan als hij toekeek (#452)');
ok(/wrecked \|\| v\.disabled\) return vf\.wrecked/.test(m), 'kapot blijft direct falen');
ok(/placeParty\(world, def\.start\)/.test(m), 'Opnieuw zet de groep op de startplek');
// #985 punt 16: de hint verdween na 40 s en dan was de startmarker de enige weg terug. Overzicht
// heeft nu dezelfde actie als Enter, via een pure check en één functie die de fade start.
ok(/export function retryBeschikbaar\(\)/.test(m) && /st\.retry && retryOverzichtLive\(st\.retry, st\.index\)/.test(m), 'het aanbod is als pure check beschikbaar');
// review 21-11: Overzicht verliep na dezelfde 40 s als de Enter-hint, terwijl de changelog het tegendeel belooft; en de herstart sloeg de bewakers van Enter over
ok(retryOverzichtLive(o0, 7) && !retryOverzichtLive(o0, 8) && !retryOverzichtLive(null, 7), 'Overzicht: het aanbod hoort bij de laatste missie');
ok(retryOverzichtLive(o0, 7) && !retryOfferLive(o0, 100 + RETRY_OFFER_S + 500), 'na de 40 s van de hint blijft de rij in Overzicht bestaan');
ok(!retryOverzichtLive({ ...o0, done: true }, 7), 'een afgehandeld aanbod is weg');
ok(/\n  if \(!retryOfferLive\(r, world\.time\)\) return;/.test(m) && !/r\.missionIndex !== chainState\(\)\.index \|\| !retryOfferLive/.test(m), 'updateRetry wist het aanbod niet meer na 40 s, alleen de hint verdwijnt');
ok(/export function herstartBlokkade\(world\)/.test(m) && /herstartBlokkade\(world\)\) return false;/.test(m), 'herstartMissie gebruikt dezelfde bewakers als Enter');
for (const b of ['isCinematicActive()', 'world.pendingRespawn', "gateCheck(world, 'missie')"]) ok(m.slice(m.indexOf('export function herstartBlokkade')).split('\n').slice(0, 10).join('\n').includes(b), 'herstartBlokkade bewaakt ' + b);
ok(/else status\(herstartBlokkade\(world\)/.test(read('pausemenu.js')), 'de knop zegt waarom het nu niet kan');
ok(/export function herstartMissie\(world\)/.test(m) && /st\.retry\.fade = RETRY_FADE_S/.test(m) && /respawnFade\(1, 350\)/.test(m), 'herstart doet hetzelfde als Enter');
const pmSrc = fs.readFileSync(new URL('../game/js/pausemenu.js', import.meta.url), 'utf8');
ok(/retryBeschikbaar\(\)\) return \{ title: .*herstart: true \}/.test(pmSrc), 'Overzicht toont de herstart na een mislukking');
ok(/a === 'mission-retry'/.test(pmSrc) && /herstartMissie\(world\)/.test(pmSrc), 'en de knop roept die functie aan');
const todui = fs.readFileSync(new URL('../game/js/todoui.js', import.meta.url), 'utf8');
ok(/extra\.stop\.herstart/.test(todui) && /data-action="mission-retry"/.test(todui), 'de rij heet "Opnieuw beginnen", niet "Missie stoppen"');
{
  // #1294: na de fade van Opnieuw beginnen opnieuw de bewakers; begon er intussen iets, dan geen verplaatsing en de herkansing blijft
  const ur = m.slice(m.indexOf('function updateRetry('), m.indexOf('function updateRetry(') + 900);
  const bewaker = ur.indexOf('if (herstartBlokkade(world)) { r.fade = null;'), plaats = ur.indexOf('placeParty(world, def.start)');
  ok(bewaker > 0 && plaats > bewaker, 'updateRetry kijkt na de fade nog eens naar herstartBlokkade, vóór placeParty');
}
ok(/kind: 'getaway', checkpoint: true/.test(m), 'M06: checkpoint bij de vlucht na de lege vitrine');
const saves = read('savegame.js') + read('savemigrate.js');
ok(!/checkpoints/.test(saves), 'checkpoints staan niet in de save (tijdelijk, save/laad breekt niets)');

console.log(`${n - fails}/${n} missioncheckpoint_test`);
process.exit(fails ? 1 : 0);
