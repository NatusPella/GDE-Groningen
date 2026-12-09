// #1479 (S7, landbouw-audit 09-12): Te doen kent de akker. Oogstklaar, een volle schuur en een contract dat bijna afloopt
// komen als rij met het perceel als kaartdoel; een rustige akker geeft geen rij. Ook de zeilregatta staat nu in Te doen.
//   node scripts/todoakker_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { akkerTodoItems, CONTRACT_KRAP_UUR } from '../game/js/todoakker.js';
import { nieuweBoerderij } from '../game/js/boerderij.js';
import { START_PERCEEL } from '../game/js/percelen.js';

assert.deepEqual(akkerTodoItems(null), [], 'zonder boerderij: niets');
const b = nieuweBoerderij();
b.bedrijf.percelen = { [START_PERCEEL]: { soort: 'akker' } };
b.bedrijf.actief = START_PERCEEL;
b.perceel = { x: 1200, y: -300, a: 0 };
assert.deepEqual(akkerTodoItems(b), [], 'een braak veld zonder schuur of contract: geen rij');

// rijp
b.uren = 100;
b.veld = { ...b.veld, fase: 'gezaaid', gewas: 'aardappelen', gezaaidOp: 0 };
let rijen = akkerTodoItems(b);
assert.equal(rijen.length, 1);
assert.match(rijen[0].title, /^Oogstklaar: Aardappelen/);
assert.deepEqual([rijen[0].goal.kind, rijen[0].goal.x, rijen[0].goal.y], ['place', 1200, -300], 'het doel is het perceel');
assert.equal(rijen[0].group, 'loopbanen');

// schuur vol (dan geen oogst: eerst afleveren)
b.schuur = { gewas: 'aardappelen', kg: 1650, kwaliteit: 1, veld: START_PERCEEL };
rijen = akkerTodoItems(b);
assert.ok(rijen.some((r) => r.key === 'akker:schuur' && /1\.650 kg aardappelen/.test(r.meta)), 'de volle schuur staat erin, met Nederlands getal');

// contract: alleen als het krap wordt
b.contracten.actief = [{ id: 'contract-3-uien', gewas: 'uien', kg: 2000, geleverd: 500, deadline: b.uren + 60 }];
assert.ok(!akkerTodoItems(b).some((r) => r.key.startsWith('akker:contract')), 'nog ruim de tijd: geen rij');
b.contracten.actief[0].deadline = b.uren + CONTRACT_KRAP_UUR - 4;
const c = akkerTodoItems(b).find((r) => r.key.startsWith('akker:contract'));
assert.ok(c && c.title === 'Contract loopt over 20 uur af' && /nog 1\.500 kg uien/.test(c.meta), 'krap contract: een rij met wat nog moet');
b.contracten.actief[0].geleverd = 2000;
assert.ok(!akkerTodoItems(b).some((r) => r.key.startsWith('akker:contract')), 'alles geleverd: geen rij');

// todo.js zet ze in de catalogus, en de regatta heeft een rij
const todo = fs.readFileSync(new URL('../game/js/todo.js', import.meta.url), 'utf8');
assert.ok(/\.\.\.akkerItems\(\)/.test(todo), 'todo.js neemt de akkerrijen op');
assert.ok(/key: 'mg:regatta'/.test(todo) && /standRec\(PLAS\.record\)/.test(todo), 'de zeilregatta staat in Te doen, met het record van de Hoornse Plas');
console.log('todoakker_test ok');
