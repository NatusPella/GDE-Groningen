// Kleding-clipping op de modulaire mens (#1611 B10): kleding_clipping_audit.mjs meet de oude, procedurele figuren. Deze meting bouwt elk
// winkelstuk op Tammo en Tessa zoals het spel ze nu tekent (rustpose, LOD 0) en zoekt punten van de onderlaag (lijf en haar) die door de
// kleding eroverheen steken: een punt met vlak eronder (hoogstens 3 cm) stof en erboven niets. Zonder GPU en zonder Electron.
//   node scripts/kleding_clipping_modulair_audit.mjs             tabel: de stukken met de diepste doorsteek
//   node scripts/kleding_clipping_modulair_audit.mjs --top=60    meer regels
import './node3d.mjs';
import fs from 'node:fs';
const M = await import('../game/js/modularpeople.js');
const C = await import('../game/js/clothing.js');
const D = await import('../game/js/clothingdata.js');
const P = await import('../game/js/models3d_people.js');
const { rayRange } = await import('./lib/kleding_clipping.mjs');
for (const r of ['man', 'vrouw'])
  M.registerModularRig(
    r,
    JSON.parse(fs.readFileSync(new URL(`../game/models/mensen/${r}.json`, import.meta.url))),
    fs.readFileSync(new URL(`../game/models/mensen/${r}.bin`, import.meta.url)),
  );

const REACH = 0.03,
  MIN = 0.004; // zoekdiepte onder het punt; kleiner dan 4 mm is de naad van de stof zelf
const WHO = { tammo: P.TAMMO_APPEARANCE, tessa: P.ANITA_APPEARANCE };

// het dichtstbijzijnde geraakte driehoekje, met zijn normaal
function hit(tris, ox, oy, oz, dx, dy, dz) {
  let best = null;
  for (let i = 0; i < tris.length; i += 9) {
    const tri = tris.subarray(i, i + 9),
      h = rayRange(tri, ox, oy, oz, dx, dy, dz);
    if (!h || (best && h.tmin >= best.t)) continue;
    const u = [tri[3] - tri[0], tri[4] - tri[1], tri[5] - tri[2]],
      w = [tri[6] - tri[0], tri[7] - tri[1], tri[8] - tri[2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
      l = Math.hypot(...n) || 1;
    best = { t: h.tmin, nx: n[0] / l, ny: n[1] / l, nz: n[2] / l };
  }
  return best;
}

export function measure(mesh) {
  const g = mesh.userData.body.geometry,
    pos = g.attributes.position.array,
    idx = g.index.array,
    nv = g.attributes.position.count;
  const ranges = g.userData.wearRanges || [];
  let at = nv - ranges.reduce((s, r) => s + r[1], 0);
  const role = new Uint8Array(nv); // 1 = onderlaag (lijf), 2 = kleding eroverheen
  for (const [id, n] of ranges) {
    role.fill(id === 'basislaag' ? 1 : id === 'kledingvolume' ? 2 : 0, at, at + n);
    at += n;
  }
  const outer = [],
    normal = new Float64Array(nv * 3);
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]];
    if (role[a] === 2) {
      for (const v of [a, b, c]) outer.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
      continue;
    }
    if (role[a] !== 1) continue;
    const u = [0, 1, 2].map((k) => pos[b * 3 + k] - pos[a * 3 + k]),
      w = [0, 1, 2].map((k) => pos[c * 3 + k] - pos[a * 3 + k]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) normal[v * 3 + k] += n[k];
  }
  const tris = Float64Array.from(outer);
  let count = 0,
    depth = 0,
    where = null;
  if (!tris.length) return { count, depth, where };
  for (let v = 0; v < nv; v++) {
    if (role[v] !== 1) continue;
    const l = Math.hypot(normal[v * 3], normal[v * 3 + 1], normal[v * 3 + 2]);
    if (!l) continue;
    const [nx, ny, nz] = [normal[v * 3] / l, normal[v * 3 + 1] / l, normal[v * 3 + 2] / l],
      [x, y, z] = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]];
    const under = hit(tris, x, y, z, -nx, -ny, -nz);
    // de stof eronder moet dezelfde kant op kijken (anders is het het andere been of de andere kant van de mouw)
    if (
      !under ||
      under.t > REACH ||
      under.t < MIN ||
      under.nx * nx + under.ny * ny + under.nz * nz < 0.6 ||
      rayRange(tris, x, y, z, nx, ny, nz)
    )
      continue;
    count++;
    if (under.t > depth) {
      depth = under.t;
      where = [x, y, z].map((n) => +n.toFixed(2));
    }
  }
  return { count, depth, where };
}

const rows = [];
for (const item of D.ITEMS) {
  for (const [who, base] of Object.entries(WHO)) {
    const o = C.outfitToLook(
      {
        top: 'tshirt.wit',
        bottom: 'jeans.jeans',
        shoes: 'gympen.wit',
        [item.slot]: D.pieceId(item.id, item.colors[0]),
      },
      base,
    );
    const m = M.buildModularFromAppearance({ ...base, ...o, look: { ...(base.look || {}), ...o.look } });
    const r = measure(m);
    if (r.count) rows.push({ item: item.id, who, ...r });
  }
}
rows.sort((a, b) => b.count - a.count);
const top = Number((process.argv.find((a) => a.startsWith('--top=')) || '').slice(6)) || 25;
console.log(
  `${D.ITEMS.length} stukken x ${Object.keys(WHO).length} personages; ${rows.length} combinaties met doorsteek`,
);
for (const r of rows.slice(0, top))
  console.log(
    `${r.item.padEnd(22)} ${r.who.padEnd(6)} ${String(r.count).padStart(4)} punten, diepste ${(r.depth * 1000).toFixed(0)} mm bij ${r.where}`,
  );
