// BGT in bulk voor de hele provincie (#1168): de downloaddienst van PDOK (BGT Extract, 'custom download' met een polygoon) per
// blok van BLOCK_KM x BLOCK_KM km, daarna per speltegel hetzelfde compacte uittreksel als bgt_fetch.mjs (<dir>/<laag>/<tegel>.json.gz).
// Gemeten (19-12): een blok van 10 x 10 km met twaalf lagen is in ~10 s klaar bij PDOK en ~130 MB zip (~70 s downloaden); de
// OGC-API (bgt_fetch.mjs) deed ~24 s per 1000 wegdelen. Ontwikkelingsdata buiten git; CC0; geen persoonsgegevens (geen pand).
//   node scripts/world/bgt_bulk.mjs [--world=<map met index*.json>] [--dir=<cache>] [--jobs=3] [--blocks=b240_570,...] [--plan]
// Volgorde: de dichtste blokken eerst (de som van de tegelgroottes, de stadstegels zwaar), zodat bebouwde kommen er het eerst zijn.
// Hervatbaar: een blok met <dir>/_bulk/<blok>.done wordt overgeslagen; een half gedownloade zip begint opnieuw. Draait met lage
// prioriteit (BelowNormal). Alleen geldige objecten (zonder eindRegistratie) gaan in het uittreksel.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { StringDecoder } from 'node:string_decoder';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rdToWorld } from '../../game/js/rdnew.js';
import { tileIndexX, tileIndexY, tileKey } from '../../game/js/gdt.js';
import { bgtDir, bgtPath } from './bgt_fetch.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const BGT_DOWNLOAD = 'https://api.pdok.nl/lv/bgt/download/v1_0';
// wat de wereldbouw gebruikt of gaat gebruiken; geen pand (dat komt uit de BAG en 3D BAG)
export const BULK_COLLECTIONS = ['wegdeel', 'ondersteunendwegdeel', 'waterdeel', 'ondersteunendwaterdeel', 'onbegroeidterreindeel',
  'begroeidterreindeel', 'scheiding', 'overigescheiding', 'overbruggingsdeel', 'kunstwerkdeel', 'tunneldeel', 'vegetatieobject', 'paal',
  'straatmeubilair'];
export const BLOCK_KM = 5;
const UA = 'gde-wereldbouw/1 (open data, BGT via PDOK, bouwtijd)';

export const blockOf = (key) => { const [x, y] = key.split('_').map(Number); return `b${Math.floor(x / BLOCK_KM) * BLOCK_KM}_${Math.floor(y / BLOCK_KM) * BLOCK_KM}`; };
export function blockPolygon(block) {
  const [x, y] = block.slice(1).split('_').map((v) => Number(v) * 1000), s = BLOCK_KM * 1000;
  return `POLYGON((${x} ${y},${x + s} ${y},${x + s} ${y + s},${x} ${y + s},${x} ${y}))`;
}

// De blokken van een wereld, de dichtste eerst. Een tegelsleutel is de RD-km van de zuidwesthoek (234_581).
export function planBlocks(world) {
  const score = new Map(), tiles = new Map();
  for (const [file, w] of [['index.json', 20], ['index-provincie.json', 1]]) {
    const f = path.join(world, file);
    if (!fs.existsSync(f)) continue;
    for (const [key, t] of Object.entries(JSON.parse(fs.readFileSync(f, 'utf8')).tiles)) {
      if (!/^\d+_\d+$/.test(key)) continue;
      const b = blockOf(key);
      score.set(b, (score.get(b) || 0) + w * (t.len || 1));
      if (!tiles.has(b)) tiles.set(b, new Set());
      tiles.get(b).add(key);
    }
  }
  return [...score].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([block]) => ({ block, tiles: [...tiles.get(block)].sort() }));
}

