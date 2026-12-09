// #1016 (S9b): de verre laag bij hard rijden. Onderweg komt er elke paar seconden een tegel bij of gaat er een weg (map.geoVer);
// farlod bouwde dan de basisindex opnieuw en hield zolang ALLE tegels tegen, ook de gestroomde tegel in de rijrichting. Bij snelle
// wissels begon die herbouw steeds opnieuw en kwam de tegel voor de neus nooit aan de beurt: een gebouw buiten de detailring zonder
// verre kopie (de LOD-gaten van popin.mjs route a7). Deze test:
//  - een gestroomde tegel voor de speler wordt gebouwd terwijl de basis (een dichte stad) steeds opnieuw moet;
//  - de basistegels houden tijdens die herbouw hun oude mesh (geen gat achter de speler);
//  - alleen een wegvallende tegel van de eerste opbouw doorloopt de basis opnieuw (een tegel die erbij komt of een gestroomde tegel die weggaat niet);
//  - zonder log (geen tegelwereld) blijft het zoals voorheen: altijd opnieuw.
//   node scripts/farlod_vooruit_test.mjs
import './node3d.mjs';
globalThis.window.__perfOffDyn = new Set(['pool']);
const THREE = await import('three');
const { createFarLOD, baseNeedsRebuild } = await import('../game/js/farlod.js');
const { SpatialGrid } = await import('../game/js/spatialgrid.js');

let n = 0, bad = 0;
const ok = (c, m, info = '') => { n++; if (!c) { bad++; console.log('FAIL ' + m + (info ? ' (' + info + ')' : '')); } };
const rect = (cx, cy, w, d) => [[cx - w / 2, cy - d / 2], [cx + w / 2, cy - d / 2], [cx + w / 2, cy + d / 2], [cx - w / 2, cy + d / 2]];
const building = (cx, cy, w = 6, d = 6, h = 2) => ({ pts: rect(cx, cy, w, d), bounds: [cx - w / 2, cy - d / 2, cx + w / 2, cy + d / 2], h, hm: h * 3.1, type: 'house' });
const opts = { flatGeometry: (g) => g, colors: { roads: {}, sidewalk: '#8a8a8a', green: '#4a6b3a' }, sidewalkExtra: 1.2, roadColorOf: null };

// de pure regel
{
  const res = new Set(['a', 'b', 'n']);
  const isRes = (k) => res.has(k);
  ok(baseNeedsRebuild(null, 1, 2, isRes, new Set(['a'])) && baseNeedsRebuild([2, 'n'], 1, 2, isRes, null), 'zonder log of zonder bronnen altijd opnieuw');
  ok(!baseNeedsRebuild([2, 'n'], 1, 2, isRes, new Set(['a', 'b'])), 'een tegel die erbij komt raakt de basis niet');
  ok(!baseNeedsRebuild([2, 'x'], 1, 2, isRes, new Set(['a', 'b'])), 'een gestroomde tegel die weggaat raakt de basis niet');
  const src = new Set(['a', 'q']);
  ok(baseNeedsRebuild([2, 'n', 3, 'q'], 1, 3, isRes, src) && !src.has('q'), 'een tegel van de eerste opbouw die weggaat: opnieuw, en hij is geen bron meer');
  ok(!baseNeedsRebuild([3, 'q'], 2, 3, isRes, src), 'komt hij terug en gaat hij weer, dan niet meer');
  ok(baseNeedsRebuild([5, 'n'], 2, 5, isRes, new Set()), 'een afgekapt log: opnieuw');
}

