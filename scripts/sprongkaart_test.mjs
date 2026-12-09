// #1338 (S8, #1480): een harde sprong die onder zwart wacht tot de plek geladen is, toont de plaatsnaam in plaats van een leeg verloop.
// cutscenewarm.js geeft de sprong (met label) mee aan env.fade; cinematics.js jumpCardText kiest de tekst; openingfilm.js placeLabel
// levert de naam per filmshot.
import './node3d.mjs';
import assert from 'node:assert/strict';
import { jumpsFromStops, createJumpRunner } from '../game/js/cutscenewarm.js';
import { SEQUENCE, placeLabel } from '../game/js/openingfilm.js';
const { jumpCardText } = await import('../game/js/cinematics.js');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

const jumps = jumpsFromStops([{ t: 0, x: 0, y: 0 }, { t: 5, x: 3000, y: 0, label: 'Oosterparkwijk' }, { t: 9, x: 6000, y: 0 }]);
ok(jumps.length === 2 && jumps[0].label === 'Oosterparkwijk' && !('label' in jumps[1]), 'een sprong houdt de plaatsnaam van zijn stop, zonder naam geen label');

// de runner: een sprong die niet klaar is, gaat onder zwart en geeft de sprong mee aan fade
let now = 0; const fades = [];
const runner = createJumpRunner(jumps, { now: () => now, ready: () => ({ ready: false, reason: 'tegels' }), fade: (k, ms, j) => fades.push({ k, j }) });
runner.step(4.9, 5.1);
ok(fades.length && fades[0].k === 1 && fades[0].j && fades[0].j.label === 'Oosterparkwijk', 'onder zwart: fade(1) krijgt de sprong met zijn naam');
ok(jumpCardText(fades[0].k, fades[0].j) === 'Oosterparkwijk', 'de kaart toont de plaatsnaam');
ok(jumpCardText(0, fades[0].j) === '' && jumpCardText(1, null) === '' && jumpCardText(1, { label: '  ' }) === '', 'terug uit zwart, of geen naam: geen kaart');
runner.dispose();
ok(fades[fades.length - 1].k === 0, 'stopt de scène, dan gaat het zwart (en de kaart) weg');

// de film: elk shot met een plek heeft een korte plaatsnaam
for (const s of SEQUENCE) {
  const l = placeLabel(s.id);
  if (!s.at) ok(l === null, `${s.id}: geen plek, geen kaart`);
  else ok(l && !l.includes(',') && l.length <= 24 && l !== 'Zolderkeuken', `${s.id}: "${l}"`);
}
const src = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
import fs from 'node:fs';
ok(/label: s\.filmId \? placeLabel\(s\.filmId\) : null/.test(src('intromontage.js')), 'de film geeft zijn stops de plaatsnaam mee');
ok(/fade: \(k, ms, j\) => \{ try \{ links\.respawnFade\(k, ms\); jumpCard\(jumpCardText\(k, j\)\);/.test(src('cinematics.js')), 'de sprongpoort van cinematics toont de kaart');
console.log(`sprongkaart_test: ok (${n} controles)`);
