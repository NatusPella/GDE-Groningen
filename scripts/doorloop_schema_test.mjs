// Het run-schema van de 40-uurtest (#1392, scripts/bot/doorloop_schema.mjs): oordeel per blok, hervatten bij het eerste niet gehaalde blok,
// NaN laat falen, en het rapport zegt eerlijk wat niet gedraaid of niet gezien is.   node scripts/doorloop_schema_test.mjs
// Mutatiebewijs (#1298, 19-12): een NaN-log die toch 'gehaald' wordt, een volgende() die een gehaald blok overslaat verkeerd of een
// rapport zonder 'niet gedraaid' laten elk een controle falen.
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const { maakSchema, beoordeelBlok, leesStand, volgende, rapportTekst, blokMap } = await import('./bot/doorloop_schema.mjs');
const D = await import('./bot/doorloop_plan.mjs');

let n = 0;
const t = (naam, f) => { f(); n++; };
t('het oordeel per blok: KLAAR zonder NaN is gehaald, NaN of een andere uitslag blokkeert, geen result.json is niet gedraaid', () => {
  assert.equal(beoordeelBlok({ result: 'KLAAR' }, 'gewone log').stand, 'gehaald');
  const nan = beoordeelBlok({ result: 'KLAAR' }, 'THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.');
  assert.equal(nan.stand, 'geblokkeerd'); assert.match(nan.reden, /NaN/);
  const vast = beoordeelBlok({ result: 'ONDERBROKEN', reason: 'Electron na 900 s gestopt (time-out)' }, '');
  assert.equal(vast.stand, 'geblokkeerd'); assert.match(vast.reden, /time-out/);
  assert.equal(beoordeelBlok(null, '').stand, 'niet gedraaid');
  assert.equal(beoordeelBlok({}, '').stand, 'geblokkeerd', 'een result zonder uitslag is nooit gehaald');
});
const plan = await D.maakPlan();
const basis = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-doorloop-'));
const schema = maakSchema(plan, D.commando, basis);
t('het schema volgt het plan: geordend, een map per blok, het commando schrijft naar die map', () => {
  assert.equal(schema.length, plan.length);
  assert.deepEqual(schema.map((b) => b.volgnr), plan.map((_, i) => i + 1));
  assert.equal(new Set(schema.map((b) => b.out)).size, schema.length, 'elke map is uniek');
  for (const b of schema) { assert.ok(b.cmd.includes(`--out=${b.out}`), b.fase); assert.ok(b.cmd.includes(`--until=${b.laatste}`)); assert.equal(b.out, blokMap(basis, b.volgnr, b.fase)); }
  assert.ok(schema.some((b) => /verhaal/.test(b.samen)) && schema.some((b) => /opzet/.test(b.samen)), 'de Samen-variant per blok');
});
const schrijf = (b, result, log = '') => { fs.mkdirSync(b.out, { recursive: true }); if (result) fs.writeFileSync(path.join(b.out, 'result.json'), JSON.stringify(result)); fs.writeFileSync(path.join(b.out, 'run.log'), log); };
t('hervatten: de eerste niet gehaalde run is de volgende, een geblokkeerd blok gaat voor', () => {
  assert.equal(volgende(leesStand(schema)).volgnr, 1, 'zonder runs begint het bij blok 1');
  schrijf(schema[0], { result: 'KLAAR', gameSeconds: 900 }); schrijf(schema[1], { result: 'KLAAR', gameSeconds: 900 });
  assert.equal(volgende(leesStand(schema)).volgnr, 3);
  schrijf(schema[2], { result: 'KLAAR' }, 'Computed radius is NaN');
  const v = volgende(leesStand(schema));
  assert.equal(v.volgnr, 3); assert.equal(v.stand, 'geblokkeerd', 'een blokkade is de bevinding en gaat voor de volgende');
  schrijf(schema[2], { result: 'KLAAR' });
  assert.equal(volgende(leesStand(schema)).volgnr, 4);
  const alles = schema.map((b) => ({ ...b, stand: 'gehaald', reden: '' }));
  assert.equal(volgende(alles), null);
});
t('het rapport telt eerlijk en noemt wat niet is gezien', () => {
  const r = rapportTekst(leesStand(schema), { datum: '2026-12-19' });
  assert.match(r, /3 van \d+ blokken gehaald/); assert.match(r, /niet gedraaid/); assert.match(r, /Nog niet bekeken: de beelden/);
  assert.ok(r.includes(`| 1 | ${schema[0].fase} |`));
});
fs.rmSync(basis, { recursive: true, force: true });
console.log(`doorloop_schema_test: ${n}/${n} ok`);
