// Stegen vullen de ruimte tussen de gevels (#1460, scripts/world/road_streetspace.mjs): een verzonnen steeg tussen twee gevels, en
// als er een gebouwde wereld is (GAME_WORLD, alleen lezen) de echte Weeshuisgang.
//   node scripts/road_streetspace_test.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
const { fitStreetSpace, isStreetSpaceRoad } = await import('./world/road_streetspace.mjs');
const { SW } = await import('../game/js/roadrules.js');
const { narrowRoadsAtFacades } = await import('./world/road_facades.mjs');

let n = 0, fails = 0;
const ok = (c, m, info = '') => { n++; if (!c) { fails++; console.log('FAIL ' + m + (info ? ' (' + info + ')' : '')); } };
const box = (x0, y0, x1, y1) => ({ pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] });

// een steeg van 60 m langs x, gevels op y = -2 en y = +4.5 (6,5 m ruimte, de hartlijn 1,25 m uit het midden)
{
  const road = { pts: [[0, 0], [20, 0], [40, 0], [60, 0]], cat: 'minor', type: 'service', svc: 'alley', width: 4 };
  const other = { pts: [[0, 0], [0, -30]], cat: 'normal', type: 'residential', width: 6 };
  const res = fitStreetSpace([road, other], [box(-5, -12, 65, -2), box(-5, 4.5, 65, 14)]);
  ok(res.fitted === 1 && res.widened === 1, 'de steeg doet mee en wordt breder', JSON.stringify(res));
  ok(Math.abs(road.width - 6.3) < 0.01, 'breedte = ruimte tussen de gevels min de marge', road.width);
  ok(road.pts[0][1] === 0 && road.pts[3][1] === 0, 'de uiteinden blijven staan (de kruising)');
  ok(Math.abs(road.pts[1][1] - 1.25) < 0.01 && Math.abs(road.pts[2][1] - 1.25) < 0.01, 'de binnenpunten naar het midden', JSON.stringify(road.pts));
  ok(road.sw & SW.NONE, 'geen trottoir meer naast de bestrating');
  ok(other.width === 6 && other.pts[1][1] === -30, 'een gewone straat blijft zoals hij is');
}
// wat niet meedoet
{
  ok(!isStreetSpaceRoad({ pts: [[0, 0], [1, 0]], type: 'service', svc: 'parking_aisle' }), 'een parkeerstrook niet');
  ok(!isStreetSpaceRoad({ pts: [[0, 0], [1, 0]], type: 'living_street', bridge: true }), 'een brug niet');
  ok(!isStreetSpaceRoad({ pts: [[0, 0], [1, 0]], type: 'pedestrian', widthSrc: 'tag' }), 'een getagde breedte niet');
  ok(isStreetSpaceRoad({ pts: [[0, 0], [1, 0]], type: 'residential', sw: SW.NONE }), 'een woonstraat zonder trottoir wel');
  // aan één kant geen gevel: niets te vullen
  const open = { pts: [[0, 0], [30, 0]], cat: 'minor', type: 'living_street', width: 5 };
  fitStreetSpace([open], [box(-5, -12, 35, -2)]);
  ok(open.width === 5, 'met één gevel blijft de breedte');
}

// een schuurtje vlak naast de hartlijn, tussen de meetpunten door: niet zo breed vullen dat het diep in de rijbaan staat (#1846)
{
  const r = { pts: [[0, 0], [60, 0]], type: 'living_street', cat: 'minor', width: 4, widthSrc: 'class', sw: SW.NONE };
  const box2 = (x0, y0, x1, y1) => ({ pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]] });
  fitStreetSpace([r], [box2(-5, -14, 65, -4.6), box2(-5, 4.6, 65, 14), box2(8, 1.2, 11, 4)]);
  ok(r.width <= 2 * (1.2 + 2) && r.width >= 4, 'de breedte houdt rekening met het schuurtje', r.width);
}

// de echte Weeshuisgang uit een gebouwde wereld (alleen lezen)
const W = process.env.GAME_WORLD;
if (W && fs.existsSync(path.join(W, 'index.json'))) {
  const G = await import('../game/js/gdt.js');
  const index = JSON.parse(fs.readFileSync(path.join(W, 'index.json'), 'utf8'));
  const [i, j] = G.tileIndexOf(70, -30);
  const t = index.tiles[G.tileKey(i, j)];
  const fd = fs.openSync(path.join(W, index.packs[t.pack].file), 'r');
  const buf = Buffer.alloc(t.len);
  fs.readSync(fd, buf, 0, t.len, t.off);
  fs.closeSync(fd);
  const blob = G.decodeBlob(new Uint8Array(zlib.inflateRawSync(buf)));
  const sec = (ty) => (blob.sections.find((s) => s.type === ty) || { rows: [] }).rows;
  const roads = sec(G.SECTION.ROADS).map((r) => ({ ...r, pts: r.pts.map((p) => p.slice()) }));
  // Op naam en niet op gid: een nieuwe bouw geeft andere gid's en knipt de steeg bij de gevels in stukken (#1846).
  // Het langste stuk terug op de klasbreedte en de twee passes van de bouw eroverheen (vullen, dan smallen bij gevels).
  const lengte = (r) => r.pts.reduce((t, p, k) => (k ? t + Math.hypot(p[0] - r.pts[k - 1][0], p[1] - r.pts[k - 1][1]) : 0), 0);
  const gang = roads.filter((r) => r.name === 'Weeshuisgang').sort((p, q) => lengte(q) - lengte(p))[0];
  ok(!!gang && lengte(gang) > 60, 'de Weeshuisgang staat op de tegel');
  if (gang) {
    const huizen = sec(G.SECTION.BUILDINGS);
    Object.assign(gang, { svc: 'alley', width: 4, widthSrc: 'class', sw: 0 }); // (een oude wereld kent svc nog niet; OSM: service=alley)
    fitStreetSpace([gang], huizen);
    const gevuld = gang.width;
    ok(gevuld > 5, 'Weeshuisgang: breder dan de 4 m van de klasse', `4 -> ${gevuld}`);
    const stukken = [{ ...gang }];
    narrowRoadsAtFacades(stukken, huizen);
    const breed = stukken.filter((r) => r.width > 5).reduce((t, r) => t + lengte(r), 0);
    ok(breed > 20, 'Weeshuisgang: een bouwblok dat alleen de uiteinden raakt smalt niet de hele steeg in', `${breed.toFixed(0)} m breder dan 5 m`);
    console.log(`  Weeshuisgang: gevuld tot ${gevuld} m, na de gevels ${stukken.map((r) => `${r.width} m over ${lengte(r).toFixed(0)} m`).join(', ')}`);
  }
} else console.log('  (geen GAME_WORLD: de Weeshuisgang overgeslagen)');

console.log(`road_streetspace_test: ${n - fails}/${n} ok`);
if (fails) process.exit(1);
