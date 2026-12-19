// De grondkleur uit de luchtfoto in de tegels (#1168): per tegel van 1 km een raster van 125 x 125 cellen van 8 m met de gemiddelde
// kleur van de grond en een landbedekkingsklasse, als BLOB 'gk1' (game/js/groundcolor.js) achter de andere secties. Een stap NA de
// tegelbouw: hij leest de gebouwde wereld (index.json, index-provincie.json en de pakketten), de luchtfotocache
// (scripts/world/aerialphoto.mjs) en schrijft de geraakte pakketten opnieuw (merge_overlays.mjs repack). Nogmaals draaien is veilig:
// een bestaande 'gk1' wordt vervangen. Een tegel zonder foto blijft zoals hij was (het spel tekent daar zijn eigen grond).
//   node scripts/world/groundcolor_bake.mjs --world=<map>            de wereld bijwerken (desktop/build.mjs doet dit na de bouw)
//   node scripts/world/groundcolor_bake.mjs --world=<map> --plan     alleen tellen: tegels met foto, verwachte duur
//   opties: --tiles=a_b,c_d (alleen deze), --city (ook de gepinde stadstegels; standaard niet: de eerste start groeit dan), --quiet
// In dezelfde stap krijgt elke weg (behalve hoofdwegen, bruggen en tunnels) de verharding uit de BGT, als `srf` in zijn rij
// (scripts/world/roadsurface_bgt.mjs, cache van scripts/world/bgt_fetch.mjs; game/js/roadsurface.js leest het, zonder blijft de
// oude keuze). Een tegel met BGT maar zonder foto krijgt alleen het wegdek.
// Afgeleid per tegel en bewaard in data/cache/groundcolor (sleutel: tegelinhoud + foto + versie), zodat een volgende stage alleen
// de veranderde tegels opnieuw rekent.
//
// Wat telt voor de kleur van een cel (constitutie 4: geen foto in de tegel, alleen gemiddelden; personen en kentekens zijn op 1 m
// per pixel niet te zien en verdwijnen in het gemiddelde van 64 pixels):
//   - pixels onder gebouwen, wegen, water en losse boomkruinen tellen niet (die tekent het spel zelf);
//   - schaduw (donker) en wolk of schittering (bijna wit) tellen niet; van de rest het gemiddelde tussen het 20e en 85e percentiel;
//   - de klasse komt uit de landbedekking van de tegel (OSM: GREEN, PARCELS, WATER) en anders uit de kleur;
//   - zomer (constitutie 3): grasland en bos die grauw ogen, schuiven naar zomers groen; bijna wit buiten verharding geldt als wolk.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as G from '../../game/js/gdt.js';
import { AO_N, AO_CELL } from '../../game/js/bakedao.js';
import { GC_NAME, GC_NONE, GC_CLASS, GC_MAX_PALETTE, encodeGroundColor } from '../../game/js/groundcolor.js';
import { aerialTile, aerialPath, AERIAL_LAYER } from './aerialphoto.mjs';
import { bgtLookup, roadSurfaceFromBgt } from './roadsurface_bgt.mjs';
import { bgtPath } from './bgt_fetch.mjs';
import { pointInPolygon } from '../../game/js/polygon.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const BAKE_VERSION = 2; // omhoog bij een wijziging in de afleiding: de cache rekent dan alles opnieuw
const MIN_PIXELS = 8;          // minder geldige pixels in een cel: geen eigen kleur

// OSM-landbedekking (GREEN kind, PARCELS use) -> klasse
const KIND_CLASS = new Map([
  ['forest', GC_CLASS.forest], ['wood', GC_CLASS.forest], ['scrub', GC_CLASS.forest],
  ['grass', GC_CLASS.grassland], ['meadow', GC_CLASS.grassland], ['park', GC_CLASS.grassland], ['pitch', GC_CLASS.grassland],
  ['garden', GC_CLASS.grassland], ['playground', GC_CLASS.grassland], ['village_green', GC_CLASS.grassland],
  ['recreation_ground', GC_CLASS.grassland], ['cemetery', GC_CLASS.grassland], ['orchard', GC_CLASS.grassland],
  ['allotments', GC_CLASS.grassland], ['golf_course', GC_CLASS.grassland], ['grassland', GC_CLASS.grassland],
  ['farmland', GC_CLASS.arable], ['akker', GC_CLASS.arable], ['weide', GC_CLASS.grassland], ['boomgaard', GC_CLASS.grassland],
  ['sand', GC_CLASS.sand], ['beach', GC_CLASS.sand], ['dune', GC_CLASS.sand], ['heath', GC_CLASS.sand],
  ['wetland', GC_CLASS.saltmarsh], ['salt_marsh', GC_CLASS.saltmarsh], ['saltmarsh', GC_CLASS.saltmarsh], ['marsh', GC_CLASS.saltmarsh],
  ['mud', GC_CLASS.mudflat], ['tidalflat', GC_CLASS.mudflat],
]);

