// #800: de moeilijkheidsstand op alle medaille-activiteiten. Per activiteit: de stand wordt bij de
// start gelezen en vastgezet, de medailledrempels schalen met de stand, een tijdslimiet schaalt waar
// die er is, en de records lezen en schrijven de sleutel van die stand. Standaard houdt exact het
// oude gedrag. Pure regels worden echt getest; waar de activiteit een DOM/THREE-laag heeft, toetst
// een broncheck hetzelfde pad.
//   node scripts/activiteiten_moeilijkheid_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DIFFICULTY_MODES, difficultyRecordKey, scaleTarget, scaleTimeLimit } from '../game/js/difficulty.js';
import { medalFrom, medalThresholds } from '../game/js/minigamekit.js';
import { courseMedal as discCourseMedal, MEDAL_REL, DISC_HOLES } from '../game/js/discgolfrules.js';
import { roundMedal, ctpRound, MEDAL_REL_18, CTP_MEDAL_AT } from '../game/js/discgolfext.js';
import { courseMedal as puttCourseMedal, MEDAL_REL as PUTT_MEDAL_REL } from '../game/js/puttinglogic.js';
import { hengelMedal, MEDAL_AT as HENGEL_MEDAL_AT } from '../game/js/hengelrules.js';
import { pannenkoekMedal, createPan, MEDAL_AT as PAN_MEDAL_AT } from '../game/js/pannenkoekrules.js';
import { carillonMedal } from '../game/js/carillonrules.js';
import { createWalk, walkMedal } from '../game/js/wandelrules.js';
import { climbMedal, MEDAL_AT as CLIMB_MEDAL_AT } from '../game/js/climbrules.js';
import { swimMedal, MEDAL_AT as SWIM_MEDAL_AT } from '../game/js/swimrules.js';
import { skiMedal, MEDAL_AT as SKI_MEDAL_AT } from '../game/js/skirules.js';
import { startService, MEDAL_AT as MACHINIST_MEDAL_AT } from '../game/js/machinistrules.js';
import { maakDienst, uitslagUitPunten, MEDAILLE_AT } from '../game/js/simdienst.js';
import { regattaMedaille } from '../game/js/zeilrules.js';
import { driftMedal } from '../game/js/drift.js';
import { createRun as createBikeRun, medalFor as bikeMedalFor } from '../game/js/skatefietsrules.js';

const ROOT = new URL('../game/js/', import.meta.url);
const lees = (f) => fs.readFileSync(new URL(f, ROOT), 'utf8');
let n = 0, bad = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { bad++; console.log('FAIL', naam, '\n  ', String(e.message || e).split('\n')[0]); } };

const standaard = 'standaard';
const los = 'ontspannen';
const streng = 'uitdagend';

// --- de centrale route: minigamekit.medalFrom --------------------------------
t('medalFrom schaalt de drempels met de stand; standaard blijft gelijk', () => {
  const at = [1200, 3200, 6500];
  assert.equal(medalFrom(1200, at, false), 1, 'standaard: de oude drempel');
  assert.equal(medalFrom(1200, at, false, standaard), 1);
  assert.equal(medalFrom(1000, at, false, standaard), 0);
  assert.equal(medalFrom(1000, at, false, los), 1, 'ontspannen haalt brons eerder');
  assert.equal(medalFrom(1000, at, false, streng), 0);
  assert.deepEqual(medalThresholds(at, standaard), at);
  assert.ok(medalThresholds(at, los, false)[0] < at[0], 'punten: makkelijker is lager');
  assert.ok(medalThresholds([38], los, true)[0] > 38, 'tijd: makkelijker is hoger');
});

// --- discgolf ---------------------------------------------------------------
t('discgolf: medailles per stand (lager is beter) en standaard gelijk aan oud', () => {
  assert.equal(discCourseMedal(6), 1);
  assert.equal(discCourseMedal(0), 2);
  assert.equal(discCourseMedal(-2), 3);
  assert.equal(discCourseMedal(7, los), 1, 'ontspannen: 7 boven par haalt brons');
  assert.equal(discCourseMedal(7, standaard), 0);
  assert.equal(discCourseMedal(6, streng), 0, 'uitdagend: brons tot 4,8 → 6 valt erbuiten');
  assert.equal(roundMedal(12, 18), 1);
  assert.equal(roundMedal(12, 18, los), 1);
  assert.equal(roundMedal(14, 18, los), 1, 'ontspannen: de volle ronde haalt brons tot 15');
  assert.equal(ctpRound([10, 30, 35], standaard).medal, 1);
  assert.equal(ctpRound([14, 30, 35], standaard).medal, 0);
  assert.equal(ctpRound([14, 30, 35], los).medal, 1, 'ontspannen: dichtbij-brons is lager');
  assert.deepEqual(CTP_MEDAL_AT, [90, 150, 210]);
  assert.deepEqual(MEDAL_REL, [6, 1, -2], 'de oude drempels staan er nog');
  assert.equal(scaleTarget(MEDAL_REL_18[0], los, true), 15);
  void DISC_HOLES;
});

