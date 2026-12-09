// h1x-bakkierit (kwaliteitsronde 0.70, 3.1 #5, S8, #1480): de tekst van de stap noemt het voertuig dat de bijbaan neerzet. De bijbaan
// 'verhuizing' zet een verhuisbusje neer (vehicleWord); de stap zei "met het bakkie" (Berends bakkie uit M01), zodat de speler een ander
// voertuig zocht dan er stond. De stem van h1x-bakkie (Berend over zijn bakkie) blijft; de stiltekst legt uit waarom het een busje is.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { DB_DOEL } = await import('../game/js/first_days_data.js');
const { STEPS } = await import('../game/js/storyarc_nieuw.js');
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const job = readFileSync(new URL('../game/js/sidejob_verhuizing.js', import.meta.url), 'utf8');
const woord = (/vehicleWord: '([^']+)'/.exec(job) || [])[1];
ok(woord === 'het verhuisbusje', `de bijbaan verhuizing heeft een verhuisbusje (${woord})`);
const stap = STEPS.find((s) => s.id === 'h1x-bakkierit');
ok(stap && stap.goal.type === 'sideJob' && stap.goal.job === 'verhuizing', 'h1x-bakkierit is de bijbaan verhuizing');
const doel = DB_DOEL['h1x-bakkierit'];
ok(doel.includes(woord.replace(/^het /, '')) && !/bakkie/.test(doel) && doel.length <= 44, `het doel noemt het busje: "${doel}"`);
const bron = readFileSync(new URL('../game/js/first_days_data.js', import.meta.url), 'utf8');
const regel = bron.split('\n').find((l) => l.includes("id: 'h1x-bakkierit'"));
const rest = bron.slice(bron.indexOf(regel)).split('\n').slice(0, 3).join('\n');
const lead = (/lead: \['A', '([^']+)'\]/.exec(rest) || [])[1] || '';
ok(/verhuisbusje/.test(lead) && /bakkie/.test(lead), `de lead legt uit waarom het een busje is en geen bakkie: "${lead}"`);
ok(!/Rij twee verhuisrondes met het bakkie/.test(bron), 'geen "rondes met het bakkie" meer in de stap');
console.log(`bakkierit_tekst_test: ok (${n} controles)`);
