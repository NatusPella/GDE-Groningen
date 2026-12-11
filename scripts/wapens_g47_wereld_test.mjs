// G47: de jachtwinkel (Baflo) en de garagebox (Selwerd) op de echte kaart, met dezelfde plaatsing als main.js (lib/shopworld.mjs):
// de deur staat vrij (geen gebouw, geen water), het bord van de jachtwinkel kijkt naar de Eenrumerweg die er vlak voor ligt, de
// hoogzit staat op het erf (niet in een gebouw, niet op de weg), het bord van de garagebox hangt op de deur van een echte
// garagebox en het menu van elke winkel verkoopt zijn eigen wapens. Zonder game/world sluit de test af met SKIP.
//   node scripts/wapens_g47_wereld_test.mjs
import assert from 'node:assert/strict';
import { laadShopWereld } from './lib/shopworld.mjs';
import { heeftWereld } from './lib/stadtegels.mjs';

if (!heeftWereld()) { console.log('SKIP wapens_g47_wereld_test.mjs: geen game/world (cd desktop && npm run stage, of een junction naar een gebouwde wereld)'); process.exit(0); }
const Wd = await laadShopWereld();
if (!Wd) { console.log('SKIP wapens_g47_wereld_test.mjs: geen provinciewereld'); process.exit(0); }
const { map, world, S, T } = Wd;
const { loadArea } = await import('./worldload.mjs');
const U = await import('../game/js/util.js');
const { gridItems } = await import('../game/js/spatialgrid.js');

let n = 0, fails = 0;
const t = async (name, fn) => { n++; try { await fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.message).split('\n').slice(0, 3).join(' | ')); } };
const inGebouw = (x, y) => map.buildingsNear(x, y, 3).some((b) => U.pointInPolygon(x, y, b.pts));
const vrij = (x, y, r) => !inGebouw(x, y) && [0, 1, 2, 3, 4, 5, 6, 7].every((i) => !inGebouw(x + Math.cos(i * Math.PI / 4) * r, y + Math.sin(i * Math.PI / 4) * r));
function wegBij(x, y, R, naam = null) {
  let best = null;
  for (const rd of gridItems(map.roadGrid)) {
    if (naam && rd.name !== naam) continue;
    const p = rd.pts;
    for (let i = 0; i + 1 < p.length; i++) { const c = U.closestPointOnSegment(x, y, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]); if (c.dist2 < R * R && (!best || c.dist2 < best.d2)) best = { d2: c.dist2, x: c.x, y: c.y, name: rd.name }; }
  }
  return best;
}
const shops = S.getShopsForRender();
const jacht = shops.find((s) => s.type === 'jacht'), box = shops.find((s) => s.type === 'garagebox');
for (const s of [jacht, box].filter(Boolean)) await loadArea(T, [s.x - 60, s.y - 60, s.x + 60, s.y + 60]);

await t('er staat precies één jachtwinkel en één garagebox, met een naam', () => {
  assert.equal(shops.filter((s) => s.type === 'jacht').length, 1);
  assert.equal(shops.filter((s) => s.type === 'garagebox').length, 1);
  assert.equal(jacht.name, 'Wildwissel Baflo');
  assert.equal(box.name, 'Box 13 Selwerd');
  assert.equal(shops[shops.length - 1].type, 'heli', 'de helikopterdealer blijft de laatste');
});
await t('de deur van de jachtwinkel staat vrij en het bord kijkt naar de Eenrumerweg', () => {
  assert.ok(vrij(jacht.x, jacht.y, 3), 'drie meter vrij rond de deur');
  assert.ok(!U.isInWater(map, jacht.x, jacht.y));
  const w = wegBij(jacht.x, jacht.y, 12, 'Eenrumerweg');
  assert.ok(w, 'de Eenrumerweg ligt binnen 12 m');
  const d = Math.sqrt(w.d2), dot = ((w.x - jacht.x) * jacht.kiosk.nx + (w.y - jacht.y) * jacht.kiosk.ny) / d;
  assert.ok(dot > 0.9, `het bord kijkt naar de weg (${dot.toFixed(2)})`);
  assert.ok(d > 3, 'de deur staat niet op de rijbaan');
});
await t('de hoogzit staat op het erf: niet in een gebouw, niet op een weg', () => {
  const h = jacht.hoogzit;
  assert.ok(vrij(h.x, h.y, 1.8));
  const w = wegBij(h.x, h.y, 4);
  assert.ok(!w, `een weg op ${w && Math.sqrt(w.d2).toFixed(1)} m`);
});
await t('de garagebox: de deur in het steegje, het bord op de deur van een echte garagebox', () => {
  assert.ok(!inGebouw(box.x, box.y) && vrij(box.x, box.y, 1.2), 'de deur staat vrij');
  const f = box.face;
  const achter = map.buildingsNear(f.x - f.nx * 0.6, f.y - f.ny * 0.6, 2).find((b) => U.pointInPolygon(f.x - f.nx * 0.6, f.y - f.ny * 0.6, b.pts));
  assert.ok(achter && achter.type === 'garage', `achter het bord staat een garage (${achter && achter.type})`);
  assert.ok(!inGebouw(f.x + f.nx * 0.6, f.y + f.ny * 0.6), 'voor het bord is het buiten');
});
await t('elke winkel verkoopt zijn eigen wapens', () => {
  world.ammo = world.ammo || {}; world.weapon = 'fists'; world.health = 100;
  const ids = (s) => S.shopMenuFor(world, s).sections().flatMap((x) => x.items).map((x) => x.id).filter((x) => x.startsWith('w-')).sort();
  assert.deepEqual(ids(jacht), ['w-dubbelloops', 'w-jachtgeweer']);
  assert.deepEqual(ids(box), ['w-karabijn', 'w-mitrailleur', 'w-revolver']);
});

console.log(`wapens_g47_wereld_test: ${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
