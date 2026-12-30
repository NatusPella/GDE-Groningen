// Ingangsaudit van de interieurs (epic Gebouwen en interieurs, #1554): per pand met een interieur de plaats van de deur (en dus van het
// binnengaan-bordje en de deur-cue), de afstand tot de plek van de zaak, de voorkant van de deur, de kant van de straat, overlap met
// andere deuren en props in de deurzone. De regels staan in game/js/entrancecheck.js (zelfde getallen als de test).
//   node scripts/interior_entrance_audit.mjs [--world=<map met index-provincie.json>] [--sample=15] [--tiles=<max>] [--json] [--strict]
//                                            [--max-marker=8] [--rapport=<bestand.md>] [--all]
// Alle panden met een winkel of voorziening erin worden volledig gemeten; de rest steekproefsgewijs (elk N-de pand). --strict: afsluitcode 1
// als er een bevinding van de harde soorten is (marker-ver, voorkant-geblokkeerd, deur-binnenwaarts, overlap). Zonder game/world: SKIP.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { worldDir } from './lib/worldlocator.mjs';
import { gameFile } from './lib/gamedata.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d = null) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const WORLD = path.resolve(arg('world', worldDir()));
if (!fs.existsSync(path.join(WORLD, 'index-provincie.json'))) { console.log('SKIP geen game/world met de provinciegegevens (--world=<map>)'); process.exit(0); }
const SAMPLE = Math.max(1, Number(arg('sample', 15)));
const MAX_TILES = Number(arg('tiles', 1e9));

await import('./node3d.mjs');
const { loadTiles, mapOf, judge } = await import('./world/prop_conflict_audit.mjs');
const { buildBuildingMesh, setBuildingMap } = await import('../game/js/models3d_buildings.js');
const { planInterior } = await import('../game/js/interiorrules.js');
const { makeSpotIndex, spotFor } = await import('../game/js/interiorspots.js');
const { pointInPolygon, distToRing } = await import('../game/js/shopbind.js');
const { openRing } = await import('../game/js/interiorframe.js');
const SF = await import('../game/js/streetfurniture.js');
const Fac = await import('../game/js/facilities.js');
const { setShopSpots, spotsFrom } = await import('../game/js/shopspots.js');
const G = await import('../game/js/gdt.js');
const EC = await import('../game/js/entrancecheck.js');
const { isStreet } = await import('../game/js/facadefront.js');
const MAXM = Number(arg('max-marker', EC.MARKER_DOOR_MAX));

const index = JSON.parse(fs.readFileSync(path.join(WORLD, 'index-provincie.json'), 'utf8'));
const readJson = (f) => JSON.parse(fs.readFileSync(gameFile(f), 'utf8'));
const meta = readJson('stad.json').meta;
Fac.setExtraBuiltWorld((x, y) => { const [i, j] = G.tileIndexOf(x, y); const t = index.tiles[G.tileKey(i, j)]; return !!t && !!(t.flags & 4); });
const map0 = { meta };
Fac.initFacilities(map0, readJson('facilities.json'));
Fac.initShopPlaces(map0, readJson('shopplaces.json'));
setShopSpots(spotsFrom(Fac.FAC.all));
const spotIdx = makeSpotIndex(Fac.FAC.all);

