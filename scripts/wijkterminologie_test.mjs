// Wijkterminologie (#716): twee geografische lagen, elk met één term. De 66 punten van
// HUD/kaart heten "buurt"; de CBS-laag van Veroverd heet "wijk"/"gebied" en gebruikt de
// CBS-naam. Deze test bewaakt de speltekst en de documentatie.
//   node scripts/wijkterminologie_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lees = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let n = 0;
const ok = (c, m, extra = '') => { n++; if (!c) { console.log('FAIL ' + m + (extra ? ' (' + extra + ')' : '')); process.exitCode = 1; } };

const ach = lees('game/js/achievements.js');
// Het aantal komt uit WIJKEN_TOTAL, één bron voor de prestatie en de teller (QoL-ronde): de
// tekst zegt nog steeds "buurten", alleen niet meer met een losse 66 in de bron
ok(/Ontdek alle \$\{WIJKEN_TOTAL\} buurten/.test(ach), 'de prestatie voor de 66 punten zegt "buurten"');
ok(!/66 wijken/.test(ach) && !/Ontdek \d+ wijken/.test(ach), 'geen "wijken" meer voor de 66 punten');
ok(/export const WIJKEN_TOTAL = 66/.test(ach), 'de 66 staat als één constante in achievements.js');
// #1460: het prestigebord telt met dezelfde constante, en die klopt met de buurtpunten van stad.json
ok(/buurtenTotaal: WIJKEN_TOTAL/.test(fs.readFileSync(new URL('../game/js/todo.js', import.meta.url), 'utf8')), 'het prestigebord (todo.js) telt de buurten met WIJKEN_TOTAL, geen losse 66');
ok(JSON.parse(fs.readFileSync(new URL('../game/stad.json', import.meta.url), 'utf8')).meta.neighbourhoodPoints.length === 66, 'stad.json heeft 66 buurtpunten, gelijk aan WIJKEN_TOTAL');
ok(/Deelgebied-held/.test(ach), 'de CBS-buurtprestatie heet "deelgebied" (geen botsing met de 66 buurten)');
// #1460: de 644 CBS-buurten van de kaart heten ook in de prestatie en in Veroverd "deelgebied", niet "buurt" (dat zijn de 66)
ok(/Bezoek elk deelgebied van de provincie/.test(ach) && !/Bezoek elke buurt van de provincie/.test(ach), 'kaart_alle zegt deelgebied');
ok(/deelgebieden op de kaart verkend/.test(lees('game/js/veroverdpanel.js')) && !/buurten op de kaart verkend/.test(lees('game/js/veroverdpanel.js')), 'Veroverd telt deelgebieden, geen tweede soort buurten');

const ui = lees('game/js/achievementsui.js');
ok(/'Buurten', `\$\{st\.wijken\}\/\$\{WIJKEN_TOTAL\}`/.test(ui), 'het overzicht toont "Buurten" met de 66 punten');

const cine = lees('game/js/cinematics.js');
ok(/district: \{ kick: 'Nieuwe buurt'/.test(fs.readFileSync(new URL('../game/js/sightingnotice.js', import.meta.url), 'utf8')) && /kind: 'district'/.test(cine), 'de melding bij een nieuw punt zegt "Nieuwe buurt" (sightingnotice.js)');

const gebieden = lees('docs/GEBIEDEN.md');
ok(/Terminologie \(#716\)/.test(gebieden) && /66 buurtpunten/.test(gebieden), 'docs/GEBIEDEN.md legt de twee lagen uit');
const verhaal = lees('.specs-fire/standards/verhaal.md');
ok(/Terminologie \(#716\)/.test(verhaal), 'de verhaal-spec noemt de terminologie');
const uit = lees('.specs-fire/standards/ui-taal.md');
ok(/Wijk of buurt \(#716\)/.test(uit), 'de UI-taal-spec heeft de regel');
ok(/nooit "wijk" voor de 66/.test(uit), 'de regel is expliciet');

// de verover-UI gebruikt de CBS-naam: de gebiedenindeling heeft de CBS-lagen
const geb = lees('game/js/gebieden.js');
for (const laag of ['buurt', 'wijk', 'woonplaats', 'gemeente', 'provincie']) ok(new RegExp(`'${laag}'`).test(geb), `de CBS-laag "${laag}" bestaat in de veroverindeling`);

console.log(process.exitCode ? 'wijkterminologie_test: FAIL' : `wijkterminologie_test: ${n} controles ok`);
