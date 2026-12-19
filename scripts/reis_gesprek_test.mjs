// Een reisstap met een gesprek is pas af als het gesprek klaar is (storyreis.js talking, kwaliteitsronde 0.70 S8, #1480): de regels van de
// aankomst beginnen na 1,5 s; zonder de vraag was h1x-flat in hetzelfde beeld af als de opening en stond "Rij naar de Vismarkt" al in de balk
// terwijl Tessa nog "ga mee naar boven" moest zeggen. Een afgebroken gesprek (stopTalk leegt de rij) houdt de stap niet vast.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { makeReisGoals } = await import('../game/js/storyreis.js');
const { wgsToWorld } = await import('../game/js/rdnew.js');
const { STEPS } = await import('../game/js/storyarc_nieuw.js');
const { DB_DOEL } = await import('../game/js/first_days_data.js');

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const stap = STEPS.find((s) => s.id === 'h1x-flat');
ok(stap && stap.goal.type === 'reis' && stap.goal.scene === 'h1x-flat', 'h1x-flat is een reisstap met een scène');
const [x, y] = wgsToWorld(stap.goal.at[0], stap.goal.at[1]);
const w = { player: { x: x + 3, y, angle: 0 } };
let praat = false; const gesproken = [];
let klok = 0;   // h1x-flat heeft sinds #1597 een handeling (de dozen naar binnen): de test draait de klok zelf
const goals = makeReisGoals({ getWorld: () => w, busy: () => false, talking: () => praat, playLines: (id) => { gesproken.push(id); praat = true; }, now: () => klok });
const b = {}; goals.reis.begin(stap, b);
ok(goals.reis.met(stap, b) === false, 'bij aankomst: het gesprek staat in de rij, de stap is nog niet af');
ok(gesproken.length === 1 && gesproken[0] === 'h1x-flat', 'de scène speelt één keer');
ok(goals.reis.met(stap, b) === false, 'zolang het gesprek loopt blijft het doel van deze stap staan');
praat = false;
ok(goals.reis.met(stap, b) === false, 'gesprek klaar: eerst de handeling (#1597), de stap is nog niet af');
for (let i = 0; i < 40 && !goals.reis.met(stap, b); i++) klok += 0.25;
ok(b.acted === true && gesproken.length === 1, 'na de handeling is de stap af, zonder tweede keer praten');
// zonder talking (oude aanroepers, tests) blijft het gedrag gelijk voor een stap zonder handeling
const zonder = STEPS.find((s) => s.id === 'h1-vismarkt');
const [x2, y2] = wgsToWorld(zonder.goal.at[0], zonder.goal.at[1]);
const w2 = { player: { x: x2 + 3, y: y2, angle: 0 } };
const oud = makeReisGoals({ getWorld: () => w2, busy: () => false, playLines: () => {} });
const b2 = {}; oud.reis.begin(zonder, b2);
ok(oud.reis.met(zonder, b2) === true, 'zonder talking-haak en zonder handeling: meteen af zoals voorheen');
ok(/talking: talkActive/.test(readFileSync(new URL('../game/js/story.js', import.meta.url), 'utf8')), 'story.js geeft talkActive van storytalk.js door');
const doel = DB_DOEL["h1x-flat"];
// de doelbalk zet 'Ga naar:' voor een doel zonder eigen werkwoord (goaltext.js); dit doel heeft er een, want je staat er al
const { destinationTitle } = await import('../game/js/goaltext.js');
ok(destinationTitle(doel) === doel, 'de doelbalk zet er geen Ga naar: voor');
ok(doel.length <= 44 && /flat/.test(doel) && !/^Ga naar/.test(doel), `het doel van h1x-flat past bij wie er al staat: "${doel}"`);
console.log(`reis_gesprek_test: ok (${n} controles)`);