// BGT-vlakken (bgt_bulk.mjs) -> klasse; de BGT wint van OSM, want hij is op de meter ingemeten (#1168). Water blijft uit OSM:
// een sloot van 2 m in de BGT zou een cel van 8 m water maken, en het water tekent het spel zelf.
export function bgtClass(collection, f) {
  const v = f.v || '';
  if (collection === 'begroeidterreindeel') {
    if (v.startsWith('grasland') || v === 'groenvoorziening' || v === 'fruitteelt' || v === 'boomteelt' || v === 'bloembollenteelt') return GC_CLASS.grassland;
    if (v === 'bouwland') return GC_CLASS.arable;
    if (v.includes('bos') || v === 'houtwal' || v === 'struiken') return GC_CLASS.forest;
    if (v === 'heide' || v === 'zand' || v === 'duin') return GC_CLASS.sand;
    if (v === 'kwelder' || v === 'rietland' || v === 'moeras') return GC_CLASS.saltmarsh;
    return 0;
  }
  if (collection === 'onbegroeidterreindeel') {
    if (v === 'zand') return GC_CLASS.sand;
    if (v.includes('verhard')) return GC_CLASS.paved;
    return 0;
  }
  if (collection === 'wegdeel' || collection === 'ondersteunendwegdeel') {
    if (v === 'groenvoorziening') return GC_CLASS.grassland;
    if (v.includes('verhard')) return GC_CLASS.paved;
    return 0;
  }
  if (collection === 'ondersteunendwaterdeel') return v === 'slik' ? GC_CLASS.mudflat : GC_CLASS.grassland; // oever, slootkant
  return 0;
}
export const BGT_LAND = ['begroeidterreindeel', 'onbegroeidterreindeel', 'ondersteunendwaterdeel', 'ondersteunendwegdeel', 'wegdeel'];

// Hekken uit de BGT (laag scheiding, type 'hek') als FURNITURE-rijen { k: 'fence', pts, bgt: 1 }; streetfurniture.js zet ze neer
// zoals een gemapt OSM-hek (niet over een rijbaan of in het water). Een hek staat in de tegel van zijn middelste punt (een vlak over
// de rand zit in beide uittreksels), korter dan MIN_FENCE telt niet, en een hek binnen 2 m van een OSM-hek is hetzelfde hek.
const MIN_FENCE = 4;
export function fenceRows(features, tileKeyOf, key, osmFences = [], blocked = () => false) {
  const out = [];
  const near = (x, y) => osmFences.some((pts) => { for (let k = 0; k + 1 < pts.length; k++) if (segDist(x, y, pts[k], pts[k + 1]) < 2) return true; return false; });
  for (const f of features || []) {
    if (f.f !== 'hek' || f.g !== 'l') continue;
    const pts = f.p[0];
    let L = 0; for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
    if (L < MIN_FENCE) continue;
    const m = pts[pts.length >> 1];
    if (tileKeyOf(m[0], m[1]) !== key || near(m[0], m[1])) continue;
    // een hek dat door een huis of over het spoor loopt (de BGT tekent het tot de gevel, de tegel heeft een eigen footprint): niet
    let bad = false;
    for (let k = 0; k + 1 < pts.length && !bad; k++) {
      const [ax, ay] = pts[k], [bx, by] = pts[k + 1], l = Math.hypot(bx - ax, by - ay);
      for (let s = 0; s <= l && !bad; s += 1.5) bad = blocked(ax + ((bx - ax) * s) / (l || 1), ay + ((by - ay) * s) / (l || 1));
    }
    if (bad) continue;
    out.push({ k: 'fence', pts, bgt: 1 });
  }
  return out;
}
// gebouwen (met 0,5 m marge via de omhullende eerst) en spoor (3 m) van een tegel als test op een punt
function blockedBy(tile) {
  const rows = (type) => { const q = tile.sections.find((z) => z.type === type); return (q && q.rows) || []; };
  const boxes = rows(G.SECTION.BUILDINGS).filter((b) => b.pts && b.pts.length > 2).map((b) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of b.pts) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    return { pts: b.pts, b: [x0 - 0.5, y0 - 0.5, x1 + 0.5, y1 + 0.5] };
  });
  const rails = rows(G.SECTION.RAILS).filter((r) => r.pts && r.pts.length > 1).map((r) => r.pts);
  return (x, y) => boxes.some((q) => x >= q.b[0] && x <= q.b[2] && y >= q.b[1] && y <= q.b[3] && pointInPolygon(x, y, q.pts))
    || rails.some((pts) => { for (let k = 0; k + 1 < pts.length; k++) if (segDist(x, y, pts[k], pts[k + 1]) < 3) return true; return false; });
}
function segDist(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2)) : 0;
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
}