// --- pitch & putt -----------------------------------------------------------
t('pitch & putt: medailles per stand en standaard gelijk aan oud', () => {
  assert.equal(puttCourseMedal(7), 1);
  assert.equal(puttCourseMedal(8, los), 1, 'ontspannen: bronze ruimt op');
  assert.equal(puttCourseMedal(8, standaard), 0);
  assert.equal(puttCourseMedal(6, streng), 0);
  assert.deepEqual(PUTT_MEDAL_REL, [7, 3, 0]);
});

// --- hengelen ---------------------------------------------------------------
t('hengelen: de kg-drempel schaalt en de wedstrijdduur ook', () => {
  assert.equal(hengelMedal(4.5, standaard), 1);
  assert.equal(hengelMedal(4.5, los), 1, 'ontspannen: brons begint lager (3,2 kg)');
  assert.equal(hengelMedal(4.5, streng), 0, 'uitdagend: brons begint bij 5 kg');
  assert.equal(scaleTimeLimit(90, los), Math.round(90 * 1.35));
  assert.deepEqual(HENGEL_MEDAL_AT, [4, 7.5, 12]);
});

// --- pannenkoekenschip ------------------------------------------------------
t('pannenkoek: punten, duur en de stand in de pan', () => {
  assert.equal(pannenkoekMedal(400), 1);
  assert.equal(pannenkoekMedal(350, standaard), 0);
  assert.equal(pannenkoekMedal(350, los), 1, 'ontspannen: brons begint bij 320');
  assert.equal(createPan(() => 0.5).left, 120, 'standaard: twee minuten');
  assert.equal(createPan(() => 0.5, los).left, scaleTimeLimit(120, los));
  assert.equal(createPan(() => 0.5).mode, standaard);
  assert.deepEqual(PAN_MEDAL_AT, [400, 700, 1000]);
});

// --- carillon ---------------------------------------------------------------
t('carillon: de nauwkeurigheidsdrempel schaalt met de stand', () => {
  const st = (perfect, good = 0, late = 0, wrong = 0) => ({ perfect, good, late, wrong, notes: { length: 10 } });
  assert.equal(carillonMedal(st(5, 5)), 2, '80% is standaard zilver');
  assert.equal(carillonMedal(st(5, 5), los), 3, 'ontspannen: goud al bij 73,6%');
  assert.equal(carillonMedal(st(5, 5), streng), 1, 'uitdagend: zilver begint bij 93,75%');
});

// --- wandeling --------------------------------------------------------------
t('wandeling: het wandeltempo schaalt per stand', () => {
  const s = createWalk([], standaard);
  Object.assign(s, { phase: 'done', dist: 180, t: 100 }); // 1,8 m/s
  assert.equal(walkMedal(s), 1, 'standaard brons');
  s.mode = los;
  assert.equal(walkMedal(s), 1, 'ontspannen brons begint lager (1,28 m/s)');
  s.mode = streng;
  assert.equal(walkMedal(s), 0, 'uitdagend brons begint bij 2,0 m/s');
  s.mode = standaard;
  assert.equal(walkMedal(s), 1);
});

// --- klimtoren / zwembad / waterski ----------------------------------------
t('tijd- en puntdrempels per stand, standaard gelijk aan oud', () => {
  assert.equal(climbMedal(70), 1);
  assert.equal(climbMedal(70, los), 1);
  assert.equal(climbMedal(70, streng), 0, 'uitdagend: brons tot 64 s');
  assert.equal(swimMedal(90), 1);
  assert.equal(swimMedal(90, streng), 0, 'uitdagend: brons tot 80 s');
  assert.equal(skiMedal(600), 0);
  assert.equal(skiMedal(600, los), 1, 'ontspannen: brons al bij 520 punten');
  assert.deepEqual(CLIMB_MEDAL_AT, [80, 48, 30]);
  assert.deepEqual(SWIM_MEDAL_AT, [100, 76, 64]);
  assert.deepEqual(SKI_MEDAL_AT, [650, 1300, 2200]);
});

