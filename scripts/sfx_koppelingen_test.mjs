// #1651: de opnamegroepen die nooit werden afgespeeld hangen nu aan een moment, en de wijk en de parkeergarage klinken.
//   node scripts/sfx_koppelingen_test.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { SFX_MAP } from '../game/js/sfx/sfxmap.js';
import { vloerVan, VLOER_PER_TOON } from '../game/js/sfx/binnenklank.js';
import { wijkNiveaus } from '../game/js/sfx/wijkklank.js';

let n = 0;
const ok = (c, naam) => { n++; assert.ok(c, naam); };
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const bron = walk('game/js').filter((f) => f.endsWith('.js') && !f.endsWith('sfxmap.js')).map((f) => readFileSync(f, 'utf8')).join('\n');
// dynamisch opgebouwd of via een 'sfx:'-id: de stap per vloer en de trekkerstart in een scène
const DYNAMISCH = new Set(['step_tile', 'step_parquet', 'step_carpet', 'tractor_start']);
// geen moment in het spel waarop een paal wordt geplaatst: bewust nog open (issue #1651)
const NOG_OPEN = new Set(['fence_hammer']);
const los = Object.keys(SFX_MAP).filter((k) => !DYNAMISCH.has(k) && !NOG_OPEN.has(k) && !new RegExp(`['"\`]${k}['"\`]`).test(bron));
ok(los.length === 0, 'elke opnamegroep heeft een moment: ' + los.join(', '));
for (const k of NOG_OPEN) ok(SFX_MAP[k], k + ' bestaat nog');
// vloeren
ok(vloerVan('winkel') === 'tile' && vloerVan('horeca') === 'tile' && vloerVan('garage') === 'tile', 'tegels in winkel, horeca en garage');
ok(vloerVan('kantoor') === 'carpet' && vloerVan('bibliotheek') === 'carpet', 'tapijt op kantoor en in de bibliotheek');
ok(vloerVan('woning') === 'parquet' && vloerVan('kerk') === 'parquet', 'parket in een woning en een kerk');
ok(vloerVan(null) === null && vloerVan('onzin') === null, 'onbekend of buiten: de gewone binnenstap');
for (const v of Object.values(VLOER_PER_TOON)) ok(SFX_MAP['step_' + v] && SFX_MAP['step_' + v].n === 3, `step_${v} bestaat met drie varianten`);
// de wijk is gekoppeld aan de lagen van ambience.js, de parkeergarage is een kamer
const amb = readFileSync('game/js/sfx/ambience.js', 'utf8');
ok(/wijkNiveaus\(/.test(amb) && /wn\.terras/.test(amb) && /wn\.vogels/.test(amb) && /wijkBedrijf/.test(amb), 'ambience.js gebruikt de wijkniveaus');
ok(/insideParkeergarage/.test(amb) && /'garage'/.test(amb), 'ambience.js kent de parkeergarage');
ok(/insideParkeergarage/.test(readFileSync('game/js/parkeergarage.js', 'utf8')), 'parkeergarage.js zet de vlag');
const nacht = wijkNiveaus('Binnenstad', 3, {}, {}), middag = wijkNiveaus('Binnenstad', 16, {}, {});
ok(middag.terras > nacht.terras, 'de binnenstad is overdag drukker dan om drie uur');
console.log(`sfx_koppelingen_test: ${n} controles ok`);