// ------------------------------------------------------------------ rasteren (puur)

// Vul een polygoon (wereldmeters) in een raster van w x h cellen van `cell` m vanaf (x0, y0): elke cel waarvan het middelpunt erin ligt.
export function fillPolygon(grid, w, h, cell, x0, y0, pts, value) {
  if (!pts || pts.length < 3) return;
  let ya = Infinity, yb = -Infinity;
  for (const p of pts) { if (p[1] < ya) ya = p[1]; if (p[1] > yb) yb = p[1]; }
  const r0 = Math.max(0, Math.ceil((ya - y0) / cell - 0.5)), r1 = Math.min(h - 1, Math.floor((yb - y0) / cell - 0.5));
  const xs = [];
  for (let r = r0; r <= r1; r++) {
    const y = y0 + (r + 0.5) * cell;
    xs.length = 0;
    for (let k = 0, n = pts.length; k < n; k++) {
      const p = pts[k], q = pts[(k + 1) % n];
      if ((p[1] <= y) !== (q[1] <= y)) xs.push(p[0] + ((y - p[1]) / (q[1] - p[1])) * (q[0] - p[0]));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil((xs[k] - x0) / cell - 0.5)), c1 = Math.min(w - 1, Math.floor((xs[k + 1] - x0) / cell - 0.5));
      for (let c = c0; c <= c1; c++) grid[r * w + c] = value;
    }
  }
}

// Een lint (polylijn met breedte, wereldmeters) in hetzelfde raster: elke cel binnen width / 2 van de as.
export function fillRibbon(grid, w, h, cell, x0, y0, pts, width, value) {
  const half = Math.max(cell * 0.5, width / 2);
  for (let k = 0; k + 1 < (pts || []).length; k++) {
    const [ax, ay] = pts[k], [bx, by] = pts[k + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
    const c0 = Math.max(0, Math.floor((Math.min(ax, bx) - half - x0) / cell)), c1 = Math.min(w - 1, Math.ceil((Math.max(ax, bx) + half - x0) / cell));
    const r0 = Math.max(0, Math.floor((Math.min(ay, by) - half - y0) / cell)), r1 = Math.min(h - 1, Math.ceil((Math.max(ay, by) + half - y0) / cell));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const x = x0 + (c + 0.5) * cell, y = y0 + (r + 0.5) * cell;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
      const ex = ax + t * dx - x, ey = ay + t * dy - y;
      if (ex * ex + ey * ey <= half * half) grid[r * w + c] = value;
    }
  }
}

// ------------------------------------------------------------------ kleur en klasse (puur)

export function hsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d > 0) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: mx ? d / mx : 0, v: mx / 255 };
}

// De klasse uit de kleur alleen (geen landbedekking bekend): groen, grijs (verharding of klei), bruin (akker, zand of veen).
export function classFromColor(r, g, b) {
  const { h, s, v } = hsv(r, g, b);
  if (h >= 65 && h <= 170 && s > 0.1) return v < 0.3 ? GC_CLASS.forest : GC_CLASS.grassland;
  if (s < 0.12) return v > 0.42 ? GC_CLASS.paved : GC_CLASS.clay;
  if (h < 65 || h > 330) {
    if (v > 0.62 && s < 0.45) return GC_CLASS.sand;
    if (v < 0.3) return GC_CLASS.peat;
    return GC_CLASS.arable;
  }
  return GC_CLASS.clay;
}

const mixRgb = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const SUMMER_GRASS = [92, 124, 62], SUMMER_FOREST = [56, 80, 46];

