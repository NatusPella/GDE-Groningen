// Ronde langs alle obstakels (#959): wat doet SPATIE bij elke soort prop en vaste voorwerp? Geen verrassingen: alles tot 1,3 m kan
// eroverheen, vaste platte voorwerpen tot 2,2 m kun je op klimmen, wat hoger is blokkeert (je loopt eromheen).
//   node scripts/vault_audit_test.mjs
import './node3d.mjs';
import assert from 'node:assert/strict';
import { vaultDecision, VAULT_MIN_H, VAULT_MAX_H, LEDGE_MAX_H } from '../game/js/vaultkit.js';
const { PROP_DEFAULTS } = await import('../game/js/breakables.js');

let n = 0;
const t = (naam, f) => { n++; try { f(); } catch (e) { console.log('FAIL', naam, e && e.message); throw e; } };
const vrij = { landing: { blocked: false, water: false, drop: 0 } };

// 1) elke soort prop uit het register: de uitkomst past bij de hoogte
const uit = {};
for (const [kind, d] of Object.entries(PROP_DEFAULTS)) {
  const h = d.h || 1;
  const k = vaultDecision(h, vrij);
  uit[kind] = k;
  if (h < VAULT_MIN_H) assert.equal(k, 'hop', kind);
  else if (h <= VAULT_MAX_H) assert.equal(k, 'vault', `${kind} (${h} m) moet eroverheen kunnen`);
  else assert.equal(k, 'block', `${kind} (${h} m) zonder bovenkant blokkeert`);
  n++;
}
// laag meubilair en hekwerk kan er altijd overheen
for (const kind of ['bench', 'bin', 'chair', 'table', 'bike', 'rail', 'vangrail', 'hek']) t(`${kind} kan eroverheen`, () => assert.ok(['vault', 'hop'].includes(uit[kind]), uit[kind]));

// 2) vaste platte voorwerpen mét bovenkant: klimmen als ze te hoog zijn om over te stappen
for (const [naam, h, verwacht] of [['aardappelkist', 1.6, 'ledge'], ['graanbaal', 1.45, 'ledge'], ['hooibaal', 1.5, 'ledge'], ['kabelhaspel', 1.2, 'vault'], ['pallet met kratten', 2.0, 'ledge'], ['zeecontainer', 2.7, 'block']]) {
  t(`${naam} (${h} m) -> ${verwacht}`, () => assert.equal(vaultDecision(h, { ...vrij, ledge: true }), verwacht));
}
// 3) zonder bovenkant blokkeert alles boven 1,3 m, ook een kist
t('een kist zonder bovenkant blokkeert (geen door-de-kist-springen)', () => assert.equal(vaultDecision(1.6, vrij), 'block'));
// 4) water of een te diepe overkant: niet eroverheen, wel erop als het kan
t('een muurtje met water erachter wordt niet genomen zonder opzet', () => assert.notEqual(vaultDecision(1.0, { landing: { water: true }, deliberate: false }), 'vault'));
t('grenzen kloppen met de constanten', () => assert.ok(VAULT_MAX_H === 1.3 && LEDGE_MAX_H === 2.2));
console.log(`vault_audit_test: ${n} controles ok; per soort prop: ` + Object.entries(uit).map(([k, v]) => `${k}=${v}`).join(' '));