// --- machinist / simdienst --------------------------------------------------
t('machinist: de dienst zet de stand vast en de uitslag volgt hem', () => {
  const base = { stops: [{ s: 100, name: 'A' }, { s: 400, name: 'B' }], c: 0, dir: 1, vmax: 20, time: 0, mode: los };
  const svc = startService(base);
  assert.equal(svc.mode, los);
  assert.equal(scaleTarget(MACHINIST_MEDAL_AT[0], los, false), 40);
  assert.equal(medalFrom(45, MACHINIST_MEDAL_AT, false, standaard), 0);
  assert.equal(medalFrom(45, MACHINIST_MEDAL_AT, false, los), 1, 'ontspannen: brons bij 40 punten');
});

t('simdienst: maxTijd en medaille per stand', () => {
  const d = maakDienst({ vervoer: 'bus', halten: [{ x: 0, y: 0 }], maxTijd: 100, mode: los });
  assert.equal(d.mode, los);
  assert.equal(d.maxTijd, scaleTimeLimit(100, los));
  assert.equal(maakDienst({ vervoer: 'bus', halten: [] }).maxTijd, null);
  assert.equal(uitslagUitPunten('bus', 60, { mode: standaard }).medaille, 1);
  assert.equal(uitslagUitPunten('bus', 60, { mode: los }).medaille, 2, 'ontspannen: zilver bij 60');
  assert.equal(uitslagUitPunten('bus', 60, { mode: streng }).medaille, 0);
  assert.equal(uitslagUitPunten('bus', 50, { mode: standaard }).medaille, 0);
  assert.equal(uitslagUitPunten('bus', 50, { mode: los }).medaille, 1, 'ontspannen: brons bij 44 punten');
  assert.deepEqual(MEDAILLE_AT, [55, 75, 92]);
});

// --- regatta ---------------------------------------------------------------
t('regatta: de medaillefactoren schalen met de stand', () => {
  const r = (tijd) => ({ klaar: true, tijd, richttijd: 240 });
  assert.equal(regattaMedaille(r(260)), 2, 'standaard zilver');
  assert.equal(regattaMedaille(r(260), los), 1, 'ontspannen: goud al tot 1,25× de richttijd');
  assert.equal(regattaMedaille(r(260), streng), 3, 'uitdagend: zilver tot 1,0× → brons');
  assert.equal(regattaMedaille(r(350)), 3, 'standaard brons');
  assert.equal(regattaMedaille(r(350), los), 2);
  assert.equal(regattaMedaille(r(350), streng), 0, 'uitdagend: brons tot 1,28× → net erbuiten');
});

// --- driftzone / fietsronde -------------------------------------------------
t('driftzone en fietsronde schalen hun drempels en duur', () => {
  const at = [1500, 3500, 7000];
  assert.equal(driftMedal(1500, at), 1);
  assert.equal(driftMedal(1400, at), 0);
  assert.equal(driftMedal(1400, at, los), 1, 'ontspannen: brons bij 1200 punten');
  assert.equal(driftMedal(1400, at, streng), 0);
  const bike = createBikeRun();
  assert.equal(bike.limit, 60, 'standaard: een minuut');
  assert.equal(createBikeRun(los).limit, Math.round(60 * 1.35));
  assert.equal(bikeMedalFor(150), 'brons');
  assert.equal(bikeMedalFor(140), null);
  assert.equal(bikeMedalFor(140, los), 'brons', 'ontspannen: brons al bij 120');
  assert.equal(bikeMedalFor(150, streng), null, 'uitdagend: brons bij 187,5');
});

