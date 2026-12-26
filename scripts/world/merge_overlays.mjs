// De overlaytegels van de stad in hun stadstegel (#314, C2). build_province.mjs maakt voor elke stadstegel die de stadsdata half
// leeg laat een overlaytegel ('o' + sleutel) met de rest van de OSM-rijen; die stond als eigen tegel in de provinciepakketten en
// de loader pinde ze erbij. Hier gaan hun rijen achter de rijen van de stadstegel zelf, in dezelfde sectie (de ids van een
// overlayrij beginnen bij GID0 = 20.000.000, die van de stad liggen eronder: loadTileWorld scheidt ze daarop weer, tileworld.js
// splitOverlay). De rijen zelf veranderen niet.
// In index-provincie.json blijft de overlay als LEGE tegel staan ({ ov: 1, in: <stadstegel> }, zonder rijen): de vlaggen ervan
// (PROVINCE | BUILT | OVERLAY | OLD) lezen provinceworld.js (tileCoverOf, de blokken) en de tools nog, een vlag van de stadstegel
// zelf verandert niet (main.js leest BUILT voor de proefstrook), en een lege tegel laat elk script dat alle tegels van de index
// leest ongemoeid: de rijen staan nu in de stadstegel. De loader pint of vraagt ze niet meer.
//   node scripts/world/merge_overlays.mjs [--world game/world]
// Zonder overlays in de index doet het niets (nogmaals draaien is veilig). Wat het schrijft: de stadspakketten van de samengevoegde
// tegels en de provinciepakketten met lege overlays (nieuwe bestandsnamen met hash), en beide indexen.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import * as G from '../../game/js/gdt.js';
import { maskReliefRasters, maskSegments } from './reliefmask.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const deflate = (b) => new Uint8Array(zlib.deflateRawSync(b, { level: 9 }));
const inflate = (b) => new Uint8Array(zlib.inflateRawSync(b));
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
// de id-band van de overlayrijen (build_province.mjs telt per soort vanaf GID0, game/js/tileworld.js
// OVERLAY_GID0) en de ruimte erboven: geen soort komt in de buurt van 10 miljoen rijen, terwijl de
// vulbomen van de stad op ~32 miljard liggen (builderhooks.js FILL_GID0 + een id per tegel)
const OVERLAY_GID0 = 20_000_000;
const OVERLAY_GID_SPAN = 10_000_000;
// de tellingen per tegel (index.json) staan op sectienaam; de ids van een rij op het sectietype
const KIND_OF_SECTION = new Map([
  [G.SECTION.BUILDINGS, 'buildings'], [G.SECTION.ROADS, 'roads'], [G.SECTION.WATER, 'water'],
  [G.SECTION.GREEN, 'green'], [G.SECTION.TREES, 'trees'], [G.SECTION.RAILS, 'rails'],
  [G.SECTION.CANOPIES, 'canopies'], [G.SECTION.FURNITURE, 'furniture'], [G.SECTION.PARCELS, 'parcels'],
  [G.SECTION.HEIGHTS, 'heights'],
]);

// de tegel als secties die encodeBlob weer maakt: rijen, json, raster of bytes
const asSections = (blob) => blob.sections.map((s) => {
  const o = { type: s.type, version: s.version };
  if (s.rows) o.rows = s.rows;
  else if (s.json !== undefined) o.json = s.json;
  else if (s.raster) o.raster = s.raster;
  else if (s.bytes) { o.bytes = s.bytes; o.name = s.name; }
  return o;
});

// de stadstegel met de rijen van zijn overlay erachter (per soort sectie één sectie; een soort die alleen de overlay heeft komt erbij)
//
// De bomen van de overlay zijn nooit door de boomopruiming van de stad gegaan: die draait over de rijen van de stad,
// en deze rijen komen er pas hier achter. Een boom die daardoor op een stadse rijbaan staat, gaat er hier alsnog uit
// (#491; scripts/treeclear_test.mjs). Alleen de rijen van de overlay worden bekeken — die van de stad zijn al schoon.
const CARS = new Set(['major', 'normal', 'minor', 'service']);
const CELL = 50;