// 1. een dichte basis (de stad van de eerste opbouw) en een tegelwereld die steeds wisselt
{
  const buildingGrid = new SpatialGrid(40);
  for (let i = 0; i < 60; i++) for (let j = 0; j < 60; j++) { const b = building(8 + i * 10, 8 + j * 10); buildingGrid.insert(b, b.bounds); }
  const map = { buildingGrid, roadGrid: new SpatialGrid(40), greenGrid: new SpatialGrid(80), terrainOn: false, geoVer: 1, geoLog: [], resident: new Set(['stad']) };
  const lod = createFarLOD(new THREE.Scene(), map, opts);
  const meshes = () => lod.root.children.filter((m) => m.isMesh);
  for (let i = 0; i < 3000; i++) { lod.update(300, 300, 1500, 1500, 120, { budgetMs: 0.4 }); if (i > 5 && !lod.stats.queued) break; }
  const baseMeshes = new Set(meshes());
  ok(baseMeshes.size > 0, 'de basis is gebouwd');
  // de gestroomde tegel voor de neus
  const ahead = [];
  for (let i = 0; i < 6; i++) { const b = building(900 + i * 12, 300); buildingGrid.insert(b, b.bounds); ahead.push(b); }
  lod.addStreamTile('3,1', 860, 0, 320, { buildings: ahead, roads: [], green: [], water: [] });
  let builtAt = -1, holes = 0;
  for (let f = 0; f < 600; f++) {
    // elke vier frames een tegelwissel (een rit op snelheid): tegels komen erbij en gaan weg; op frame 200 gaat de stadstegel van de eerste opbouw
    if (f % 4 === 0) { map.geoVer++; const k = f === 200 ? 'stad' : 'x' + f; if (k === 'stad') map.resident.delete(k); else if (f % 8 === 0) map.resident.add(k); map.geoLog.push(map.geoVer, k); }
    lod.update(300, 300, 1500, 1500, 120, { budgetMs: 0.4 });
    if (builtAt < 0 && lod.covers(ahead[0])) builtAt = f;
    const now = new Set(meshes());
    let kept = 0; for (const m of baseMeshes) if (now.has(m)) kept++;
    if (kept === 0 && ![...now].length) holes++;
  }
  ok(builtAt >= 0 && builtAt < 60, 'de tegel in de rijrichting staat er ondanks de herbouw van de basis', 'frame ' + builtAt);
  ok(holes === 0, 'de basis valt tijdens de herbouw geen frame weg', holes + ' lege frames');
  ok(lod.stats.baseBuilds === 1, 'alleen de stadstegel van de eerste opbouw die weggaat doorloopt de basis opnieuw', String(lod.stats.baseBuilds));
}

// 2. alles gestroomd: de basis is leeg en een tegelwissel doorloopt de rasters niet opnieuw
{
  const buildingGrid = new SpatialGrid(40);
  const map = { buildingGrid, roadGrid: new SpatialGrid(40), greenGrid: new SpatialGrid(80), terrainOn: false, geoVer: 1, geoLog: [], resident: new Set() };
  const lod = createFarLOD(new THREE.Scene(), map, opts);
  const rows = [];
  for (let i = 0; i < 20; i++) { const b = building(40 + i * 12, 60); buildingGrid.insert(b, b.bounds); rows.push(b); }
  lod.addStreamTile('0,0', 0, 0, 320, { buildings: rows, roads: [], green: [], water: [] });
  map.resident.add('0,0'); map.geoVer++; map.geoLog.push(map.geoVer, '0,0');
  for (let i = 0; i < 40; i++) lod.update(60, 60, 1500, 1500, 60);
  const first = lod.stats.baseBuilds;
  ok(first === 0, 'een tegel die erbij komt doorloopt de basis niet', String(first));
  for (let k = 0; k < 10; k++) { map.geoVer++; map.geoLog.push(map.geoVer, 'k' + k); for (let i = 0; i < 3; i++) lod.update(60, 60, 1500, 1500, 60); }
  ok(lod.stats.baseBuilds === first, 'gestroomde tegels die weggaan doorlopen de basis niet', first + ' -> ' + lod.stats.baseBuilds);
  ok(lod.covers(rows[0]), 'de gestroomde tegel staat er');
}

// 3. zonder log (de oude stad, de tests): altijd opnieuw
{
  const buildingGrid = new SpatialGrid(40);
  const map = { buildingGrid, roadGrid: new SpatialGrid(40), greenGrid: new SpatialGrid(80), terrainOn: false, geoVer: 1 };
  const lod = createFarLOD(new THREE.Scene(), map, opts);
  for (let i = 0; i < 5; i++) lod.update(60, 60, 1500, 1500, 60);
  const b0 = lod.stats.baseBuilds;
  map.geoVer++;
  for (let i = 0; i < 5; i++) lod.update(60, 60, 1500, 1500, 60);
  ok(lod.stats.baseBuilds === b0 + 1, 'zonder log wordt de basis opnieuw opgebouwd');
}

console.log('farlod_vooruit_test: ' + (n - bad) + '/' + n + ' ok');
process.exit(bad ? 1 : 0);