// Zomercorrectie (constitutie 3: altijd zomer): grasland en bos die grauw of bruin ogen (een vroege vlucht, droogte in de foto)
// schuiven naar zomers groen, met behoud van hun helderheid; een akker blijft zoals hij is (kale grond is ook zomer). Bijna wit
// buiten verharding en zand is een wolk of schittering: null (geen kleur).
export function summerColor(rgb, cls) {
  const [r, g, b] = rgb, { h, s, v } = hsv(r, g, b);
  if (v > 0.9 && s < 0.1 && cls !== GC_CLASS.paved && cls !== GC_CLASS.sand) return null;
  const greenish = h >= 65 && h <= 170 && s >= 0.18;
  if ((cls === GC_CLASS.grassland || cls === GC_CLASS.forest) && !greenish) {
    const target = cls === GC_CLASS.forest ? SUMMER_FOREST : SUMMER_GRASS;
    const tl = 0.299 * target[0] + 0.587 * target[1] + 0.114 * target[2], l = 0.299 * r + 0.587 * g + 0.114 * b;
    const k = Math.max(0.7, Math.min(1.35, l / tl));
    return mixRgb(rgb, target.map((c) => c * k), 0.45);
  }
  return rgb;
}

// ------------------------------------------------------------------ afleiding per tegel

// tile: { i, j, sections } (gdt.decodeBlob); photo: { n, rgb, res } (aerialTile). -> { palette, cells, stats } of null zonder foto.
export function deriveGroundColor(tile, photo, opts = {}) {
  if (!photo) return null;
  const [ox, oy] = G.tileOrigin(tile.i, tile.j);
  const n = photo.n, res = photo.res;
  const rows = (type) => { const s = tile.sections.find((q) => q.type === type); return (s && s.rows) || []; };
  // 1) masker op de fotoresolutie: 1 gebouw, 2 water, 3 weg of spoor, 4 boomkruin
  const mask = new Uint8Array(n * n);
  for (const t of rows(G.SECTION.TREES)) {
    const p = t.p && t.p[0];
    if (!p || (t.f & 1)) continue; // (vlag 1: een vulboom in een bos; die is de klasse zelf)
    fillRibbon(mask, n, n, res, ox, oy, [p, p], Math.max(3, Math.min(10, ((t.h || 80) / 10) * 0.5)), 4);
  }
  for (const r of rows(G.SECTION.ROADS)) if (r.pts) fillRibbon(mask, n, n, res, ox, oy, r.pts, (r.width || 4) + 1, 3);
  for (const r of rows(G.SECTION.RAILS)) if (r.pts) fillRibbon(mask, n, n, res, ox, oy, r.pts, 3, 3);
  for (const wtr of rows(G.SECTION.WATER)) fillPolygon(mask, n, n, res, ox, oy, wtr.pts, 2);
  for (const b of rows(G.SECTION.BUILDINGS)) fillPolygon(mask, n, n, res, ox, oy, b.pts, 1);
  // 2) landbedekking op de celresolutie (8 m); later geschreven wint (perceel boven groen, water boven alles)
  const land = new Uint8Array(AO_N * AO_N);
  for (const g of rows(G.SECTION.GREEN)) { const c = KIND_CLASS.get(g.kind); if (c) fillPolygon(land, AO_N, AO_N, AO_CELL, ox, oy, g.pts, c); }
  for (const p of rows(G.SECTION.PARCELS)) { const c = KIND_CLASS.get(p.use); if (c) fillPolygon(land, AO_N, AO_N, AO_CELL, ox, oy, p.pts, c); }
  // opts.bgt: { laag: [vlakken] } uit de bulkdownload; in de volgorde van BGT_LAND (wegen als laatste: een trottoir over een berm)
  for (const coll of BGT_LAND) for (const f of (opts.bgt && opts.bgt[coll]) || []) {
    const c = f.g ? 0 : bgtClass(coll, f);
    if (c) for (const ring of f.p) fillPolygon(land, AO_N, AO_N, AO_CELL, ox, oy, ring, c);
  }
  for (const wtr of rows(G.SECTION.WATER)) fillPolygon(land, AO_N, AO_N, AO_CELL, ox, oy, wtr.pts, GC_CLASS.water);
  // 3) per cel het gefilterde gemiddelde
  const k = Math.round(AO_CELL / res); // pixels per celzijde
  const colors = new Array(AO_N * AO_N).fill(null), classes = new Uint8Array(AO_N * AO_N);
  const ys = [], idx = [];
  const stats = { cells: AO_N * AO_N, colored: 0, noPhoto: 0, covered: 0, cloud: 0, byClass: {} };
  for (let b = 0; b < AO_N; b++) for (let a = 0; a < AO_N; a++) {
    const cellI = b * AO_N + a;
    if (land[cellI] === GC_CLASS.water) { classes[cellI] = GC_CLASS.water; continue; }
    let built = 0, photoPx = 0;
    ys.length = 0; idx.length = 0;
    for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) {
      const px = (b * k + y) * n + a * k + x, o = px * 3;
      const R = photo.rgb[o], Gc = photo.rgb[o + 1], B = photo.rgb[o + 2];
      if ((R > 250 && Gc > 250 && B > 250) || (R < 3 && Gc < 3 && B < 3)) continue; // geen foto (buiten Nederland)
      photoPx++;
      const m = mask[px];
      if (m === 1) { built++; continue; }
      if (m === 2 || m === 3 || m === 4) continue;
      const L = 0.299 * R + 0.587 * Gc + 0.114 * B;
      if (L < 30 || (R > 235 && Gc > 235 && B > 235)) continue; // schaduw, wolk of schittering
      ys.push(L); idx.push(o);
    }
    if (!photoPx) { stats.noPhoto++; continue; }
    if (built * 2 > k * k) { classes[cellI] = GC_CLASS.built; stats.covered++; continue; }
    if (ys.length < MIN_PIXELS) { stats.covered++; continue; }
    const order = ys.map((_, q) => q).sort((p, q) => ys[p] - ys[q] || idx[p] - idx[q]);
    const lo = Math.floor(order.length * 0.2), hi = Math.max(lo + 1, Math.ceil(order.length * 0.85));
    let sr = 0, sg = 0, sb = 0;
    for (let q = lo; q < hi; q++) { const o = idx[order[q]]; sr += photo.rgb[o]; sg += photo.rgb[o + 1]; sb += photo.rgb[o + 2]; }
    const cnt = hi - lo, mean = [sr / cnt, sg / cnt, sb / cnt];
    const cls = land[cellI] || classFromColor(mean[0], mean[1], mean[2]);
    const summer = summerColor(mean, cls);
    if (!summer) { stats.cloud++; continue; }
    colors[cellI] = summer; classes[cellI] = cls;
    stats.colored++;
    const s = stats.byClass[cls] || (stats.byClass[cls] = { n: 0, r: 0, g: 0, b: 0 });
    s.n++; s.r += summer[0]; s.g += summer[1]; s.b += summer[2];
  }
  // 4) ruis eruit: elke cel het gemiddelde van zichzelf en zijn buren van dezelfde klasse (3 x 3); een grens tussen klassen
  //    (akker en sloot, gras en pad) blijft scherp, een veld wordt egaler en het palet past beter (kleinere tegel)
  if (opts.smooth !== false) smoothWithinClass(colors, classes);
  // 5) palet: median cut per klasse, plekken naar rato van de wortel van het aantal cellen
  const { palette, cells } = quantize(colors, classes, opts.maxPalette || GC_MAX_PALETTE);
  return { palette, cells, stats };
}