function roadSegments(rows) {
  const grid = new Map();
  const add = (x, y, seg) => {
    const k = Math.floor(x / CELL) + ',' + Math.floor(y / CELL);
    let a = grid.get(k);
    if (!a) grid.set(k, a = []);
    a.push(seg);
  };
  for (const r of rows || []) {
    if (!CARS.has(r.cat) || r.bridge || r.z || r.tunnel || !r.pts || r.pts.length < 2) continue;
    const hw = (r.width || 5) / 2;
    for (let i = 0; i < r.pts.length - 1; i++) {
      const a = r.pts[i], b = r.pts[i + 1];
      const seg = [a[0], a[1], b[0], b[1], hw];
      add(Math.min(a[0], b[0]), Math.min(a[1], b[1]), seg);
      add(Math.max(a[0], b[0]), Math.max(a[1], b[1]), seg);
    }
  }
  return grid;
}

function treeOnRoad(x, y, grid) {
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (const [ax, ay, bx, by, hw] of grid.get((cx + dx) + ',' + (cy + dy)) || []) {
        const vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy || 1e-9;
        const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / L2));
        if (Math.hypot(ax + vx * t - x, ay + vy * t - y) < hw + 0.15) return true;
      }
    }
  }
  return false;
}

export function mergeBlobs(city, overlay, stripped = null) {
  const sections = asSections(city);
  const ov = asSections(overlay);
  // Een rebuild van de provincielaag levert de overlay opnieuw aan terwijl de stadstegel de overlayrijen van
  // een of meer vorige builds nog bevat: dezelfde ids voor andere rijen. De loader houdt dan de oude en de
  // nieuwe verdwijnt uit de rasters (#512). Alle rijen uit de id-band van de overlay gaan er dus eerst uit,
  // ook die van een vorige build die deze build niet opnieuw aanlevert. Niet "alles vanaf 20.000.000": de
  // vulbomen van de stad (builderhooks.js FILL_GID0 + een id per tegel) liggen op ~32 miljard en blijven.
  // `stripped` telt ze per sectietype, zodat de tellingen van de tegel niet dubbel gaan tellen.
  const idOf = (type, r) => (type === G.SECTION.TREES ? r && r.g : r && r.gid);
  for (const s of sections) {
    if (!s.rows) continue;
    const before = s.rows.length;
    s.rows = s.rows.filter((r) => { const g = idOf(s.type, r); return !(typeof g === 'number' && g >= OVERLAY_GID0 && g < OVERLAY_GID0 + OVERLAY_GID_SPAN); });
    if (stripped && before !== s.rows.length) stripped[s.type] = (stripped[s.type] || 0) + (before - s.rows.length);
  }
  const overlayStart = new Map(); // sectietype -> index waar de overlayrijen beginnen
  for (const o of ov) {
    if (!o.rows) throw new Error(`overlaysectie ${o.type} is geen tabel`);
    const s = sections.find((q) => q.type === o.type);
    if (!s) sections.push(o);
    else if (!s.rows) throw new Error(`stadssectie ${o.type} is geen tabel`);
    else { overlayStart.set(o.type, s.rows.length); s.rows = s.rows.concat(o.rows); }
  }
  // de bomen van de overlay die op een rijbaan van deze tegel staan, gaan eruit
  const trees = sections.find((s) => s.type === G.SECTION.TREES);
  const roads = sections.find((s) => s.type === G.SECTION.ROADS);
  if (trees && roads && trees.rows.length) {
    const from = overlayStart.has(G.SECTION.TREES) ? overlayStart.get(G.SECTION.TREES) : trees.rows.length;
    const grid = roadSegments(roads.rows);
    if (grid.size) {
      const keep = trees.rows.slice(0, from);
      const kept = trees.rows.slice(from).filter((t) => !(t && t.p && t.p[0] && treeOnRoad(t.p[0][0], t.p[0][1], grid)));
      trees.rows = keep.concat(kept);
    }
  }
  return G.encodeBlob({ i: city.i, j: city.j, flags: city.flags, builder: city.builder, sections });
}