// --- de activiteitsbestanden: stand gelezen, drempel geschaald, record per stand -------------
const ACTIVITEITEN = [
  ['discgolf.js', [/difficulty: cleanDifficulty\(getSettings\(\)\.difficulty\)/, /courseMedal\(t\.rel, g\.difficulty\)/, /roundMedal\(t\.rel, COURSE\.length, g\.difficulty\)/, /difficultyRecordKey\(g\.difficulty, mode\.rec\)/]],
  ['discgolfext.js', [/roundMedal = \(rel, holes, mode = 'standaard'\)/, /ctpRound\(dists, mode = 'standaard'\)/]],
  ['discgolfrules.js', [/courseMedal = \(rel, mode = 'standaard'\)/]],
  ['puttinglogic.js', [/courseMedal = \(rel, mode = 'standaard'\)/]],
  ['pitchputt.js', [/difficulty: cleanDifficulty\(getSettings\(\)\.difficulty\)/, /courseMedal\(t\.rel, g\.difficulty\)/, /difficultyRecordKey\(g\.difficulty, 'pitchputt'\)/]],
  ['carbid.js', [/difficulty: cleanDifficulty\(getSettings\(\)\.difficulty\)/, /medalOf\(g\.score, g\.difficulty\)/, /difficultyRecordKey\(g\.difficulty, 'carbid'\)/]],
  ['kermis.js', [/scaleTimeLimit\(RIDE_S, difficulty\)/, /medalOf\(g\.score, g\.difficulty\)/, /difficultyRecordKey\(g\.difficulty, 'botsauto'\)/]],
  ['hengelen.js', [/duur: scaleTimeLimit\(HENGEL\.duration, difficulty\)/, /hengelMedal\(s\.kg, g\.difficulty\)/, /difficultyRecordKey\(g\.difficulty, 'hengelen'\)/]],
  ['hengelrules.js', [/hengelMedal = \(kg, mode = 'standaard'\)/]],
  ['klimtoren.js', [/difficulty: cleanDifficulty\(getSettings\(\)\.difficulty\)/, /climbMedal\(time, g\.difficulty\)/, /difficultyRecordKey\(g\.difficulty, 'klimtoren'\)/]],
  ['climbrules.js', [/climbMedal = \(t, mode = 'standaard'\)/]],
  ['zwembad.js', [/difficulty: cleanDifficulty\(getSettings\(\)\.difficulty\)/, /swimMedal\(time, g\.difficulty\)/, /difficultyRecordKey\(g\.difficulty, 'zwembad'\)/]],
  ['swimrules.js', [/swimMedal = \(t, mode = 'standaard'\)/]],
  ['pannenkoek.js', [/createPan\(Math\.random, difficulty\)/, /pannenkoekMedal\(s\.points, g\.difficulty\)/, /difficultyRecordKey\(g\.difficulty, 'pannenkoek'\)/]],
  ['pannenkoekrules.js', [/pannenkoekMedal = \(p, mode = 'standaard'\)/, /scaleTimeLimit\(PAN\.duration, mode\)/]],
  ['waterski.js', [/difficulty: cleanDifficulty\(getSettings\(\)\.difficulty\)/, /skiMedal\(score, g\.difficulty\)/, /difficultyRecordKey\(g\.difficulty, 'waterski'\)/]],
  ['skirules.js', [/skiMedal = \(p, mode = 'standaard'\)/]],
  ['carillon.js', [/cleanDifficulty\(getSettings\(\)\.difficulty\)/, /carillonMedal\(s, g\.difficulty\)/, /difficultyRecordKey\(g\.difficulty, 'carillon-'/]],
  ['carillonrules.js', [/carillonMedal = \(st, mode = 'standaard'\)/]],
  ['wandeling.js', [/createWalk\(PTS, difficulty\)/, /difficultyRecordKey\(r\.difficulty, 'wandeling'\)/]],
  ['wandelrules.js', [/createWalk\(pts = routePoints\(\), mode = 'standaard'\)/, /st\.mode \|\| 'standaard'/]],
  ['regatta.js', [/difficulty: cleanDifficulty\(getSettings\(\)\.difficulty\)/, /regattaMedaille\(rr, r\.difficulty\)/, /difficultyRecordKey\(r\.difficulty, plas \? PLAS\.record : 'regatta'\)/]],
  ['zeilrules.js', [/scaleTarget\(x, mode, true\)/]],
  ['kartbaan.js', [/difficulty: cleanDifficulty\(getSettings\(\)\.difficulty\)/, /difficultyRecordKey\(g\.difficulty, 'kart-race'\)/, /difficultyRecordKey\(g\.difficulty, 'kart-lap'\)/]],
  ['ringrace.js', [/scaleTimeLimit\(LIMIT, difficulty\)/, /difficultyRecordKey\(r\.difficulty, 'ringrace'\)/]],
  ['padel.js', [/difficulty: cleanDifficulty\(getSettings\(\)\.difficulty\)/, /difficultyRecordKey\(g\.difficulty, 'padel'\)/]],
  ['driftzone.js', [/const mode = cleanDifficulty\(getSettings\(\)\.difficulty\)/, /driftMedal\(pts, DRIFT_MEDAL_AT, mode\)/, /difficultyRecordKey\(mode, 'drift-' \+ zone\.id\)/]],
  ['drift.js', [/driftMedal\(score, at, mode = 'standaard'\)/]],
  ['skatefiets.js', [/createRun\(cleanDifficulty\(getSettings\(\)\.difficulty\)\)/, /medalFor\(r\.score, r\.mode\)/, /difficultyRecordKey\(r\.mode, 'skatefiets'\)/]],
  ['skatefietsrules.js', [/scaleTimeLimit\(RUN_S, mode\)/, /medalFor\(score, mode = 'standaard'\)/]],
  ['todo.js', [/difficultyRecordKey\(cleanDifficulty\(getSettings\(\)\.difficulty\), id\)/]],
  ['machinist.js', [/cleanDifficulty\(getSettings\(\)\.difficulty\)/, /dienst: dienst\(cab\), mode,/, /mode: svc\.mode/]],
  ['machinistrules.js', [/medalFrom\(score, MEDAL_AT, false, svc\.mode\)/, /mode = 'standaard'/]],
  ['simdienst.js', [/mode = 'standaard'/, /scaleTimeLimit\(maxTijd, mode\)/, /medalFrom\(p, MEDAILLE_AT, false, mode\)/]],
  ['activities.js', [/cleanDifficulty\(getSettings\(\)\.difficulty\)/, /cfg\.maak\(w, v, mode\)/]],
  ['postgame.js', [/difficulty: stand\(\)/, /difficultyRecordKey\(r\.difficulty, def\.id\)/, /difficultyRecordKey\(stand\(\), s\.def\.id\)/]],
  ['pg_bruggenrace.js', [/scaleTarget\(len \/ \(JELLE_PACE \* 1\.07\), run\.difficulty, true\)/, /scaleTimeLimit\(LIMIT, run\.difficulty\)/]],
  ['pg_koe.js', [/scaleTarget\(S\.dist \/ 13 \+ S\.dist \/ 8\.2 \+ 25, run\.difficulty, true\)/, /scaleTimeLimit\(LIMIT, run\.difficulty\)/]],
  ['pg_skutsje.js', [/scaleTimeLimit\(LIMIT, run\.difficulty\)/, /scaleTarget\(GOLD_MARGIN, run\.difficulty, false\)/]],
  ['pg_fierljep.js', [/scaleTarget\(GOLD_BONUS, run\.difficulty, false\)/]],
  ['pg_foodtruck.js', [/scaleTimeLimit\(SHIFT_S, run\.difficulty\)/, /\[3, 6, 8\]\.map\(\(v\) => Math\.round\(scaleTarget\(v, run\.difficulty, false\)\)\)/]],
];
t('elke medaille-activiteit leest de stand, schaalt de drempel en gebruikt de recordsleutel', () => {
  for (const [file, patronen] of ACTIVITEITEN) {
    const src = lees(file);
    for (const p of patronen) assert.match(src, p, `${file} mist ${p}`);
  }
});

// --- records: standaard houdt de bestaande sleutel, de standen zijn gescheiden ---------------
const RECORD_IDS = [
  'discgolf', 'discgolf-achterkant', 'discgolf-achttien', 'discgolf-dichtbij', 'pitchputt', 'carbid', 'botsauto',
  'hengelen', 'klimtoren', 'zwembad', 'pannenkoek', 'waterski', 'carillon-broeder', 'wandeling', 'regatta', 'ringrace',
  'kart-race', 'kart-lap', 'padel', 'skatepark', 'drift-oost', 'skatefiets', 'bruggen', 'koe', 'skutsje', 'fierljep', 'fjord',
];
t('records zijn per stand gescheiden en standaard houdt de oude sleutel', () => {
  for (const id of RECORD_IDS) {
    const keys = DIFFICULTY_MODES.map((m) => difficultyRecordKey(m, id));
    assert.equal(new Set(keys).size, 3, `${id}: drie sleutels`);
    assert.equal(difficultyRecordKey(standaard, id), id, `${id}: standaard = oude sleutel`);
  }
});

// --- de stand wordt bij de start vastgezet, niet per frame gelezen ---------------------------
// De bronchecks hierboven dekken dat per activiteit: de start leest cleanDifficulty(getSettings())
// of krijgt de stand als eigenschap mee; de ronde gebruikt daarna alleen die eigenschap.

console.log(bad ? `activiteiten_moeilijkheid_test: ${n - bad}/${n} ok` : `activiteiten_moeilijkheid_test: ${n}/${n} ok`);
process.exitCode = bad ? 1 : 0;
