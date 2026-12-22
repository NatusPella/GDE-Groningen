// Stabiele winkel-ids (#1184, shopids.js): gelijkheid met de huidige telling (legacyId == type-index), onafhankelijk van de plaatsingsvolgorde (sid),
// vertaaltabel oud -> nieuw, en dat shops.js b.id uit de positie haalt.
//   node scripts/shopids_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stableShopId, assignShopIds, assignPositionIds, resolveShopId, migrationTable } from '../game/js/shopids.js';
import { positieId } from '../game/js/positieid.js';

let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n')[0]); } };
const lijst = () => [
  { type: 'bakker', x: 100.2, y: 50.4 }, { type: 'bakker', x: 300, y: 80 }, { type: 'garage', x: 100, y: 50 },
  { type: 'bakker', x: 700.6, y: 20 }, { type: 'garage', x: 900, y: 900 }, { type: 'heli', x: 5, y: 5 },
];
// de telling zoals shops.js nameBranches hem tot nu toe deed
const oudeTelling = (l) => { const c = {}; return l.map((s) => `${s.type}-${c[s.type] = (c[s.type] ?? -1) + 1}`); };

t('legacyId is gelijk aan de huidige type-index-telling', () => {
  const l = lijst(); assert.deepEqual(assignShopIds(l).map((s) => s.legacyId), oudeTelling(lijst()));
});
t('het stabiele id hangt aan de plek, niet aan de volgorde: omdraaien geeft dezelfde sid per winkel', () => {
  const a = assignShopIds(lijst()), b = assignShopIds(lijst().reverse());
  const sidOp = (l, x, y, ty) => l.find((s) => s.type === ty && Math.round(s.x) === x && Math.round(s.y) === y).sid;
  for (const s of a) assert.equal(sidOp(b, Math.round(s.x), Math.round(s.y), s.type), s.sid);
  assert.notEqual(a[0].legacyId, b.find((s) => s.sid === a[0].sid).legacyId, 'het oude id verspringt wel: daarom een nieuw id');
});
t('een winkel erbij of eraf verschuift de sid van de rest niet', () => {
  const a = assignShopIds(lijst()), b = assignShopIds([{ type: 'bakker', x: 1, y: 1 }, ...lijst()]);
  for (const s of a) assert.equal(b.find((x) => Math.round(x.x) === Math.round(s.x) && Math.round(x.y) === Math.round(s.y) && x.type === s.type).sid, s.sid);
});
t('twee winkels op dezelfde hele meter krijgen een teller en blijven uniek', () => {
  const l = assignShopIds([{ type: 'bakker', x: 10, y: 10 }, { type: 'bakker', x: 10.2, y: 9.8 }]);
  assert.equal(new Set(l.map((s) => s.sid)).size, 2); assert.equal(l[1].sid, 'bakker@10,10#2');
});
t('alle sids zijn uniek en vertaaltabel en resolve kennen oud en nieuw', () => {
  const l = assignShopIds(lijst());
  assert.equal(new Set(l.map((s) => s.sid)).size, l.length);
  const tab = migrationTable(l); assert.equal(Object.keys(tab).length, l.length);
  for (const s of l) { assert.equal(resolveShopId(l, s.sid), s); assert.equal(resolveShopId(l, s.legacyId), s); assert.equal(tab[s.legacyId], s.sid); }
  assert.equal(resolveShopId(l, 'bestaat-niet'), null); assert.equal(resolveShopId(l, 5), null);
  assert.equal(stableShopId('x', NaN, undefined), 'x@0,0');
});
t('shops.js haalt b.id uit de plek', () => {
  const src = fs.readFileSync(new URL('../game/js/shops.js', import.meta.url), 'utf8');
  assert.match(src, /assignShopIds\(list\)/); assert.match(src, /assignPositionIds\(list\)/);
});

t('het spel-id (b.id) hangt alleen van soort en plek af', () => {
  const basis = [{ type: 'auto', x: 100, y: 200 }, { type: 'auto', x: 900, y: 10 }, { type: 'kleding', x: 100, y: 200 }];
  const a = assignPositionIds(basis.map((s) => ({ ...s })));
  const b = assignPositionIds(basis.map((s) => ({ ...s })).reverse()).reverse();
  assert.deepEqual(a.map((s) => s.id), b.map((s) => s.id));
  assert.equal(new Set(a.map((s) => s.id)).size, 3);
  assert.equal(a[0].id, 'auto-' + positieId('shop', 100, 200));
});

console.log(`shopids_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