// Het reliëf van de stadstegels is gemaskeerd (reliefmask.mjs) vóórdat de overlayrijen erin zaten: zonder deze stap houdt de stadskant
// zijn hoogte onder een weg of water van de overlay, terwijl de provinciekant daar naar 0 zakt (de Europaweg had zo een klif van 6 m op
// de tegelgrens, #1846). Alleen de kunstwerken en het water van de overlay (rijen uit de id-band) verlagen nog iets; de wegen van de
// tegel zelf tellen mee als 'keep' (een dijkweg zakt niet naar het water). blobs: Map sleutel -> gedecodeerde stadstegel.
// Geeft Map sleutel -> nieuwe ruwe bytes, alleen voor tegels waarvan het raster verandert.
export function maskOverlayRelief(blobs) {
  const inBand = (r) => typeof r.gid === 'number' && r.gid >= OVERLAY_GID0 && r.gid < OVERLAY_GID0 + OVERLAY_GID_SPAN;
  const rowsOf = (blob, type) => blob.sections.find((s) => s.type === type)?.rows || [];
  const withHeights = (blob, type) => {
    const z = new Map(rowsOf(blob, G.SECTION.HEIGHTS).map((h) => [h.gid, h.z]));
    return rowsOf(blob, type).map((r) => ({ ...r, z: z.get(r.gid) || r.z }));
  };
  const over = { roads: [], rails: [], water: [] }, own = new Map();
  for (const [k, blob] of blobs) {
    const roads = withHeights(blob, G.SECTION.ROADS), rails = withHeights(blob, G.SECTION.RAILS);
    over.roads.push(...roads.filter(inBand));
    over.rails.push(...rails.filter(inBand));
    over.water.push(...rowsOf(blob, G.SECTION.WATER).filter(inBand));
    own.set(k, { roads: roads.filter((r) => !inBand(r)), rails: rails.filter((r) => !inBand(r)) });
  }
  const out = new Map();
  const overlaySegs = maskSegments(over).filter((s) => !s.keep);
  if (!overlaySegs.length) return out;
  const keep = maskSegments({ roads: [...own.values()].flatMap((o) => o.roads), rails: [...own.values()].flatMap((o) => o.rails) }).filter((s) => s.keep);
  const overlayKeep = maskSegments(over).filter((s) => s.keep);
  const segs = overlaySegs.concat(keep, overlayKeep);
  for (const [k, blob] of blobs) {
    const ras = blob.sections.find((s) => s.type === G.SECTION.RASTER);
    if (!ras) continue;
    const stats = {};
    const masked = maskReliefRasters(new Map([[k, ras.raster]]), segs, stats).get(k);
    if (!stats.lowered) continue;
    const sections = asSections(blob).map((s) => (s.type === G.SECTION.RASTER ? { ...s, raster: masked } : s));
    out.set(k, G.encodeBlob({ i: blob.i, j: blob.j, flags: blob.flags, builder: blob.builder, sections }));
  }
  return out;
}

// Een laag (index + pakketten in dir) opnieuw schrijven: `replace` (sleutel -> nieuwe ruwe bytes) wijzigt tegels, de rest wordt als
// gecomprimeerde plak overgenomen. Alleen pakketten met een wijziging worden herschreven (nieuwe bestandsnaam).
export function repack(dir, index, replace) {
  const touched = new Set([...replace.keys()].map((k) => index.tiles[k].pack));
  for (const pk of touched) {
    const old = index.packs[pk];
    const bytes = fs.readFileSync(path.join(dir, old.file));
    const entries = Object.entries(index.tiles).filter(([, t]) => t.pack === pk).sort((a, b) => a[1].off - b[1].off);
    const parts = [];
    let off = 0;
    for (const [key, t] of entries) {
      let z, raw = t.raw, hash = t.hash;
      if (replace.has(key)) { const b = replace.get(key); z = deflate(b); raw = b.length; hash = G.hash64(b); } else z = bytes.subarray(t.off, t.off + t.len);
      parts.push([key, z, raw, hash, off]);
      off += z.length;
    }
    const all = new Uint8Array(off);
    for (const [, z, , , o] of parts) all.set(z, o);
    const file = `${pk}-${G.hash64(all).slice(0, 12)}.gdp`;
    fs.writeFileSync(path.join(dir, file), all);
    if (file !== old.file) fs.rmSync(path.join(dir, old.file));
    index.packs[pk] = { file, size: all.length };
    for (const [key, z, raw, hash, o] of parts) Object.assign(index.tiles[key], { off: o, len: z.length, raw, hash });
  }
}

