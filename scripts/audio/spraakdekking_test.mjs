// Regressietest op scripts/audio/spraakdekking.mjs: een gesproken regel zonder opname en zonder bewust-stil-markering
// laat de test falen, behalve de bekende gaten in scripts/audio/spraakdekking_baseline.json (mag alleen krimpen:
// een regel die inmiddels een opname heeft, moet uit de baseline). Controleert ook dat de afspeellogica de
// opname vindt (sleutelverschil = 0) en dat storytalk radio-regels met opname niet stil laat.
//   node scripts/audio/spraakdekking_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildRegistry, norm, hasRecording } from './spraakdekking.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..', '..');
let n = 0, bad = 0;
const t = (naam, fn) => { n++; try { fn(); } catch (e) { bad++; console.log('FAIL', naam, '\n  ', String(e.message || e).split('\n').slice(0, 8).join('\n   ')); } };
const rows = buildRegistry();
const baseline = JSON.parse(fs.readFileSync(path.join(HERE, 'spraakdekking_baseline.json'), 'utf8')).keys;
const key = (r) => r.speaker + '|' + r.text;

t('geen nieuwe gesproken regel zonder opname of stil-markering', () => {
  const nieuw = rows.filter((r) => r.status === 'ontbreekt' && !baseline.includes(key(r))).map((r) => `${r.file} ${key(r).slice(0, 90)}`);
  assert.deepEqual(nieuw, [], 'nieuwe regels zonder opname: laat ze inspreken of zet ze in scripts/voice_stil.json met een reden');
});
t('de baseline mag alleen krimpen: opgenomen regels staan er niet meer in', () => {
  const missing = new Set(rows.filter((r) => r.status === 'ontbreekt').map(key));
  const oud = baseline.filter((k) => !missing.has(k));
  assert.deepEqual(oud, [], 'deze regels hebben nu een opname: haal ze uit spraakdekking_baseline.json');
});
t('een opname die onder een afwijkende sleutel staat (leesteken, spatie, apostrof, accent) bestaat niet', () => {
  assert.deepEqual(rows.filter((r) => r.status === 'sleutelverschil').map(key), []);
});
t('elke stille regel heeft een reden of is een stil appje', () => {
  for (const r of rows.filter((x) => x.status === 'stil')) assert.ok(r.bron === 'sms-stil' || (typeof r.stil === 'string' && r.stil.length > 3), key(r));
});
t('norm: leestekens, spaties, apostrof en accent', () => {
  assert.equal(norm('Dat’s  “goed”… é'), norm("Dat's \"goed\"... e"));
});
t('hasRecording kent de aliassen (Tessa is Anita, Jelle is Jelle Terpstra)', () => {
  const k = rows.find((r) => r.status === 'gedekt' && r.speaker === 'Anita');
  assert.ok(hasRecording('Tessa', k.text));
  const j = rows.find((r) => r.status === 'gedekt' && r.speaker === 'Jelle Terpstra');
  assert.ok(hasRecording('Jelle', j.text));
});
t('storytalk speelt de opname van een radio-regel (Rikus op de radio) ook af', () => {
  const src = fs.readFileSync(path.join(ROOT, 'game', 'js', 'storytalk.js'), 'utf8');
  assert.doesNotMatch(src, /channel !== 'radio' \? l\.voice/);
  assert.match(src, /const v = l\.voice && !l\.textOnly \? l\.voice : null/);
});
t('de bronnen leveren genoeg regels (de audit ziet het hele spel)', () => {
  assert.ok(rows.length > 4500, String(rows.length));
  for (const sp of ['Rikus', 'Jelle Terpstra', 'Berend Bos', 'Tammo', 'Anita', 'Oma Trijntje', 'Sjabbe']) assert.ok(rows.some((r) => r.speaker === sp), sp);
});
console.log(bad ? `spraakdekking_test: ${n - bad}/${n} ok` : `spraakdekking_test: ${n}/${n} ok`);
process.exitCode = bad ? 1 : 0;
