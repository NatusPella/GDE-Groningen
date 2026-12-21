// Kwaliteitsronde 0.70, S11 (#1478): de veerdienst heette "Veerdienst Lauwers" (Lauwerszee, regio Wadden, kapitein Lauwers), maar de
// pont vaart op de Diepenring in de stad tussen Oosterhaven en Poelestraat (sidejob_veer.js). De naam past nu bij de plek, en het
// verhaal (h11y-zout) noemt dezelfde naam. #1298: de regel en de verhaalstap worden nu echt geladen, niet als tekst gelezen.
//   node scripts/veerdienst_naam_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';

const { BIJBANEN } = await import('../game/js/bijbaanregels.js');
const { veerdienst } = await import('../game/js/sidejob_veer.js');
const { h11Steps } = await import('../game/js/storyarc_u40_h4h11h12.js');

const regel = BIJBANEN.find((b) => b.id === 'veerdienst');
assert.ok(regel, 'de veerdienst staat in de bijbaanregels');
assert.equal(regel.naam, 'Pont Diepenring');
assert.equal(regel.regio, 'stad');
assert.doesNotMatch(JSON.stringify({ naam: regel.naam, bedrijf: regel.bedrijf, regio: regel.regio, intro: regel.intro, blurb: regel.blurb }), /Lauwers|wadden/i, 'geen Wadden-naam meer voor een pont op de Diepenring');
assert.ok(veerdienst && typeof veerdienst === 'object', 'sidejob_veer levert de veerdienst');
assert.doesNotMatch(JSON.stringify(Object.values(veerdienst).filter((v) => typeof v !== 'function')), /Lauwers/, 'de bijbaan zelf noemt Lauwers niet');
// het verhaal: elke stap met tekst die over de pont gaat noemt dezelfde naam
const stappen = h11Steps((id, akte, titel, doel, extra) => ({ id, titel, doel, ...extra }));
const tekst = JSON.stringify(stappen);
assert.match(tekst, /Twee overtochten met de Pont Diepenring/, 'het verhaal noemt dezelfde naam');
assert.doesNotMatch(tekst, /Veerdienst Lauwers/);
console.log('veerdienst_naam_test: 7 ok');