export function smoothWithinClass(colors, classes, n = AO_N) {
  const src = colors.slice();
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
    const k = b * n + a;
    if (!src[k]) continue;
    const m = [0, 0, 0];
    let c = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = a + dx, y = b + dy;
      if (x < 0 || y < 0 || x >= n || y >= n) continue;
      const q = y * n + x;
      if (!src[q] || classes[q] !== classes[k]) continue;
      m[0] += src[q][0]; m[1] += src[q][1]; m[2] += src[q][2]; c++;
    }
    colors[k] = [m[0] / c, m[1] / c, m[2] / c];
  }
}

// colors: per cel [r, g, b] of null; classes: Uint8Array. -> { palette: [[r, g, b, klasse]], cells: Uint8Array }
export function quantize(colors, classes, max = GC_MAX_PALETTE) {
  const groups = new Map();
  colors.forEach((c, q) => { if (c) { const k = classes[q]; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(q); } });
  const keys = [...groups.keys()].sort((a, b) => a - b);
  const weight = keys.map((k) => Math.sqrt(groups.get(k).length)), wsum = weight.reduce((a, b) => a + b, 0) || 1;
  const budget = keys.map((k, q) => Math.max(1, Math.floor((max * weight[q]) / wsum)));
  while (budget.reduce((a, b) => a + b, 0) > max) budget[budget.indexOf(Math.max(...budget))]--;
  const cells = new Uint8Array(colors.length).fill(GC_NONE), palette = [];
  keys.forEach((k, q) => {
    const boxes = [groups.get(k)];
    while (boxes.length < budget[q]) {
      // de doos met de grootste spreiding in één kanaal, gesplitst op de mediaan
      let best = -1, bestRange = 0, bestCh = 0;
      boxes.forEach((bx, bi) => {
        if (bx.length < 2) return;
        for (let ch = 0; ch < 3; ch++) {
          let lo = 255, hi = 0;
          for (const c of bx) { const v = colors[c][ch]; if (v < lo) lo = v; if (v > hi) hi = v; }
          if (hi - lo > bestRange) { bestRange = hi - lo; best = bi; bestCh = ch; }
        }
      });
      if (best < 0 || bestRange < 2) break;
      const bx = boxes[best].slice().sort((p, r) => colors[p][bestCh] - colors[r][bestCh] || p - r);
      const half = bx.length >> 1;
      boxes.splice(best, 1, bx.slice(0, half), bx.slice(half));
    }
    for (const bx of boxes) {
      const m = [0, 0, 0];
      for (const c of bx) for (let ch = 0; ch < 3; ch++) m[ch] += colors[c][ch];
      const id = palette.length;
      palette.push([Math.round(m[0] / bx.length), Math.round(m[1] / bx.length), Math.round(m[2] / bx.length), k]);
      for (const c of bx) cells[c] = id;
    }
  });
  return { palette, cells };
}

