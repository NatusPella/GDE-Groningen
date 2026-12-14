// Het woningbord en de kaartlaag Woningen op de ECHTE kaartdata (#1409, golf 13): world.map.buildingsNear geeft woonpanden met { osm, type, pts, h }, kaartRijen maakt er rijen van,
// het bord en de markers volgen. Zwaar (laadt de stad uit data/cache/province, enkele minuten) en geen onderdeel van de lichte suite: zonder die data sluit de test af met SKIP.
//   GDE_PROVINCE_SRC=<pad naar data/cache/province> node scripts/woningbord_kaartdata_test.mjs
import assert from 'node:assert/strict';
import './node3d.mjs';
const { GameMap } = await import('../game/js/mapdata.js');
const { loadStadData } = await import('./lib/loadworld.mjs');
const { kaartRijen, bordAanbod } = await import('../game/js/bezitwoningen.js');
const { woningKaartMarkers } = await import('../game/js/woningkaart.js');
const { districtAt } = await import('../game/js/districtat.js');

const map = new GameMap(await loadStadData({ extras: true }));
const punten = (map.meta && map.meta.neighbourhoodPoints) || [];
assert.ok(punten.length > 0, 'de kaart heeft wijkpunten');
let n = 0; const t = (naam, f) => { f(); n++; console.log('ok', naam); };
const wijkVan = (x, y) => { const b = districtAt(punten, x, y); return (b && b.name) || ''; };

// het eerste wijkpunt met woonpanden eromheen
let x = 0, y = 0, rows = [];
for (const p of punten) { rows = kaartRijen(map, p.x, p.y, 900); if (rows.length >= 10) { x = p.x; y = p.y; break; } }

t('kaartRijen geeft op een echte tegel woonpanden met een echte OSM-id, plek, oppervlakte en type', () => {
  assert.ok(rows.length >= 10, `minstens 10 woonpanden rond een wijkpunt, kreeg ${rows.length}`);
  for (const r of rows) {
    assert.ok(Number.isSafeInteger(r.osm) && r.osm > 0); assert.ok(Number.isFinite(r.x) && Number.isFinite(r.y));
    assert.ok(r.m2 > 3 && r.m2 < 50000, `m2 ${r.m2}`); assert.ok(typeof r.type === 'string' && r.type.length); assert.ok(Number.isFinite(r.h));
    assert.ok(Math.hypot(r.x - x, r.y - y) < 1000);
  }
  assert.equal(new Set(rows.map((r) => r.osm)).size, rows.length, 'geen dubbele id');
});
t('het bord op de echte rijen heeft huur en koop, met prijzen binnen de grenzen van het aanbod', () => {
  const o = bordAanbod(rows, x, y, wijkVan);
  assert.ok(o.length > 0 && o.length <= 12);
  for (const a of o) { assert.ok(a.prijs >= 2000 && Number.isFinite(a.huurPerDag) && a.huurPerDag >= 1); assert.ok(a.modus === 'huur' || a.modus === 'koop'); }
  const groot = bordAanbod(rows, x, y, wijkVan).length + woningKaartMarkers({ rows, x, y, wijkVan }).length;
  assert.ok(groot > 0);
});
t('de kaartlaag toont markers K en H op de echte plekken van de panden, en dezelfde rijen geven dezelfde markers', () => {
  const m = woningKaartMarkers({ rows, x, y, wijkVan });
  assert.ok(m.length > 5);
  const byOsm = new Map(rows.map((r) => [String(r.osm), r]));
  for (const k of m) { const r = byOsm.get(k.id); assert.ok(r, 'marker hoort bij een rij'); assert.equal(k.x, r.x); assert.equal(k.y, r.y); }
  assert.deepEqual(m, woningKaartMarkers({ rows: kaartRijen(map, x, y, 900), x, y, wijkVan }));
});
console.log(`${n} tests ok`);
