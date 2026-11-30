// De horecazaken-audit (scripts/world/horecazaken_audit.mjs): "geen twee gelijke namen binnen 150 m" kijkt over celgrenzen heen (AI-review 30-11: alleen de eigen cel
// van 50 m werd doorzocht).   node scripts/horecazaken_audit_test.mjs
import assert from 'node:assert/strict';
import { auditeer, fouten } from './world/horecazaken_audit.mjs';
import { NAMEN, SOORTEN, soortVan } from '../game/js/horecanamen.js';

const soort = SOORTEN.indexOf(soortVan(0));
const zaak = (x, y, naam = 0) => [x, y, 0, 0, soort, naam, 0];   // z[6] = 0: vrijstaand, dus geen wereld nodig
const wereld = { buildings: { near: () => [] } };
const dubbel = (zaken) => auditeer(zaken, [], wereld).dubbeleNaamBinnen150m;

assert.equal(dubbel([zaak(10, 10), zaak(30, 10)]), 1, 'dezelfde cel: een dubbele naam');
assert.equal(dubbel([zaak(45, 10), zaak(60, 10)]), 1, '15 m uit elkaar over een celgrens: een dubbele naam');
assert.equal(dubbel([zaak(10, 10), zaak(130, 10)]), 1, '120 m uit elkaar, twee cellen verder: een dubbele naam');
assert.equal(dubbel([zaak(10, 10), zaak(100, 100)]), 1, 'schuin over meerdere cellen binnen 150 m (141 m)');
assert.equal(dubbel([zaak(10, 10), zaak(200, 10)]), 0, '190 m uit elkaar is ver genoeg');
assert.equal(dubbel([zaak(10, 10), zaak(60, 10, 1)]), 0, 'andere naam: geen dubbel');
assert.ok(NAMEN.length > 1);
assert.equal(dubbel([zaak(10, 10), zaak(130, 10), zaak(250, 10)]), 2, 'drie op een rij: twee paren binnen 150 m');
assert.ok(fouten(auditeer([zaak(45, 10), zaak(60, 10)], [], wereld)).some((f) => /dubbele namen binnen 150 m/.test(f)), 'fouten() meldt het');
console.log('horecazaken_audit_test: ok');