// ------------------------------------------------------------------ de BLOB in een tegel zetten (bytes, zonder herencoderen)

// De tegelbytes met een BLOB-sectie `name` (een bestaande met die naam wordt vervangen; bytes null: alleen weghalen). De andere
// secties blijven byte voor byte gelijk; de naam komt achteraan in de STRINGS, zodat geen bestaande string-id verschuift.
export function withBlobSection(bytes, name, body) {
  return rebuildBlob(bytes, { blob: [name, body] });
}

// De tegelbytes opnieuw: `tables` (sectietype -> rijen) vervangt die tabelsecties (opnieuw gecodeerd met gdt.writeTable),
// `blob` [naam, bytes | null] zet of haalt een BLOB. Wat niet genoemd is, blijft byte voor byte gelijk; nieuwe strings komen
// achteraan in de STRINGS, zodat geen bestaande string-id verschuift.
export function rebuildBlob(bytes, { blob = null, tables = null } = {}) {
  const head = G.blobHeader(bytes), strings = G.blobStrings(bytes, head);
  const ids = new Map(strings.map((s, k) => [s, k]));
  const table = { id(s) { let k = ids.get(s); if (k === undefined) { k = strings.length; strings.push(s); ids.set(s, k); } return k; } };
  const name = blob ? blob[0] : null, nameId = name !== null && ids.has(name) ? ids.get(name) : -1;
  const [ox, oy] = G.tileOrigin(head.i, head.j);
  const all = [];
  for (const s of head.sections) {
    if (s.type === G.SECTION.STRINGS) { all.push(null); continue; } // komt hieronder, als laatste gevuld
    if (s.type === G.SECTION.BLOB && nameId >= 0 && new G.Reader(bytes, s.offset, s.offset + s.length).uv() === nameId) continue;
    if (tables && tables.has(s.type)) {
      const rows = tables.get(s.type), w = new G.Writer();
      G.writeTable(w, rows, table, ox, oy);
      all.push({ type: s.type, version: s.version, rows: rows.length, body: w.out() });
      continue;
    }
    all.push({ type: s.type, version: s.version, rows: s.rows, body: bytes.subarray(s.offset, s.offset + s.length) });
  }
  // een tabel die de tegel nog niet had (bv. FURNITURE voor de hekken uit de BGT): achteraan erbij
  if (tables) for (const [type, rows] of tables) {
    if (head.sections.some((s) => s.type === type) || !rows.length) continue;
    const w = new G.Writer();
    G.writeTable(w, rows, table, ox, oy);
    all.push({ type, version: 1, rows: rows.length, body: w.out() });
  }
  if (blob && blob[1]) {
    const w = new G.Writer(blob[1].length + 16);
    w.uv(table.id(name)); w.uv(blob[1].length); w.bytes(blob[1]);
    all.push({ type: G.SECTION.BLOB, version: 1, rows: 0, body: w.out() });
  }
  const sw = new G.Writer();
  sw.uv(strings.length);
  for (const s of strings) sw.str(s);
  const si = all.indexOf(null);
  all[si] = { type: G.SECTION.STRINGS, version: head.sections.find((s) => s.type === G.SECTION.STRINGS).version, rows: strings.length, body: sw.out() };
  const headLen = 24 + all.length * 16;
  const w = new G.Writer(headLen + all.reduce((a, s) => a + s.body.length, 0));
  w.bytes(bytes.subarray(0, 4));
  w.u16(head.format); w.u16(head.builder); w.i32(head.i); w.i32(head.j); w.u32(head.flags); w.u16(all.length); w.u16(0);
  let off = headLen;
  for (const s of all) { w.u16(s.type); w.u16(s.version); w.u32(off); w.u32(s.body.length); w.u32(s.rows); off += s.body.length; }
  for (const s of all) w.bytes(s.body);
  return w.out();
}

