// De aandenkens van de reisstappen (game/js/souvenirs.js): bestaande stappen, geen geld, Nederlandse tekst, vlaggen per speler, en de wiring in story.js en Te doen.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SOUVENIRS, SOORTEN, souvenirVoor, souvenirVlag, verzameling } from '../game/js/souvenirs.js';
import { STEPS } from '../game/js/storyarc.js';
let n = 0; const t = (m, f) => { f(); n++; };
t('elk aandenken hoort bij een bestaande reisstap', () => { for (const id of Object.keys(SOUVENIRS)) { const s = STEPS.find((x) => x.id === id); assert.ok(s, id); assert.equal(s.goal && s.goal.type, 'reis', id + ' is een reisstap'); } });
t('elk aandenken heeft een bekende soort, een naam en een regel', () => { for (const [id, s] of Object.entries(SOUVENIRS)) { assert.ok(SOORTEN[s.soort], id); assert.ok(s.naam.length > 8 && s.regel.length > 20, id); } });
t('minstens twintig aandenkens, van alle vier de soorten behalve hooguit één', () => { assert.ok(Object.keys(SOUVENIRS).length >= 20); const soorten = new Set(Object.values(SOUVENIRS).map((s) => s.soort)); assert.ok(soorten.size >= 3); });
t('geen echte merken, geen winter, geen "de Grunn"', () => { const tekst = JSON.stringify(SOUVENIRS); assert.ok(!/\b(McDonald|KFC|HEMA|Jumbo|Albert Heijn|NS)\b/.test(tekst) && !/\b(winter|sneeuw|schaats|kerst)\b/i.test(tekst) && !/de Grunn\b/.test(tekst)); });
t('de verzameling telt de vlaggen van de speler', () => { const v = new Set([souvenirVlag('D3'), souvenirVlag('Z2'), 'iets-anders']); const z = verzameling(v); assert.equal(z.n, 2); assert.equal(z.totaal, Object.keys(SOUVENIRS).length); assert.equal(verzameling(() => false).n, 0); assert.equal(souvenirVoor('niet-bestaand'), null); });
t('story.js zet de vlag bij echt afronden, niet bij overslaan', () => { const s = fs.readFileSync(new URL('../game/js/story.js', import.meta.url), 'utf8'); assert.match(s, /souvenirVoor\(step\.id\)/); assert.match(s, /!quiet && !skipped\) \{ const sv = souvenirVoor/); });
t('een aandenken verandert de geldkromme niet (geen geld, geen kosten)', () => { for (const s of Object.values(SOUVENIRS)) assert.ok(!('geld' in s) && !('prijs' in s)); });
console.log(`souvenirs_test: ${n} controles ok`);
