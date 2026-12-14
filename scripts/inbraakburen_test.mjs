// Inbreken (#1401, golf13): de buren herkennen je, per speler (game/js/inbraakburen.js). Pure regels en een bronscan van de glue.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { noteOntdekt, buurtSleutel, burenStand, wisBuren, BUURT_CEL, BUREN_GEHEUGEN_S, BUREN_MAX, DEUK_MAX, BUREN_TEKST } from '../game/js/inbraakburen.js';
import { typeVan } from '../game/js/inbraakgesprek.js';
import { wisInbraak } from '../game/js/multiplayerinbraak.js';
const bron = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');

// woningen met een bekend bewonerstype zoeken
const metType = (type, vanaf = 1) => { for (let s = vanaf; s < 5000; s++) if (typeVan(s) === type) return s; throw new Error('geen ' + type); };
const gewoon = []; for (let s = 1; gewoon.length < 6; s++) if (typeVan(s) === 'gewoon') gewoon.push(s);

{ // de buurt is een raster
  assert.equal(buurtSleutel(5, 5), buurtSleutel(BUURT_CEL - 1, 0)); assert.notEqual(buurtSleutel(5, 5), buurtSleutel(BUURT_CEL + 1, 5));
}
{ // dezelfde buurt: de deuk groeit, maximaal DEUK_MAX
  const w = {}; const r = gewoon.map((s, i) => noteOntdekt(w, 10, 10, s, i));
  assert.deepEqual(r.map((x) => x.n), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(r.map((x) => x.rep), [-1, -2, -3, -4, -4, -4]);
  assert.equal(r[0].tekst, BUREN_TEKST.eerste); assert.equal(r[1].tekst, BUREN_TEKST.herhaling(2));
  assert.ok(r.every((x) => x.rep >= DEUK_MAX));
}
{ // een andere buurt begint opnieuw, en de herinnering is per speler (eigen wereld)
  const a = {}, b = {};
  noteOntdekt(a, 0, 0, gewoon[0], 0); noteOntdekt(a, 0, 0, gewoon[1], 1);
  assert.equal(noteOntdekt(a, BUURT_CEL * 3, 0, gewoon[2], 2).rep, -1, 'een andere buurt kent je nog niet');
  assert.equal(noteOntdekt(b, 0, 0, gewoon[0], 0).rep, -1, 'de wereld van een medespeler weet niets van jouw ontdekkingen');
}
{ // dezelfde woning telt niet dubbel; de buren vergeten het na een tijd
  const w = {}; noteOntdekt(w, 0, 0, gewoon[0], 0);
  assert.equal(noteOntdekt(w, 0, 0, gewoon[0], 5).rep, 0, 'dezelfde woning telt niet nog eens');
  assert.equal(noteOntdekt(w, 0, 0, gewoon[1], BUREN_GEHEUGEN_S + 100).n, 1, 'vergeten: weer de eerste keer');
}
{ // buurtapp weegt zwaarder en verspreidt het nieuws
  const w = {}, s = metType('buurtapp');
  const r = noteOntdekt(w, 0, 0, s, 0);
  assert.equal(r.rep, -2); assert.equal(r.tekst, BUREN_TEKST.eerste);
  const r2 = noteOntdekt(w, 0, 0, metType('buurtapp', s + 1), 1);
  assert.equal(r2.tekst, BUREN_TEKST.buurtapp);
}
{ // begrensd geheugen
  const w = {}; for (let i = 0; i < BUREN_MAX + 10; i++) noteOntdekt(w, i * BUURT_CEL, 0, 100 + i, i);
  assert.ok(burenStand(w).size <= BUREN_MAX);
  wisBuren(w); assert.equal(burenStand(w).size, 0);
  noteOntdekt(w, 0, 0, 1, 0); wisInbraak(w); assert.equal(burenStand(w).size, 0, 'een nieuwe save of sessie wist de buren');
}
{ // glue
  const i = bron('inbraak.js');
  assert.match(i, /noteOntdekt\(w, fr\.ox, fr\.oy, ls\.plan\.seed/); assert.match(i, /burenHerkennen\(w, ls\)/);
  assert.match(i, /changeReputation\(r\.rep, w\)/, 'de eigen reputatie van de speler');
  assert.doesNotMatch(bron('inbraakburen.js'), /Math\.random|coopnet|sendEvent/, 'deterministisch en niet over het net');
}
console.log('inbraakburen_test: OK');