// De sleutel van de afleiding: wat de kleur bepaalt (de vormen in de tegel, de foto, de versie), niet de BLOB zelf.
export function deriveKey(tile, photoBytes, bgtBytes = null) {
  const pick = new Set([G.SECTION.BUILDINGS, G.SECTION.ROADS, G.SECTION.WATER, G.SECTION.GREEN, G.SECTION.TREES, G.SECTION.RAILS, G.SECTION.PARCELS]);
  const shape = tile.sections.filter((s) => pick.has(s.type)).map((s) => [s.type, (s.rows || []).map((r) => [r.pts || r.p, r.kind, r.use, r.width, r.h, r.f])]);
  const enc = new TextEncoder();
  return `v${BAKE_VERSION}-${G.hash64(enc.encode(JSON.stringify(shape)))}-${G.hash64(photoBytes || new Uint8Array(0))}` + (bgtBytes ? `-${G.hash64(bgtBytes)}` : '');
}

// ------------------------------------------------------------------ de wereld bijwerken

const inflate = (b) => new Uint8Array(zlib.inflateRawSync(b));

// de BGT-vlakken van een tegel voor deriveGroundColor (ook voor de audit, die dezelfde afleiding herhaalt)
export function bgtLandFiles(key) {
  const files = BGT_LAND.map((c) => [c, bgtPath(c, key)]).filter(([, q]) => fs.existsSync(q));
  const raws = files.map(([, q]) => fs.readFileSync(q));
  return { files, raws, bgtBytes: raws.length ? new Uint8Array(Buffer.concat(raws)) : null };
}
export const bgtLandOf = (files, raws) => Object.fromEntries(files.map(([c], i) => [c, JSON.parse(zlib.gunzipSync(raws[i])).features]));

