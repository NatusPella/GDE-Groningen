// Pure test van de geweldloze uitweg bij inbreken (#1401): scripts/inbraakgesprek_test.mjs. Regels in game/js/inbraakgesprek.js.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { maakBewoner, bewonerTik, REACTIE_S } from '../game/js/inbraakregels.js';
import { kanPraten, boeteVan, praatJeEruit, afgesproken, uitTekst, GESPREK_TEKST, BOETE_BASIS, GESPREK_TOETS } from '../game/js/inbraakgesprek.js';

// een wakkere bewoner die je ziet, belt na REACTIE_S; praten kan tot hij gebeld heeft
const wakker = () => { const b = maakBewoner(11, 12); Object.assign(b, { thuis: true, slaapt: false, fase: 'wakker', slaap: 1 }); return b; };
const ziet = { afstand: 3, zicht: true, beweegt: false, sluipt: false };
let b = wakker();
assert.equal(kanPraten(b), false, 'nog niet gezien: niets te bespreken');
bewonerTik(b, ziet, 0.2);
assert.equal(kanPraten(b), true, 'hij ziet je: aanspreken kan');
bewonerTik(b, ziet, REACTIE_S); assert.equal(b.fase, 'belt');
assert.equal(kanPraten(b), true);

// de leges: deterministisch per woning, tussen de basis, en de helft van je buit erbovenop
for (const s of [1, 5, 99, 123456]) {
  assert.equal(boeteVan(s, 0), boeteVan(s, 0));
  assert.ok(boeteVan(s, 0) >= BOETE_BASIS[0] && boeteVan(s, 0) <= BOETE_BASIS[1]);
  assert.equal(boeteVan(s, 80), boeteVan(s, 0) + 40);
}
assert.equal(boeteVan(7, -50), boeteVan(7, 0), 'negatieve buit telt niet');

// te weinig geld: het lukt niet, hij belt gewoon
let r = praatJeEruit(b, 5, 11, 0);
assert.equal(r.ok, false); assert.equal(r.kosten, 0); assert.match(r.tekst, /telefoon/); assert.equal(b.fase, 'belt');
// genoeg geld: hij wordt gesust en belt nooit meer, ook niet na lang wachten
const boete = boeteVan(11, 40);
r = praatJeEruit(b, boete, 11, 40);
assert.equal(r.ok, true); assert.equal(r.kosten, boete); assert.equal(b.fase, 'gesust'); assert.equal(afgesproken(b), true);
assert.deepEqual(bewonerTik(b, ziet, 30), [], 'een gesuste bewoner belt niet meer');
assert.equal(b.fase, 'gesust');
assert.equal(praatJeEruit(b, 9999, 11, 0).ok, false, 'twee keer betalen kan niet');

// geen praatje met een slapende, afwezige of neergeslagen bewoner, of eentje die al gebeld heeft
for (const fase of ['slaap', 'weg', 'neer', 'gebeld']) assert.equal(kanPraten({ fase, zietT: 0 }), false, fase);

// de teksten: Nederlands, de boete staat erin, geen geweld en geen merken
for (let i = 0; i < GESPREK_TEKST.uit.length; i++) { const t = GESPREK_TEKST.uit[i](42); assert.match(t, /€42/); }
assert.equal(uitTekst(3, 40), uitTekst(3, 40), 'zelfde woning, zelfde regel');
assert.doesNotMatch(JSON.stringify([GESPREK_TEKST.aanbod(40), GESPREK_TEKST.afspraak, GESPREK_TEKST.tekort(40, 3)]), /police|fine|bloed|dood|slaan/i);
assert.equal(GESPREK_TOETS, 'g');

// koppeling: zonder de glue in inbraak.js doet de toets niets
const bron = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
assert.match(bron('inbraak.js'), /praatJeEruit\(b, w\.money/, 'G praat je eruit');
assert.match(bron('inbraak.js'), /w\.money = Math\.max\(0, \(w\.money \|\| 0\) - r\.kosten\)/, 'de leges gaan van het eigen geld');
assert.match(bron('inbraak.js'), /changeReputation\(REPUTATIE_GESPREK/, 'een kleine deuk in de eigen naam');
assert.match(bron('inbraak.js'), /afgesproken\(h\.bewoner\)/, 'na het gesprek blijft de buit liggen');
assert.match(bron('inbraakregels.js'), /b\.fase === 'gesust'\) return ev/, 'een gesuste bewoner doet niets meer');
assert.match(bron('world.js'), /inbraakGesprek: 0/);
assert.doesNotMatch(bron('inbraakgesprek.js'), /Math\.random/, 'deterministisch');
console.log('inbraakgesprek_test: OK');
