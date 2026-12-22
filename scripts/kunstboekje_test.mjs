// #1733: het Kunstroute-boekje onder Prestaties.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { kunstBoekjeModel, kunstBoekjeHtml, zetKunstRijen } from '../game/js/kunst/kunstboekje.js';
import { KUNSTWERKEN } from '../game/js/kunst/artworks.js';

assert.match(kunstBoekjeHtml(kunstBoekjeModel([], KUNSTWERKEN)), /Nog niets ontdekt/);
const m = kunstBoekjeModel(['kw001', 'bestaat-niet'], KUNSTWERKEN);
assert.equal(m.regels.length, 1); assert.equal(m.regels[0].titel, 'Peerd van Ome Loeks');
assert.match(kunstBoekjeHtml(kunstBoekjeModel(['kw001'], KUNSTWERKEN)), /1 van de 100 ontdekt, nog 99 te gaan/);
assert.equal(KUNSTWERKEN.length, m.totaal);
zetKunstRijen(KUNSTWERKEN);
assert.equal(kunstBoekjeModel(['kw001']).regels.length, 1);
const lees = (f) => fs.readFileSync(new URL('../game/js/' + f, import.meta.url), 'utf8');
assert.match(lees('achievementsui.js'), /kunstBoekjeHtml\(kunstBoekjeModel\(/);
assert.match(lees('kunst/kunst3d.js'), /zetKunstRijen\(data\)/);
console.log('kunstboekje_test: ok');
