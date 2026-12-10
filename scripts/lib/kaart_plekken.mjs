// Kaartgegevens voor plekkentests: laadt de tegels rond een lijst punten (zonder spel, zonder Electron) en geeft de vragen terug die een
// scèneplek nodig heeft: staat het punt in een gebouw of in water, hoe ver is de dichtstbijzijnde weg en het dichtstbijzijnde gebouw,
// en waar ligt de dichtstbijzijnde vrije plek. Alleen lezen; zonder game/world met de provincie geeft hij null (de test slaat zich over).
//   const kaart = await laadKaart([[53.39, 6.57], ...]); kaart.vraag(lat, lon)
// De wereldmap is GDE_WORLD, of game/world in deze werkboom, of de hoofdmap van de repo (de worktrees delen hem niet).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import '../node3d.mjs';
import { worldDir } from './worldlocator.mjs';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HIER, '..', '..');

export function wereldMap() {
  const kandidaten = [process.env.GDE_WORLD, worldDir(), path.resolve(ROOT, '..', '..', '..', 'game', 'world')].filter(Boolean);
  return kandidaten.find((p) => fs.existsSync(path.join(p, 'index-provincie.json'))) || null;
}

export async function laadKaart(punten, { marge = 300 } = {}) {
  const dir = wereldMap();
  if (!dir) return null;
  const root = pathToFileURL(dir + path.sep);
  const S = await import('../../game/js/tilestore.js');
  const TW = await import('../../game/js/tileworld.js');
  const PW = await import('../../game/js/provinceworld.js');
  const G = await import('../../game/js/gdt.js');
  const { isInWater, pointInPolygon } = await import('../../game/js/util.js');
  const { wgsToWorld } = await import('../../game/js/rdnew.js');
  const files = new Proxy({}, { get: (o, f) => (typeof f === 'string' ? (o[f] || (o[f] = new Uint8Array(fs.readFileSync(new URL(f, root))))) : undefined) });
  const T = await TW.loadTileWorld('world/', { source: new S.MemorySource(files), pool: false, extra: ['index-provincie.json'] });
  const map = T.world;
  PW.initProvince({ index: T.index, world: map });
  const keys = new Set();
  for (const [la, lo] of punten) {
    const [x, y] = wgsToWorld(la, lo);
    for (let dx = -marge; dx <= marge; dx += 100) for (let dy = -marge; dy <= marge; dy += 100) {
      const [i, j] = G.tileIndexOf(x + dx, y + dy);
      const k = G.tileKey(i, j);
      if (T.index.tiles[k]) keys.add(k);
    }
  }
  await Promise.all([...keys].map((k) => T.store.request(k, { priority: -1 })));
  map.tileQueue.run(1e9);
  const inGebouw = (x, y) => map.buildingsNear(x, y, 0.4).some((b) => {
    const [minx, miny, maxx, maxy] = b.bounds;
    return x >= minx && x <= maxx && y >= miny && y <= maxy && pointInPolygon(x, y, b.pts);
  });
  const afstandGebouw = (x, y, straal = 80) => {
    let best = Infinity;
    for (const b of map.buildingsNear(x, y, straal)) {
      const pts = b.pts;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], c = pts[(i + 1) % pts.length];
        const dx = c[0] - a[0], dy = c[1] - a[1], l2 = dx * dx + dy * dy || 1e-9;
        const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2));
        best = Math.min(best, Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y));
      }
    }
    return best;
  };
  const vraagXY = (x, y) => {
    const rp = map.nearestRoadPoint ? map.nearestRoadPoint(x, y, 200, true) : null;
    return {
      x, y,
      gebouw: inGebouw(x, y),
      water: !!isInWater(map, x, y),
      wegAfstand: rp ? Math.hypot(rp.x - x, rp.y - y) : Infinity,
      weg: rp && rp.road ? { naam: rp.road.name || '', soort: rp.road.kind || rp.road.type || '', x: rp.x, y: rp.y } : null,
      gebouwAfstand: afstandGebouw(x, y),
      open: map.canWalkOut ? !!map.canWalkOut(x, y, 3) : true,
    };
  };
  return { map, wgsToWorld, vraagXY, vraag: (la, lo) => { const [x, y] = wgsToWorld(la, lo); return vraagXY(x, y); }, inGebouw, afstandGebouw };
}
