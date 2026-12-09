// Verhaal > Dagboek (S7, #1479): recap en dagboek van storyrecap.js in het pauzemenu, spoilervrij en per speler.
//   node scripts/verhaaldagboek_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dagboekHtml, dagboekInvoer } from '../game/js/verhaaldagboek.js';
import { STEPS, PARTS, WHY } from '../game/js/storyarc.js';
import { DOSSIERS } from '../game/js/characterdossiers.js';

const stand = (k, skip = []) => STEPS.map((s, i) => ({ id: s.id, done: i < k, skipped: skip.includes(s.id), current: i === k }));
const data = (k, skip) => ({ steps: STEPS, stand: stand(k, skip), dossiers: DOSSIERS, parts: PARTS, why: WHY });

// een nieuw spel: de recap staat er (Nu), het dagboek zegt eerlijk dat het leeg is
const nieuw = dagboekHtml(data(0));
assert.ok(nieuw.includes('Tot nu toe') && nieuw.includes('<dt>Nu</dt>'), 'recap bij een nieuw spel');
assert.ok(nieuw.includes('Nog niets in het dagboek'), 'leeg dagboek');

// na tien stappen: elke gespeelde stap met een doelregel staat erin, de nieuwste eerst
const k = 10;
const html = dagboekHtml(data(k));
const titels = [...html.matchAll(/<span class="db-titel">([^<]*)<\/span>/g)].map((m) => m[1]);
const metLead = STEPS.slice(0, k).filter((s) => s.lead && s.lead[1]);
assert.ok(titels.length > 0 && titels.length <= metLead.length, 'dagboek heeft de gespeelde stappen');
assert.equal(titels[0], metLead[metLead.length - 1].title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'), 'de nieuwste eerst');
// geen stap die nog moet komen
for (const s of STEPS.slice(k + 1)) if (s.title && !STEPS.slice(0, k).some((d) => d.title === s.title)) assert.ok(!titels.includes(s.title), 'geen toekomstige stap: ' + s.title);

// een overgeslagen stap telt voor waar je staat, niet als gespeeld in het dagboek
const skip = metLead[0].id;
const inv = dagboekInvoer(STEPS, stand(k, [skip]));
assert.ok(inv.done.has(skip) && !inv.gespeeld.has(skip) && inv.current && inv.current.id === STEPS[k].id, 'overgeslagen: gedaan, niet gespeeld');
assert.ok(!dagboekHtml(data(k, [skip])).includes('<span class="db-titel">' + metLead[0].title + '</span>') || metLead.filter((s) => s.title === metLead[0].title).length > 1, 'overgeslagen stap staat niet in het dagboek');

// geen spoiler: wie nog niet ontmoet is, staat niet in "Wie is wie" (storyrecap.js beslist; hier alleen dat de rij uit die recap komt)
const laat = DOSSIERS.filter((d) => d.tier === 'supporting' && d.firstStep && STEPS.findIndex((s) => s.id === d.firstStep) > k);
const wie = (html.match(/<dt>Wie is wie<\/dt><dd>([^<]*)<\/dd>/) || [, ''])[1];
for (const d of laat) assert.ok(!wie.includes(String(d.name)), 'nog niet ontmoet in Wie is wie: ' + d.name);

// het pauzemenu heeft het tabblad en tekent het met de stand van deze speler
const pm = fs.readFileSync(new URL('../game/js/pausemenu.js', import.meta.url), 'utf8');
assert.ok(pm.includes("verhaal: [['opdrachten', 'Opdrachten'], ['personages', 'Personages'], ['dagboek', 'Dagboek']]"), 'tabblad Dagboek');
assert.ok(/dagboekHtml\(\{ steps: STORY_STEPS, stand: getStorySteps\(\), dossiers: DOSSIERS, parts: STORY_PARTS, why: STORY_WHY \}\)/.test(pm), 'getekend uit de eigen verhaalstand');
console.log('verhaaldagboek_test ok');
