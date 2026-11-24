// #1295 bug 1: tijdens een reisrit geeft saveGame true terug zonder te schrijven; de wachtende autosave
// (dirtyIn) is dan verbruikt. Een wijziging die al in lastSig zat vlak vóór een gratis rit kan blijven
// liggen tot de volgende wijziging.
// Pure test (geen opslag, geen DOM).   node scripts/opslag_ritbezig_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(ROOT, 'game/js/savegame.js'), 'utf8');
let n = 0, fails = 0;
const ok = (fn, name) => { n++; try { fn(); } catch (e) { fails++; console.log(`FAIL ${name}: ${e.message}`); } };

// Het gedrag: als w.ritBezig waar is, geeft saveGame true terug zonder te schrijven.
// Dit mag dirtyIn niet resetten, want anders gaat een wijziging verloren.
ok(() => {
  assert.match(src, /if \(w\.ritBezig\)/, 'saveGame controleert ritBezig');
}, 'saveGame heeft een ritBezig-check');

// De huidige code geeft true terug, waardoor de roeper denkt dat het bewaren gelukt is.
// Dit is verkeerd: de autosave-vlag wordt dan gereset en de wijziging gaat verloren als er
// geen nieuwe wijziging komt. Dit moet false teruggeven, of de vlag niet resetten.
ok(() => {
  const match = src.match(/if \(w\.ritBezig\)\s*return\s+(true|false);/);
  assert.ok(match, 'saveGame geeft iets terug bij ritBezig');
  assert.equal(match[1], 'false', 'saveGame geeft false terug bij ritBezig, zodat dirtyIn niet wordt gereset');
}, 'saveGame geeft false bij ritBezig (of laat dirtyIn staan)');

// Als saveGame false teruggeeft, zal de autosave-loop het opnieuw proberen (na de debounce).
// Dit is het gewenste gedrag: de wijziging wordt niet vergeten.
ok(() => {
  assert.match(src, /if \(!retryGiveUp.*&& !saveGame\(w\)\) noteSaveFailed\(\);/,
    'de autosave-loop roept noteSaveFailed aan als saveGame false teruggeeft');
}, 'een mislukte save wordt opnieuw geprobeerd');

console.log(`opslag_ritbezig_test: ${n - fails}/${n} geslaagd`);
process.exit(fails ? 1 : 0);
