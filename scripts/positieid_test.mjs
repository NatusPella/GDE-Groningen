// Stabiel id uit de positie (#1184): vast per plek, onafhankelijk van de volgorde, en een oud id verspringt niet in een save.
// node scripts/positieid_test.mjs
import { positieId, positieVanId, wijsIdsToe, migreerId, migreerLijst, POS_GRID, idKinds } from '../game/js/positieid.js';
let n = 0, fails = 0;
const ok = (c, name, info = '') => { n++; if (!c) { fails++; console.log(`FAIL ${name}${info !== '' ? ` (${info})` : ''}`); } };
ok(positieId('shop', 12.3, -45.6) === positieId('shop', 12.3, -45.6), 'dezelfde plek geeft hetzelfde id');
ok(positieId('shop', 12.3, -45.6) !== positieId('garage', 12.3, -45.6), 'een andere soort geeft een ander id');
ok(positieId('shop', 12.3, -45.6) === positieId('shop', 12.4, -45.7), 'binnen dezelfde 0,5 m cel hetzelfde id');
ok(positieId('shop', 12.3, 5) !== positieId('shop', 12.3, 6), 'een meter verder is een ander id');
ok(positieId('onzin', 1, 1) === null && positieId('shop', NaN, 1) === null, 'ongeldige invoer geeft null');
for (const k of idKinds()) {
  const id = positieId(k, -1234.5, 98765.5), p = positieVanId(id);
  ok(p && p.kind === k && Math.abs(p.x + 1234.5) <= POS_GRID && Math.abs(p.y - 98765.5) <= POS_GRID, `de plek komt terug uit het id (${k})`, id);
}
// volgorde-onafhankelijk, ook bij twee op een plek
const items = [{ x: 5, y: 5, name: 'Bakker' }, { x: 5.1, y: 5.1, name: 'Aardappel' }, { x: 50, y: 7, name: 'Slager' }];
const a = wijsIdsToe('shop', items), b = wijsIdsToe('shop', [...items].reverse());
ok(items.every((it) => a.get(it) === b.get(it)), 'de ids hangen niet van de invoervolgorde af');
ok(new Set(items.map((it) => a.get(it))).size === 3, 'twee op een plek krijgen toch twee ids');
ok(a.get(items[1]).endsWith('') && !a.get(items[1]).includes('.') && a.get(items[0]).endsWith('.1'), 'de eerste op naam houdt het kale id');
// migratie
const oud = migreerId({ id: 4711, x: 12.3, y: -45.6 }, 'shop');
ok(oud.gemigreerd && oud.id === positieId('shop', 12.3, -45.6) && oud.oud === 4711, 'een oud id met positie wordt omgezet');
ok(migreerId({ id: positieId('shop', 1, 1) }, 'shop').gemigreerd === false && migreerId({ id: positieId('shop', 1, 1) }, 'shop').id === positieId('shop', 1, 1), 'een nieuw id blijft staan');
const zonder = migreerId({ id: 77 }, 'shop');
ok(zonder.id === 77 && zonder.onbekend, 'zonder positie blijft het oude id gelden');
const l = migreerLijst([{ id: 1, x: 2, y: 3 }, { id: 'zz' }, null, { id: positieId('cafe', 9, 9) }], 'cafe');
ok(l.refs.length === 3 && l.omgezet === 1 && l.onbekend === 1, 'een lijst migreert in een keer en telt mee');
ok(JSON.stringify(migreerLijst(l.refs, 'cafe').refs.slice(0, 1)) === JSON.stringify(l.refs.slice(0, 1)), 'migreren is idempotent');
console.log(`positieid_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
