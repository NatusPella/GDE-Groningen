// Besluiten V6 en V8 van de kwaliteitsronde 0.70 (#1483): het woonwarenhuis heet Bouwpakhuis (geen naam of kleur die op een echt
// merk lijkt, constitution 2), en de duivenmodus en de dronken opmerkingen zijn Nederlands (geen Gronings, besluit eigenaar 29-11).
//   node scripts/woonwarenhuis_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WOONWARENHUIS, isWoonwarenhuis, hernoemWoonwarenhuis } from '../game/js/woonwarenhuis.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0, fout = 0;
const ok = (c, m) => { n++; if (!c) { fout++; console.log('FOUT', m); } };

ok(WOONWARENHUIS === 'Bouwpakhuis', 'de naam');
ok(isWoonwarenhuis('Bouwpakhuis') && isWoonwarenhuis('EIKEA') && !isWoonwarenhuis('Martinitoren') && !isWoonwarenhuis(undefined), 'isWoonwarenhuis kent de nieuwe en de oude sleutel');
const meta = { landmarks: [{ name: 'EIKEA', x: 1, y: 2 }, { name: 'Martinitoren', x: 0, y: 0 }, null] };
hernoemWoonwarenhuis(meta);
ok(meta.landmarks[0].name === 'Bouwpakhuis' && meta.landmarks[1].name === 'Martinitoren', 'een oude wereld krijgt de nieuwe naam in de meta');
hernoemWoonwarenhuis(null); hernoemWoonwarenhuis({});
ok(true, 'onzin in geeft geen fout');

// geen 'EIKEA' meer in een tekst die de speler ziet: alleen de oude sleutel in woonwarenhuis.js en de bouwer in landmarks3d.js
const js = path.join(ROOT, 'game', 'js');
const strRe = /(['"`])((?:\.|(?!\1)[^\\n])*)\1/g;
for (const f of fs.readdirSync(js).filter((x) => x.endsWith('.js'))) {
  const src = fs.readFileSync(path.join(js, f), 'utf8');
  src.split('\n').forEach((line, i) => {
    if (!line.includes('EIKEA') || /^\s*\/\//.test(line)) return;
    for (const m of line.matchAll(strRe)) {
      if (!/EIKEA/.test(m[2])) continue;
      const toegestaan = (f === 'woonwarenhuis.js' && m[2] === 'EIKEA') || (f === 'landmarks3d.js' && /^\s*EIKEA: \(B, b, ring\)/.test(line));
      ok(toegestaan, `${f}:${i + 1} noemt EIKEA in een tekst: ${m[2].slice(0, 80)}`);
    }
  });
  ok(!/EIKEA:\s*\(B/.test(src) || f === 'landmarks3d.js', `${f}: bouwer onder de oude sleutel`);
}
const extras = fs.readFileSync(path.join(ROOT, 'game', 'mapextras.json'), 'utf8');
ok(!extras.includes('EIKEA') && extras.includes('"landmark":"Bouwpakhuis"'), 'mapextras.json: het gebouw heet Bouwpakhuis');
const lm = fs.readFileSync(path.join(js, 'landmarks3d.js'), 'utf8');
ok(!/0x1d4fa3|0xf2c230/.test(lm), 'landmarks3d.js: niet meer blauw met geel');

// geen Gronings in de duivenmodus en de dronken en natte opmerkingen
const GRO = /\b(mien|nait|kiek|kiekt|duuf|bist|kinnen|joe|mor|woarst|lopst|dij|hest|genog|ain|veur|goud|wicht)\b/i;
const lijsten = {
  'pigeonmode.js': null,
  'drunk.js': /REMARKS_[MF] = \[[^\]]*\]/g,
  'pedestrians.js': /SOAK_LINES = \[[^\]]*\]/g,
};
for (const [f, re] of Object.entries(lijsten)) {
  const src = fs.readFileSync(path.join(js, f), 'utf8');
  const stukken = re ? [...src.matchAll(re)].map((m) => m[0]) : src.split('\n').filter((l) => !/^\s*\/\//.test(l));
  ok(stukken.length > 0, `${f}: de regels gevonden`);
  for (const s of stukken) for (const m of s.matchAll(strRe)) {
    if (m[1] === '`' && /\$\{/.test(m[2])) continue;
    ok(!GRO.test(m[2]) || /KIEKDOAR/.test(m[2]), `${f}: Gronings in "${m[2].slice(0, 80)}"`);
  }
}
console.log(`woonwarenhuis_test: ${n - fout}/${n} goed`);
process.exit(fout ? 1 : 0);