export function mergeOverlays(dir, { log = () => {} } = {}) {
  const cityFile = path.join(dir, 'index.json'), provFile = path.join(dir, 'index-provincie.json');
  if (!fs.existsSync(cityFile) || !fs.existsSync(provFile)) return { merged: 0 };
  const city = readJson(cityFile), prov = readJson(provFile);
  const ovKeys = Object.keys(prov.tiles).filter((k) => prov.tiles[k].ov && !prov.tiles[k].in);
  if (!ovKeys.length) return { merged: 0 };
  const slice = (idx, t) => {
    const fd = fs.openSync(path.join(dir, idx.packs[t.pack].file), 'r');
    try { const b = new Uint8Array(t.len); fs.readSync(fd, b, 0, t.len, t.off); return inflate(b); } finally { fs.closeSync(fd); }
  };
  const mergedCity = new Map(), emptied = new Map();
  for (const ok of ovKeys) {
    const k = ok.slice(1);
    const ce = city.tiles[k];
    if (!ce) throw new Error(`overlay ${ok} heeft geen stadstegel ${k}`);
    const pe = prov.tiles[ok];
    const ovBlob = G.decodeBlob(slice(prov, pe));
    const stripped = {};
    const merged = mergeBlobs(G.decodeBlob(slice(city, ce)), ovBlob, stripped);
    mergedCity.set(k, { bytes: merged, n: { ...ce.n }, maxH: Math.max(ce.maxH || 0, pe.maxH || 0), ovN: pe.n });
    // de tellingen van de stadstegel telden de overlayrijen van de vorige merge mee: die gaan eraf
    for (const [type, count] of Object.entries(stripped)) {
      const kind = KIND_OF_SECTION.get(Number(type));
      if (kind && mergedCity.get(k).n[kind]) mergedCity.get(k).n[kind] = Math.max(0, mergedCity.get(k).n[kind] - count);
    }
    for (const [kind, v] of Object.entries(pe.n || {})) mergedCity.get(k).n[kind] = (mergedCity.get(k).n[kind] || 0) + v;
    emptied.set(ok, G.encodeBlob({ i: ovBlob.i, j: ovBlob.j, flags: ovBlob.flags, builder: ovBlob.builder, sections: [] }));
    log(`  ${k}: stad ${ce.raw} + overlay ${pe.raw} -> ${merged.length} B`);
  }
  // ook de buurtegels van een samengevoegde tegel: een kunstwerk reikt tot 250 m ver
  const decoded = new Map(Object.keys(city.tiles).map((k) => [k, G.decodeBlob(mergedCity.has(k) ? mergedCity.get(k).bytes : slice(city, city.tiles[k]))]));
  const relief = maskOverlayRelief(decoded);
  for (const [k, bytes] of relief) mergedCity.set(k, { ...(mergedCity.get(k) || { n: city.tiles[k].n, maxH: city.tiles[k].maxH }), bytes });
  log(`  reliëf opnieuw gemaskeerd in ${relief.size} stadstegels`);
  const was = Object.values(prov.packs).reduce((a, p) => a + p.size, 0);
  repack(dir, city, new Map([...mergedCity].map(([k, v]) => [k, v.bytes])));
  for (const [k, v] of mergedCity) Object.assign(city.tiles[k], { n: v.n, maxH: v.maxH });
  fs.writeFileSync(cityFile, JSON.stringify(city));
  repack(dir, prov, emptied);
  for (const ok of ovKeys) Object.assign(prov.tiles[ok], { in: ok.slice(1), ov: 1 });
  fs.writeFileSync(provFile, JSON.stringify(prov));
  return { merged: ovKeys.length, provinceBytes: was - Object.values(prov.packs).reduce((a, p) => a + p.size, 0) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const dir = path.resolve(ROOT, args.includes('--world') ? args[args.indexOf('--world') + 1] : 'game/world');
  const r = mergeOverlays(dir, { log: args.includes('--verbose') ? console.log : () => {} });
  console.log(`overlays in de stadstegels: ${r.merged} samengevoegd${r.provinceBytes ? `, ${(r.provinceBytes / 1e6).toFixed(2)} MB uit de provinciepakketten` : ''}`);
}