// ---------------------------------------------------------------- GML light lezen
const tag = (s, name) => { const m = s.match(new RegExp(`<imgeo-s:${name}>([^<]*)</imgeo-s:${name}>`)); return m ? m[1] : null; };
const nums = (s) => s.trim().split(/\s+/).map(Number);
function ringOf(s, dim) {
  const out = [];
  const r1 = (v) => Math.round(v * 10) / 10;
  for (const m of s.matchAll(/<gml:(?:posList|pos)(?:\s+srsDimension="(\d)")?[^>]*>([^<]*)</g)) {
    const d = Number(m[1]) || dim, v = nums(m[2]);
    for (let i = 0; i + 1 < v.length; i += d) {
      const [wx, wy] = rdToWorld(v[i], v[i + 1]), p = [r1(wx), r1(wy)];
      const q = out[out.length - 1];
      if (!q || q[0] !== p[0] || q[1] !== p[1]) out.push(p);
    }
  }
  return out;
}
// Eén featureMember naar { f, v, pv?, t?, h?, g?, p } (dezelfde velden als bgt_fetch.compactFeature, plus de verfijnde verharding
// pv (asfalt, gebakken klinkers, betonstraatstenen, ...), talud t, hoogteligging h en de soort vorm g: 'l' lijn, 'p' punt).
export function parseMember(s) {
  if (s.includes('<imgeo-s:eindRegistratie>')) return null; // historie
  const st = tag(s, 'bgt-status');
  if (st && st !== 'bestaand') return null;
  const gm = s.match(/<imgeo-s:(geometrie\w*)>([\s\S]*?)<\/imgeo-s:\1>/);
  if (!gm) return null;
  const geo = gm[2];
  const dim = /srsDimension="3"/.test(geo) ? 3 : 2;
  let p, g = null;
  if (geo.includes('<gml:Point')) { p = [ringOf(geo, dim)]; g = 'p'; }
  else if (geo.includes('<gml:exterior>')) p = [...geo.matchAll(/<gml:exterior>([\s\S]*?)<\/gml:exterior>/g)].map((m) => ringOf(m[1], dim)).filter((r) => r.length >= 3);
  else { p = [ringOf(geo, dim)]; g = 'l'; }
  if (!p.length || !p[0].length) return null;
  const o = { f: tag(s, 'bgt-functie') || tag(s, 'bgt-type') || null, v: tag(s, 'bgt-fysiekVoorkomen') || null, p };
  const pv = tag(s, 'plus-fysiekVoorkomen') || tag(s, 'plus-type');
  if (pv && pv !== 'waardeOnbekend') o.pv = pv;
  if (tag(s, 'opTalud') === 'true') o.t = 1;
  const h = Number(tag(s, 'relatieveHoogteligging') || 0);
  if (h) o.h = h;
  if (g) o.g = g;
  return o;
}

// ---------------------------------------------------------------- zip lezen (centrale map, ook ZIP64), een item streamend
function zipEntries(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const size = fs.fstatSync(fd).size, tail = Buffer.alloc(Math.min(size, 70000));
    fs.readSync(fd, tail, 0, tail.length, size - tail.length);
    const e = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    if (e < 0) throw new Error('geen zip');
    let count = tail.readUInt16LE(e + 10), cdSize = tail.readUInt32LE(e + 12), cdOff = tail.readUInt32LE(e + 16);
    const z = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x06, 0x06]));
    if (z >= 0) { count = Number(tail.readBigUInt64LE(z + 32)); cdSize = Number(tail.readBigUInt64LE(z + 40)); cdOff = Number(tail.readBigUInt64LE(z + 48)); }
    const cd = Buffer.alloc(cdSize);
    fs.readSync(fd, cd, 0, cdSize, cdOff);
    const out = [];
    for (let o = 0, i = 0; i < count; i++) {
      const method = cd.readUInt16LE(o + 10), nl = cd.readUInt16LE(o + 28), xl = cd.readUInt16LE(o + 30), cl = cd.readUInt16LE(o + 32);
      let csize = cd.readUInt32LE(o + 20), usize = cd.readUInt32LE(o + 24), loff = cd.readUInt32LE(o + 42);
      const name = cd.toString('utf8', o + 46, o + 46 + nl);
      for (let x = o + 46 + nl; x < o + 46 + nl + xl;) {
        const id = cd.readUInt16LE(x), len = cd.readUInt16LE(x + 2);
        if (id === 1) {
          let q = x + 4;
          if (usize === 0xffffffff) { usize = Number(cd.readBigUInt64LE(q)); q += 8; }
          if (csize === 0xffffffff) { csize = Number(cd.readBigUInt64LE(q)); q += 8; }
          if (loff === 0xffffffff) { loff = Number(cd.readBigUInt64LE(q)); }
        }
        x += 4 + len;
      }
      const lh = Buffer.alloc(30);
      fs.readSync(fd, lh, 0, 30, loff);
      out.push({ name, method, csize, usize, start: loff + 30 + lh.readUInt16LE(26) + lh.readUInt16LE(28) });
      o += 46 + nl + xl + cl;
    }
    return out;
  } finally { fs.closeSync(fd); }
}
async function eachMember(file, entry, cb) {
  const src = fs.createReadStream(file, { start: entry.start, end: entry.start + entry.csize - 1, highWaterMark: 1 << 20 });
  const stream = entry.method === 8 ? src.pipe(zlib.createInflateRaw()) : src;
  const dec = new StringDecoder('utf8');
  let buf = '';
  const END = '</gml:featureMember>';
  for await (const chunk of stream) {
    buf += dec.write(chunk);
    let i, from = 0;
    while ((i = buf.indexOf(END, from)) >= 0) { cb(buf.slice(from, i)); from = i + END.length; }
    buf = buf.slice(from);
  }
}

