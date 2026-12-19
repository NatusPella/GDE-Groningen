// Kleine stijlpunten van de wereld (golf5-h1, audit wereldstijl, pakket 3): altijd zomer op het krijtbord en alle verkeersborden op één hoogte.
//   node scripts/wereldstijl_klein_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const JS = fileURLToPath(new URL('../game/js/', import.meta.url));
const src = fs.readFileSync(JS + 'streetclutter.js', 'utf8');
let n = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { console.log('FAIL', naam, '\n  ', String(e.message).split('\n')[0]); process.exitCode = 1; } };

t('het krijtbord is zomers: geen snert (constitution: altijd zomer)', () => {
  const regels = src.match(/const CHALK_LINES = \[([\s\S]*?)\n\];/)[1];
  assert.ok(!/snert|erwtensoep|stamppot|glühwein|gluhwein|oliebol/i.test(regels), 'een winterse regel op het krijtbord');
  assert.match(regels, /aardbeien/);
});

t('alle verkeersborden hangen met de onderrand op dezelfde hoogte', async () => {
  const { SIGN_BOTTOM_Y, signCentreY } = await import('../game/js/streetclutter.js');
  assert.equal(SIGN_BOTTOM_Y, 2.2);
  assert.ok(Math.abs(signCentreY(0.6) - 2.5) < 1e-12 && Math.abs(signCentreY(0.4) - 2.4) < 1e-12);
  const aanroepen = src.match(/build(?:Pole|Shaped)Sign\('[^']+'[^\n]*\)/g) || [];
  // de RVV-borden staan sinds v077 in roadsigns/ (onderrand uit catalog.js MOUNT); hier blijven parkeren, fietsstraat en bus
  assert.ok(aanroepen.length >= 3, 'de bordenlijst is gevonden: ' + aanroepen.length);
  for (const a of aanroepen) assert.ok(/signCentreY\(/.test(a), 'een bord met een eigen hoogte: ' + a);
});

console.log('wereldstijl_klein_test: ' + n + ' controles' + (process.exitCode ? ' (FOUT)' : ' ok'));
