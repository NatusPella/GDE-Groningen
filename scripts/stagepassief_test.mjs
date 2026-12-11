// De passief-regel van de verhaal-scorekaart (scripts/lib/stagepassief.mjs, G17 #1460): goto, hold, scene en board zijn passief, tenzij
// eggs, pursuer, limit, watch, mud of fireworks er spel aan hangen. Plus: de vlaggen bestaan echt in de stage-motor (missions.js), en
// M09 (eieren) en M10 (de limo achter je) tellen niet meer als 100% passief.
//   node scripts/stagepassief_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { actiefDoor, isPassief, tel, ACTIEVE_VLAGGEN } from './lib/stagepassief.mjs';

let n = 0, fout = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { fout++; console.log('FAIL', naam, '\n  ', e.message); } };

t('kale goto, hold, scene en board zijn passief; een andere soort is actief', () => {
  for (const kind of ['goto', 'hold', 'scene', 'board']) assert.equal(isPassief({ kind }), true, kind);
  for (const kind of ['chase', 'convoy', 'timing', 'choice', 'fuse', 'boatchase']) assert.equal(actiefDoor({ kind }), 'soort', kind);
  assert.equal(actiefDoor(null), 'soort');
});
t('pursuer, limit, watch en mud maken een goto actief; fireworks een hold', () => {
  assert.equal(actiefDoor({ kind: 'goto', pursuer: { model: 'limo' } }), 'pursuer');
  assert.equal(actiefDoor({ kind: 'goto', limit: 150 }), 'limit');
  assert.equal(actiefDoor({ kind: 'goto', watch: { guards: 1 } }), 'watch');
  assert.equal(actiefDoor({ kind: 'goto', mud: true }), 'mud');
  assert.equal(actiefDoor({ kind: 'hold', fireworks: { every: [2, 4] } }), 'fireworks');
  assert.equal(isPassief({ kind: 'goto', limit: 0 }), true, 'een limiet van 0 is geen klok');
  assert.equal(isPassief({ kind: 'scene', limit: 30 }), true, 'een vlag hoort bij zijn eigen soort');
});
t('eggs op de missie: goto en hold vanaf stap from zijn actief, daarvoor niet', () => {
  const def = { eggs: { from: 1 }, stages: [{ kind: 'goto' }, { kind: 'goto' }, { kind: 'hold' }, { kind: 'scene' }] };
  assert.deepEqual(def.stages.map((s, i) => actiefDoor(s, def, i)), [null, 'eggs', 'eggs', null]);
  assert.deepEqual(tel(def), { stages: 4, passief: 2, aandeel: 0.5, vlaggen: { eggs: 2 } });
});
t('elke vlag van de regel bestaat in de stage-motor (missions.js, heist.js)', () => {
  const src = ['missions.js', 'heist.js'].map((f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8')).join(' '); // post en distract leest heist.js
  for (const k of [...Object.values(ACTIEVE_VLAGGEN).flat(), 'eggs']) assert.ok(new RegExp(`\\b(st|def|q|stage)\\.${k}\\b`).test(src), `${k} wordt in missions.js en heist.js niet gelezen`);
});
const { buildAkte2Defs } = await import('../game/js/missions_akte2.js');
const { buildAkte4Defs } = await import('../game/js/missions_akte4.js');
const { buildAkte6Defs } = await import('../game/js/missions_akte6.js');
t('de echte defs: een missie met eggs of pursuer telt niet meer als helemaal passief', () => {
  const defs = [...buildAkte2Defs(), ...buildAkte4Defs(), ...buildAkte6Defs()].filter((d) => Array.isArray(d.stages) && d.stages.length);
  assert.ok(defs.length >= 5, `verwacht missies, kreeg ${defs.length}`);
  const metVlag = defs.filter((d) => d.eggs || d.stages.some((s) => Object.values(ACTIEVE_VLAGGEN).flat().some((k) => s && s[k])));
  for (const d of metVlag) assert.ok(tel(d).passief < d.stages.length, `${d.label}: heeft een actieve vlag maar telt als 100% passief`);
});

console.log(fout ? `stagepassief_test: ${fout} van ${n} mislukt` : `stagepassief_test: ${n}/${n} ok`);
if (fout) process.exitCode = 1;
