// scripts/lib/jsonmembers.mjs (#1071): leden uit een stemmanifest knippen zonder de rest opnieuw op te maken.
//   node scripts/jsonmembers_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dropMembers, topMembers } from './lib/jsonmembers.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0;
const t = (naam, fn) => { n++; fn(); };

// Twee generators: "dur": 3 naast "dur": 3.0, sleutels met aanhalingstekens, accolades en backslashes in tekst.
const raw = '{\n"A|Een {haakje} en \\"quote\\".": {\n"src": "a.mp3",\n"dur": 3\n},\n"B|Twee\\\\.": {\n"src": "b.mp3",\n"dur": 2.0\n},\n"C|Drie, [lijst].": {\n"src": "c.mp3",\n"dur": 1.5,\n"x": [1, {"y": "}"}]\n}\n}';

t('leden worden gevonden met de echte sleutel', () => {
  assert.deepEqual(topMembers(raw).map((m) => m.key), ['A|Een {haakje} en "quote".', 'B|Twee\\.', 'C|Drie, [lijst].']);
});
t('midden eruit: de rest staat er letterlijk zoals hij stond', () => {
  const out = dropMembers(raw, ['B|Twee\\.']);
  assert.equal(out, '{\n"A|Een {haakje} en \\"quote\\".": {\n"src": "a.mp3",\n"dur": 3\n},\n"C|Drie, [lijst].": {\n"src": "c.mp3",\n"dur": 1.5,\n"x": [1, {"y": "}"}]\n}\n}');
});
t('eerste en laatste eruit', () => {
  assert.deepEqual(JSON.parse(dropMembers(raw, ['A|Een {haakje} en "quote".'])), { 'B|Twee\\.': { src: 'b.mp3', dur: 2 }, 'C|Drie, [lijst].': { src: 'c.mp3', dur: 1.5, x: [1, { y: '}' }] } });
  const zonderLaatste = dropMembers(raw, ['C|Drie, [lijst].']);
  assert.ok(zonderLaatste.endsWith('"dur": 2.0\n}\n}'), 'geen komma achter het nieuwe laatste lid');
  assert.ok(zonderLaatste.includes('"dur": 3\n'), '"dur": 3 blijft 3 (geen herschrijving naar 3.0)');
});
t('alles eruit geeft een leeg object, een onbekende sleutel verandert niets', () => {
  assert.deepEqual(JSON.parse(dropMembers(raw, ['A|Een {haakje} en "quote".', 'B|Twee\\.', 'C|Drie, [lijst].'])), {});
  assert.equal(dropMembers(raw, ['bestaat niet']), raw);
});
t('het echte lines-manifest (twee opmaakstijlen door elkaar) knipt schoon', () => {
  const p = path.join(ROOT, 'game/audio/voicelines/lines/manifest.json');
  const echt = fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
  const keys = Object.keys(JSON.parse(echt));
  const out = dropMembers(echt, [keys[1], keys[keys.length - 1]]);
  assert.ok(out, 'geknipt');
  assert.equal(Object.keys(JSON.parse(out)).length, keys.length - 2);
  // regels die blijven, blijven letterlijk: het verschil is alleen de twee weggeknipte leden
  const weg = echt.split('\n').length - out.split('\n').length;
  assert.ok(weg >= 6 && weg <= 10, `alleen de regels van twee leden verdwijnen (${weg})`);
});

console.log(`jsonmembers_test: ${n}/${n} ok`);