const keys = Object.keys(index.tiles).slice(0, MAX_TILES);
const entrances = [], seen = new Set(), t0 = Date.now();
let cnt = 0, pand = 0;
for (let i = 0; i < keys.length; i += 8) {
  const tiles = loadTiles(WORLD, index, keys.slice(i, i + 8));
  const map = mapOf(tiles), J = judge(map);
  setBuildingMap(map); // as in the game (scene3d.js): the door goes on the street side, not on the longest wall
  const roadDist = (x, y) => {
    let best = Infinity;
    for (const r of map.roadsNear(x, y, 60)) {
      if (r.bridge || !isStreet(r)) continue; // the same streets a door may face as in the game (facadefront.js), not a lane, track or path
      for (let k = 0; k < r.pts.length - 1; k++) {
        const [ax, ay] = r.pts[k], [bx, by] = r.pts[k + 1];
        const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
        const d = Math.hypot(ax + dx * t - x, ay + dy * t - y) - (r.width || 4) / 2;
        if (d < best) best = d;
      }
    }
    return best;
  };
  for (const [key, t] of tiles) {
    const [ox, oy] = G.tileOrigin(index.tiles[key].i, index.tiles[key].j);
    let items = null; // de props van deze tegel, pas gemaakt bij het eerste pand met een interieur
    for (const b of t.buildings) {
      if (seen.has(b.gid)) continue;
      seen.add(b.gid);
      if (!b.pts || b.pts.length < 4) continue;
      pand++;
      const poi = !!spotFor(spotIdx, b.pts, null, 6);
      if (!(poi || (cnt++ % SAMPLE === 0))) continue;
      try { buildBuildingMesh(b); } catch (e) { if (!globalThis.__e) { globalThis.__e = 1; console.error("mesh", e.message); } continue; }
      const en = b.entrance;
      if (!en) continue;
      const spot = spotFor(spotIdx, b.pts, en, 4);
      const p = planInterior(b, { spot });
      if (!p.ok) continue;
      const fr = p.frame;
      const ring = openRing(b.pts);
      if (!items) {
        const wx = ox + 500, wy = oy + 500, wr = 1000 * 0.71 + 60;
        try { items = SF.furnitureForTile({ x0: ox, y0: oy, size: 1000, roads: map.roadsNear(wx, wy, 1000 * 0.71 + 220), mapped: [], water: map.waterNear(wx, wy, wr).concat(map.flatWaterNear(wx, wy, wr)), rails: map.railNear(wx, wy, wr), buildings: map.buildingsNear(wx, wy, wr), opts: { towns: [] } }).items; } catch (e) { items = []; }
      }
      let deep = 0;
      for (const [x, y] of ring) deep = Math.max(deep, -((x - fr.ox) * fr.nx + (y - fr.oy) * fr.ny));
      const e = {
        id: `${b.gid}${spot && spot.name ? ' (' + spot.name + ')' : ''}`, kind: p.kind, gid: b.gid,
        door: { x: fr.ox, y: fr.oy }, n: { x: fr.nx, y: fr.ny }, t: { x: fr.tx, y: fr.ty },
        marker: spot ? { x: spot.x, y: spot.y } : null,
        own: (x, y) => pointInPolygon(x, y, ring),
        back: { x: fr.ox - fr.nx * (deep + 6), y: fr.oy - fr.ny * (deep + 6) },
        props: (items || []).filter((it) => Math.abs(it.x - fr.ox) < 4 && Math.abs(it.y - fr.oy) < 4).map((it) => ({ x: it.x, y: it.y, r: it.k === 'tree' ? 0.4 : 0.25, kind: it.k })),
        blockedAt: (x, y) => {
          if (J.nearRail(x, y, 1)) return 'spoor';
          if (J.inWater(x, y)) return 'water';
          for (const o of map.buildingsNear(x, y, 0.5)) if (o !== b && o.gid !== b.gid && pointInPolygon(x, y, openRing(o.pts)) && !pointInPolygon(fr.ox, fr.oy, openRing(o.pts))) return 'een ander pand (' + o.gid + ', ' + (o.type || '?') + ')';
          return null;
        },
        roadDist,
      };
      entrances.push(e);
    }
  }
  if ((i / 8) % 40 === 0) process.stderr.write(`  tegel ${i}/${keys.length}, ${pand} panden, ${entrances.length} ingangen, ${((Date.now() - t0) / 1000).toFixed(0)} s\n`);
}

// overlap tussen ingangen (ook over tegelgrenzen): een raster van 4 m
const cell = new Map();
const ck = (x, y) => Math.floor(x / 4) * 100003 + Math.floor(y / 4);
for (const e of entrances) { const k = ck(e.door.x, e.door.y); (cell.get(k) || cell.set(k, []).get(k)).push(e); }
const findings = [];
for (const e of entrances) {
  const others = [];
  for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) for (const o of cell.get(ck(e.door.x + a * 4, e.door.y + c * 4)) || []) if (o !== e && o.gid !== e.gid) others.push({ id: o.id, x: o.door.x, y: o.door.y, what: 'de deur' });
  const f = EC.checkEntrance(e, { blocked: e.blockedAt, roadDist: e.roadDist, back: e.back, props: e.props, others });
  for (const x of f) if (x.code !== 'marker-ver' || x.d > MAXM) findings.push({ ...x, kind: e.kind, at: [Math.round(e.door.x), Math.round(e.door.y)] });
}
const byCode = {};
for (const f of findings) (byCode[f.code] ||= []).push(f);
const HARD = ['marker-ver', 'voorkant-geblokkeerd', 'deur-binnenwaarts', 'overlap'];
const res = { ingangen: entrances.length, panden: pand, bevindingen: findings.length, perCode: Object.fromEntries(Object.entries(byCode).map(([k, v]) => [k, v.length])), voorbeelden: Object.fromEntries(Object.entries(byCode).map(([k, v]) => [k, v.slice(0, 12)])), seconden: Math.round((Date.now() - t0) / 1000) };
if (process.argv.includes('--json')) console.log(JSON.stringify(res, null, 1));
else {
  const L = [];
  L.push(`${res.ingangen} ingangen gemeten (${res.panden} panden gezien; alle panden met een zaak erin, de rest 1 op ${SAMPLE}); ${res.seconden} s`);
  L.push(`bevindingen: ${res.bevindingen} ` + Object.entries(res.perCode).map(([k, v]) => `${k} ${v}`).join(', '));
  for (const [code, list] of Object.entries(byCode)) { L.push(`\n## ${code} (${list.length})`); for (const f of list.slice(0, process.argv.includes('--all') ? 1e9 : 15)) L.push(`- ${f.id} [${f.kind}] op ${f.at.join(',')}: ${f.text}`); }
  console.log(L.join('\n'));
  if (arg('rapport')) fs.writeFileSync(arg('rapport'), L.join('\n') + '\n');
}
if (process.argv.includes('--strict') && HARD.some((c) => byCode[c])) process.exit(1);