// Een blokzip naar uittreksels per tegel (alleen de tegels van het blok; een vlak over de rand gaat naar elke tegel die zijn
// omhullende raakt; het blok bevat alles wat zijn tegels raakt, want de dienst levert alles wat de polygoon snijdt).
export async function splitBlock(zipFile, tiles, dir = bgtDir()) {
  const want = new Set(tiles);
  const counts = {};
  for (const entry of zipEntries(zipFile)) {
    const m = entry.name.match(/bgt_(\w+)\.gml$/);
    if (!m) continue;
    const coll = m[1], per = new Map(tiles.map((k) => [k, []]));
    let n = 0;
    await eachMember(zipFile, entry, (s) => {
      const f = parseMember(s);
      if (!f) return;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const r of f.p) for (const [x, y] of r) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
      for (let i = tileIndexX(x0); i <= tileIndexX(x1); i++) for (let j = tileIndexY(y0); j <= tileIndexY(y1); j++) {
        const k = tileKey(i, j);
        if (want.has(k)) { per.get(k).push(f); n++; }
      }
    });
    for (const [k, list] of per) {
      const out = bgtPath(coll, k, dir);
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out + '.tmp', zlib.gzipSync(JSON.stringify({ key: k, collection: coll, source: 'bulk', features: list }), { level: 6 }));
      fs.renameSync(out + '.tmp', out);
    }
    counts[coll] = n;
  }
  return counts;
}

// ---------------------------------------------------------------- downloaden
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function http(url, init = {}, tries = 4) {
  for (let a = 1; ; a++) {
    try {
      const r = await fetch(url, { ...init, headers: { 'User-Agent': UA, ...(init.headers || {}) } });
      if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
      return r;
    } catch (e) { if (a >= tries) throw e; await sleep(5000 * a); }
  }
}
async function downloadBlock(block, file) {
  const r = await http(`${BGT_DOWNLOAD}/full/custom`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ featuretypes: BULK_COLLECTIONS, format: 'gmllight', geofilter: blockPolygon(block) }) });
  const id = (await r.json()).downloadRequestId;
  let link = null;
  for (let i = 0; i < 360 && !link; i++) {
    await sleep(i ? 5000 : 3000);
    const s = await (await http(`${BGT_DOWNLOAD}/full/custom/${id}/status`)).json();
    if (s.status === 'COMPLETED') link = s._links.download.href;
    else if (!['PENDING', 'RUNNING'].includes(s.status)) throw new Error('status ' + s.status);
  }
  if (!link) throw new Error('geen download na 30 min');
  const url = link.startsWith('http') ? link : 'https://api.pdok.nl' + link.replace(/^\/kadaster\//, '/lv/');
  const res = await http(url);
  const out = fs.createWriteStream(file + '.part');
  for await (const c of res.body) if (!out.write(c)) await new Promise((r) => out.once('drain', r));
  await new Promise((r, j) => out.end((e) => (e ? j(e) : r())));
  fs.renameSync(file + '.part', file);
}

async function main(argv) {
  const arg = (n, d) => { const a = argv.find((q) => q.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
  try { os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* geen rechten: gewone prioriteit */ }
  const { worldDir } = await import('../lib/worldlocator.mjs');
  const world = path.resolve(arg('world', worldDir()));
  const dir = path.resolve(arg('dir', bgtDir()));
  const jobs = Math.max(1, Math.min(3, Number(arg('jobs', 3))));
  let plan = planBlocks(world);
  if (arg('blocks')) { const only = new Set(arg('blocks').split(',')); plan = plan.filter((b) => only.has(b.block)); }
  const bulk = path.join(dir, '_bulk');
  fs.mkdirSync(bulk, { recursive: true });
  const todo = plan.filter((b) => !fs.existsSync(path.join(bulk, b.block + '.done')));
  const log = (m) => console.log(`${new Date().toISOString().slice(11, 19)} ${m}`);
  log(`BGT bulk: ${plan.length} blokken van ${BLOCK_KM} km (${plan.reduce((a, b) => a + b.tiles.length, 0)} tegels), ${plan.length - todo.length} al klaar, ${todo.length} te doen -> ${dir}`);
  if (argv.includes('--plan')) { for (const b of todo.slice(0, 20)) log(`  ${b.block}: ${b.tiles.length} tegels`); return; }
  let done = plan.length - todo.length, failed = 0, bytes = 0, feats = 0;
  const t0 = Date.now();
  let next = 0;
  const worker = async () => {
    while (next < todo.length) {
      const b = todo[next++], zip = path.join(bulk, b.block + '.zip');
      try {
        if (!fs.existsSync(zip)) await downloadBlock(b.block, zip);
        bytes += fs.statSync(zip).size;
        const c = await splitBlock(zip, b.tiles, dir);
        const n = Object.values(c).reduce((a, v) => a + v, 0);
        feats += n;
        fs.writeFileSync(path.join(bulk, b.block + '.done'), JSON.stringify({ tiles: b.tiles.length, counts: c, at: new Date().toISOString() }));
        fs.rmSync(zip);
        done++;
        log(`${b.block} klaar (${b.tiles.length} tegels, ${n} objecten); ${done} van ${plan.length} blokken, ${(bytes / 1e9).toFixed(2)} GB, ${Math.round((Date.now() - t0) / 60000)} min`);
      } catch (e) { failed++; log(`${b.block} MISLUKT: ${e.message}`); }
    }
  };
  await Promise.all(Array.from({ length: jobs }, worker));
  log(`klaar: ${done} van ${plan.length} blokken, ${failed} mislukt (opnieuw starten hervat), ${feats} objecten in de uittreksels, ${(bytes / 1e9).toFixed(2)} GB gedownload, ${Math.round((Date.now() - t0) / 60000)} min`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2)).catch((e) => { console.error(e); process.exit(1); });
