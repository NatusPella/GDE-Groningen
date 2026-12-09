// M01-HUD (kwaliteitsronde 0.70, S8, #1480): één reekswaarde en geen afslagkaart in de stuntarena.
//   - het stuntpaneel en de doelregel lezen allebei shownCombo (stuntscore.js): nooit "reeks x3" boven en "reeks x1" ernaast;
//   - in de arena (world.stuntSafe van stuntavond.js) geeft routing.js geen route naar het missiedoel, dus geen "Over 90 m scherp linksaf".
import './node3d.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const { inStuntArena } = await import('../game/js/routing.js');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const lees = (f) => readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

const zone = { x: 168.69, y: 70.04, r: 46 + 25 }; // M01: midden en straal uit missions_nieuw.js, plus de marge van stuntavond.js
ok(inStuntArena(zone, 170, 75), 'midden op de Grote Markt: in de arena');
ok(inStuntArena(zone, 168.69 + 70, 70.04), 'aan de rand (70 m): nog in de arena');
ok(!inStuntArena(zone, 168.69 + 72, 70.04), 'daarbuiten: de route komt terug');
ok(!inStuntArena(null, 0, 0) && !inStuntArena({ x: 0, y: 0 }, 0, 0), 'zonder arena of zonder straal: geen uitzondering');

const rt = lees('routing.js');
ok(/if \(m && m\.stunt\) \{[^}]*inStuntArena\(world\.stuntSafe, v\.x, v\.y\)\) return null; \}/.test(rt), 'objectiveTarget: een lopende stunt in de arena geeft geen route');
ok(rt.indexOf('if (m && m.stunt)') < rt.indexOf("if (m && m.marker && m.phase !== 'cooldown'"), 'de arenaregel staat vóór de route naar het missiedoel');
const sa = lees('stuntavond.js');
ok(/w\.stuntSafe = \{ x: center\.x, y: center\.y, r: radius \+ 25 \}/.test(sa), 'stuntavond zet de arena als world.stuntSafe');
ok(/combo: shownCombo\(R, R\.rules, w\.time\)/.test(sa), 'het stuntpaneel krijgt shownCombo');
ok(/combo: run\.now != null \? shownCombo\(run, run\.rules, run\.now\)/.test(sa), 'stuntStatus (doelregel, missions.js) geeft dezelfde shownCombo');
const ms = readFileSync(new URL('../game/js/missions_nieuw.js', import.meta.url), 'utf8');
ok(/stunt: \{ center: \{ x: 168\.69, y: 70\.04 \}, radius: 46/.test(ms), 'M01: arena op de Grote Markt met straal 46 (de zone hierboven)');
console.log(`m01_hud_test: ok (${n} controles)`);
