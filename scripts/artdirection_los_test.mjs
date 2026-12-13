#!/usr/bin/env node
/**
 * Ratchet voor los kleurgebruik buiten het wereldpalet (golf10, pakket 3 stap 2): per bestand het aantal
 * materialen met een letterlijke hex en CSS-kleuren in canvas; mag alleen dalen.
 * Baseline: scripts/artdirection_los_baseline.json (omlaag zetten met --schrijf-baseline na een opruiming).
 */
import { strict as assert } from 'assert';
import fs from 'fs';
import { hueDiff, scanLosseKleuren } from './artdirection_audit.mjs';

// los kleurgebruik buiten het wereldpalet, ratchet per bestand (mag alleen dalen).
// Rood en groen liggen 120 graden uit elkaar; grijs heeft geen tint.
assert(Math.abs(hueDiff(0xff0000, 0x00ff00) - 120) < 1, 'hueDiff rood-groen');
assert(hueDiff(0x808080, 0xff0000) === 0, 'hueDiff grijs telt als 0');
console.log('Test 6: Los kleurgebruik (materialen met een hex en CSS-kleuren in canvas)');
const BASEFILE = new URL('./artdirection_los_baseline.json', import.meta.url);
const los = scanLosseKleuren();
if (process.argv.includes('--schrijf-baseline')) {
  // alleen omlaag: een stijging weigert de test hierna
  fs.writeFileSync(BASEFILE, JSON.stringify({ materialen: los.materialen, cssKleuren: los.cssKleuren, perBestand: los.perBestand }, null, 1) + '\n');
  console.log('  baseline geschreven');
}
const basis = JSON.parse(fs.readFileSync(BASEFILE, 'utf8'));
assert(los.materialen <= basis.materialen, `losse materialen ${los.materialen} > baseline ${basis.materialen}: nieuwe kleuren gaan door habboMaterial of dsWereld`);
assert(los.cssKleuren <= basis.cssKleuren, `CSS-kleuren in canvas ${los.cssKleuren} > baseline ${basis.cssKleuren}: gebruik dsWereldCss`);
for (const [bestand, w] of Object.entries(los.perBestand)) {
  const b = basis.perBestand[bestand] || { materialen: 0, css: 0 };
  assert(w.materialen <= b.materialen, `${bestand}: ${w.materialen} losse materialen > baseline ${b.materialen}`);
  assert(w.css <= b.css, `${bestand}: ${w.css} CSS-kleuren > baseline ${b.css}`);
}
console.log(`  ✓ ${los.materialen}/${basis.materialen} materialen, ${los.cssKleuren}/${basis.cssKleuren} CSS-kleuren (baseline)
`);

console.log('=== Los kleurgebruik: ok ===');
