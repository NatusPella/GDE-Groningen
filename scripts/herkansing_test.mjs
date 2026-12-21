// Herkansing met één toets (golf5-h3-racen): pure regels (herkansing.js) en de bedrading in de bron.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { ringHerkansing, ritHerkansing, herkansWacht, HERKANS_WACHT_MAX } from '../game/js/herkansing.js';

// ringrace: alleen bij de start, nooit tijdens een race, nooit voor een gast
assert.equal(ringHerkansing({ bijStart: true }).actie, 'start');
assert.equal(ringHerkansing({ bijStart: true, lopend: true }).ok, false);
assert.equal(ringHerkansing({ bijStart: true, gast: true }).ok, false);
assert.match(ringHerkansing({ bijStart: false }).tekst, /start van de ringrace/);
assert.equal(ringHerkansing({ bijStart: true, geblokkeerd: 'Niet nu.' }).tekst, 'Niet nu.');

// Hogelandrit: bij de start meteen, anders terugzetten; zonder auto of getunede auto niet; gast krijgt niets
assert.equal(ritHerkansing({ inVoertuig: true, bijStart: true }).actie, 'start');
assert.equal(ritHerkansing({ inVoertuig: true, bijStart: false }).actie, 'terug');
assert.equal(ritHerkansing({ inVoertuig: false }).ok, false);
assert.equal(ritHerkansing({ inVoertuig: true, tuneOk: false, tuneTekst: 'Eerst tunen' }).tekst, 'Eerst tunen');
assert.equal(ritHerkansing({ inVoertuig: true, gast: true }).ok, false);
assert.equal(ritHerkansing({ inVoertuig: true, lopend: true }).ok, false);

// wachten: eindig
let w = { t: 0 };
assert.equal(herkansWacht(w, 1).stand, 'wacht');
assert.equal(herkansWacht(w, 1, { opStart: true }).stand, 'start');
assert.equal(herkansWacht({ t: HERKANS_WACHT_MAX }, 0.5).stand, 'verlopen');
assert.equal(herkansWacht(null, NaN).t, 0);

// bedrading
const cin = fs.readFileSync('game/js/cinematics.js', 'utf8');
assert.match(cin, /onOpnieuw = null/);
assert.match(cin, /banner\.onOpnieuw/);
const ring = fs.readFileSync('game/js/ringrace.js', 'utf8');
assert.match(ring, /onOpnieuw: \(\) => herkansing\(w\)/);
const rit = fs.readFileSync('game/js/streekuitdaginglive.js', 'utf8');
assert.equal((rit.match(/onOpnieuw: \(\) => herstart\(world\)/g) || []).length, 1, 'alleen de uitslag van de host; een gast start via de gastheer');
// #1629: Delete vasthouden tijdens de Hogelandrit zet je terug naar de start, niet voor een gast
assert.match(rit, /herstartStap\(herstartHold, \{ ingedrukt: .*gast: world\.coopRole === 'client' \}\)/);
assert.match(rit, /if \(hh\.actie\) \{ run = null;/);
console.log('herkansing_test ok');
