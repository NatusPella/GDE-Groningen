// Meer tijd (hulpoptie helpTime, assist.js) geldt ook voor de bijbaanklok en de solo-minigames (golf5-h4). Pure rekenkern plus bronscans.
//   node scripts/meertijd_test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { klokFactor, klokDt } from '../game/js/bijbaanklok.js';
import { scaleTimeLimit, scaleTimeLimitHelp } from '../game/js/difficulty.js';
import { scaleTime } from '../game/js/assist.js';
import { runSeconds as trickSeconds } from '../game/js/skatetricks.js';
import { runSeconds as fietsSeconds } from '../game/js/skatefietsrules.js';

let failed = 0;
const t = (naam, f) => { try { f(); console.log('ok  ' + naam); } catch (e) { failed++; console.log('FAIL ' + naam + '\n  ' + e.message); } };
const src = (p) => readFileSync(new URL('../game/js/' + p, import.meta.url), 'utf8');

t('de klok van wie het spel opende volgt zijn eigen factor, die van een gast die van die gast', () => {
  assert.equal(klokFactor(0, 2, { 1: 1.5 }), 2);
  assert.equal(klokFactor(1, 1, { 1: 1.5 }), 1.5, 'een gast met Meer tijd krijgt zijn tijd, ook als de host niets heeft');
  assert.equal(klokFactor(2, 2, { 1: 1.5 }), 1, 'een gast zonder melding: gewone klok');
  assert.equal(klokFactor(1, 1, null), 1);
  assert.equal(klokFactor(1, 1, { 1: 99 }), 4, 'begrensd op HELPTIJD_MAX');
});
t('klokDt: met factor 2 gaat de klok half zo snel af, zonder factor ongewijzigd', () => {
  assert.equal(klokDt(0.5, 2), 0.25); assert.equal(klokDt(0.5, 1), 0.5); assert.equal(klokDt(0.5, 0.5), 0.5);
});
t('scaleTimeLimitHelp: eerst Meer tijd, dan de stand; zonder settings gewoon scaleTimeLimit', () => {
  assert.equal(scaleTimeLimitHelp(120, 'standaard', { helpTime: 'heel ruim' }), 240);
  assert.equal(scaleTimeLimitHelp(120, 'standaard', { helpTime: 'uit' }), 120);
  assert.equal(scaleTimeLimitHelp(120, 'standaard'), scaleTimeLimit(120, 'standaard'));
  assert.equal(scaleTimeLimitHelp(120, 'ontspannen', { helpTime: 'ruim' }), scaleTimeLimit(scaleTime(120, { helpTime: 'ruim' }), 'ontspannen'), 'zelfde volgorde als missions.js');
  assert.equal(scaleTimeLimitHelp(Infinity, 'standaard', { helpTime: 'ruim' }), Infinity, 'geen limiet blijft geen limiet');
});
t('de rondes van skatetricks en skatefiets rekken mee', () => {
  assert.equal(trickSeconds('standaard', { helpTime: 'ruim' }), 135); assert.equal(trickSeconds('standaard'), 90);
  assert.equal(fietsSeconds('standaard', { helpTime: 'heel ruim' }), 120); assert.equal(fietsSeconds('standaard'), 60);
});
t('bron: de bijbaanklok loopt door klokDt en de wedstrijden geven geen settings mee', () => {
  assert.match(src('sidejobs.js'), /c\.timeLeft -= klokDt\(dt, klokFactorVan\(w, c\.owner\)\)/);
  assert.doesNotMatch(src('sidejobs.js'), /c\.timeLeft -= dt;/, 'de kale aftelling is weg');
  assert.match(src('sidejob_bezorger.js'), /d\.decay = 100 \/ \(Math\.max\(budget \* tight, vloer\) \* klokFactorVan\(world, c\.owner\)\)/);
  assert.match(src('hengelen.js'), /online \? scaleTimeLimit\(HENGEL\.duration, mode\) : scaleTimeLimitHelp\(/, 'hengelen: tegen anderen geen Meer tijd');
  assert.match(src('pannenkoek.js'), /online \? PAN\.duration : scaleTimeLimitHelp\(/);
  assert.match(src('skatepark.js'), /online \? Math\.round\(runSeconds\(mode\) \/ WED_RUNS\) : runSeconds\(mode, getSettings\(\)\)/);
  assert.doesNotMatch(src('pvparena.js'), /scaleTimeLimitHelp/, 'PvP: voor iedereen dezelfde klok');
});
t('de heli-opdracht (#1655): de klok loopt door klokDt', () => {
  assert.match(src('helirun.js'), /r\.timeLeft -= klokDt\(dt, klokFactorVan\(null, 0\)\)/);
});
console.log(failed ? `meertijd_test: ${failed} mislukt` : 'meertijd_test: ok');
process.exit(failed ? 1 : 0);