// city: ook de grondkleur in de gepinde stadstegels (index.json); hun wegdek en hekken uit de BGT krijgen ze altijd. Standaard niet: die laadt het spel bij de start (ook de webversie), en de
// eerste start mag niet groeien; de provincie streamt (de eis van de eigenaar bij 'de game mag groter worden').
export async function bakeWorld(dir, { tiles = null, plan = false, city = false, cityBgt = true, log = () => {}, cacheDir = process.env.GDE_GROUNDCOLOR_CACHE || path.join(ROOT, 'data', 'cache', 'groundcolor') } = {}) {
  const { repack } = await import('./merge_overlays.mjs');
  const out = { tiles: 0, withPhoto: 0, withBgt: 0, baked: 0, cached: 0, bytes: 0, maxBytes: 0, roads: 0, fences: 0, ms: 0 };
  const roadMemo = new Map(), lookup = bgtLookup('wegdeel');
  const t0 = Date.now();
  for (const file of ['index.json', 'index-provincie.json']) {
    const pinned = file === 'index.json'; // de stadstegels: wegdek en hekken standaard wel (~0,9 kB per tegel), de grondkleur (~6 kB) alleen met city
    if (pinned && !city && !cityBgt) continue;
    const f = path.join(dir, file);
    if (!fs.existsSync(f)) continue;
    const index = JSON.parse(fs.readFileSync(f, 'utf8'));
    const replace = new Map();
    const fds = new Map();
    const slice = (t) => {
      const pf = path.join(dir, index.packs[t.pack].file);
      if (!fds.has(pf)) fds.set(pf, fs.openSync(pf, 'r'));
      const b = new Uint8Array(t.len); fs.readSync(fds.get(pf), b, 0, t.len, t.off); return inflate(b);
    };
    try {
      for (const [key, t] of Object.entries(index.tiles).sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
        if (t.ov || t.in || key.startsWith('o') || (tiles && !tiles.has(key))) continue;
        out.tiles++;
        // een tegel zonder LAND (vlag 1) is zee: daar is geen grond om te kleuren (build_province.mjs)
        const pf = aerialPath(key), hasPhoto = (!pinned || city) && (t.flags & 1) !== 0 && fs.existsSync(pf), hasBgt = fs.existsSync(bgtPath('wegdeel', key));
        const hasFences = fs.existsSync(bgtPath('scheiding', key));
        if (hasPhoto) out.withPhoto++;
        if (hasBgt) out.withBgt++;
        if (plan || (!hasPhoto && !hasBgt && !hasFences)) continue;
        const raw = slice(t);
        const tile = G.decodeBlob(raw);
        let body = null;
        if (hasPhoto) {
          // de BGT-vlakken van deze tegel (alleen uit de bulkdownload: bgt_fetch.mjs haalt alleen wegen en water)
          const { files, raws, bgtBytes } = bgtLandFiles(key);
          const ck = path.join(cacheDir, AERIAL_LAYER, `${key}-${deriveKey(tile, fs.readFileSync(pf), bgtBytes)}.gk`);
          if (fs.existsSync(ck)) { body = new Uint8Array(fs.readFileSync(ck)); out.cached++; } else {
            const bgt = bgtLandOf(files, raws);
            const d = deriveGroundColor(tile, aerialTile(key), { bgt });
            if (d) {
              body = encodeGroundColor(d.palette, d.cells);
              fs.mkdirSync(path.dirname(ck), { recursive: true });
              fs.writeFileSync(ck, body);
              out.baked++;
            }
          }
          if (body) { out.bytes += body.length; out.maxBytes = Math.max(out.maxBytes, body.length); }
        }
        // de verharding per weg (roadsurface_bgt.mjs): per gid één keer in deze bouw, dezelfde in elke tegel die de weg raakt
        const roads = tile.sections.find((q) => q.type === G.SECTION.ROADS);
        let tables = null;
        if (hasBgt && roads && roads.rows) {
          let changed = false;
          for (const r of roads.rows) {
            if (!roadMemo.has(r.gid)) roadMemo.set(r.gid, roadSurfaceFromBgt(r, lookup));
            const v = roadMemo.get(r.gid) || undefined;
            if (v !== r.srf) { changed = true; if (v) r.srf = v; else delete r.srf; }
            if (v) out.roads++;
          }
          if (changed) tables = new Map([[G.SECTION.ROADS, roads.rows]]);
        }
        // hekken uit de BGT (alleen in de bulkdownload); eerdere BGT-rijen eruit, zodat de stap herhaalbaar is
        if (hasFences) {
          const furn = tile.sections.find((q) => q.type === G.SECTION.FURNITURE);
          const own = ((furn && furn.rows) || []).filter((r) => !r.bgt);
          const fences = fenceRows(JSON.parse(zlib.gunzipSync(fs.readFileSync(bgtPath('scheiding', key)))).features,
            (x, y) => G.tileKey(G.tileIndexX(x), G.tileIndexY(y)), key, own.filter((r) => r.k === 'fence' && r.pts).map((r) => r.pts),
            blockedBy(tile));
          const before = ((furn && furn.rows) || []).filter((r) => r.bgt).length;
          if (fences.length || before) {
            tables = tables || new Map();
            tables.set(G.SECTION.FURNITURE, [...own, ...fences]);
            out.fences += fences.length;
          }
        }
        if (!body && !tables) continue;
        replace.set(key, rebuildBlob(raw, { blob: body ? [GC_NAME, body] : null, tables }));
        log(`  ${key}: ${body ? body.length : 0} B grondkleur${tables ? ', wegdek' : ''}`);
      }
    } finally { for (const fd of fds.values()) fs.closeSync(fd); }
    if (!plan && replace.size) {
      repack(dir, index, replace);
      index.global = { ...(index.global || {}), groundColor: { version: BAKE_VERSION, layer: AERIAL_LAYER, tiles: replace.size } };
      fs.writeFileSync(f, JSON.stringify(index));
    }
  }
  out.ms = Date.now() - t0;
  return out;
}

async function main(argv) {
  const arg = (k) => { const a = argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : null; };
  const dir = arg('world');
  if (!dir) { console.log('gebruik: node scripts/world/groundcolor_bake.mjs --world=<map> [--plan] [--tiles=a_b,c_d] [--quiet]'); process.exit(2); }
  const r = await bakeWorld(path.resolve(dir), {
    tiles: arg('tiles') ? new Set(arg('tiles').split(',')) : null, plan: argv.includes('--plan'), city: argv.includes('--city'), cityBgt: !argv.includes('--no-city-bgt'),
    log: argv.includes('--verbose') ? console.log : () => {},
  });
  if (argv.includes('--plan')) {
    console.log(`grondkleur: ${r.withPhoto} van ${r.tiles} tegels hebben een luchtfoto; ~${Math.round((r.withPhoto * 0.7) / 60)} min zonder cache (~0,7 s per tegel)`);
    return;
  }
  if (!argv.includes('--quiet') || r.withPhoto || r.withBgt) console.log(`grondkleur: ${r.baked} berekend, ${r.cached} uit de cache, ${r.withPhoto} van ${r.tiles} tegels met foto; gemiddeld ${r.withPhoto ? Math.round(r.bytes / r.withPhoto) : 0} B, max ${r.maxBytes} B per tegel (ruw); ${r.withBgt} tegels met BGT, ${r.roads} wegrijen met een verharding uit de BGT, ${r.fences} hekken; ${(r.ms / 1000).toFixed(0)} s`);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main(process.argv.slice(2));
