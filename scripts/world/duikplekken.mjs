// De duikplekken van de provincie (#1578, #1637), gemeten op de waterkaart van de tegels: geen gok.
//   node scripts/world/duikplekken.mjs [--world=game/world] [--write]
// Schrijft (met --write) game/duikplekken.json, dat game/js/duikplekken.js leest. Een plek is het punt in open water met de meeste
// vrije ruimte tot de oever, in water dat diep genoeg is voor een duik (dive.js: minstens DIVE.minWater + floorGap, hier 2,0 m).
// Per waterlichaam (`body`) komt hooguit een plek per 2 km, per naam hooguit MAX_PER_NAAM, en alles ligt ver genoeg uit elkaar.
// Alleen lezen: de tegels worden niet aangepast.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
await import(pathToFileURL(path.join(ROOT, 'scripts/node3d.mjs')).href);
const G = await import(pathToFileURL(path.join(ROOT, 'game/js/gdt.js')).href);
const { KIND_DEPTH } = await import(pathToFileURL(path.join(ROOT, 'game/js/dive.js')).href);
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const WORLD = path.resolve(ROOT, arg('world', 'game/world'));
const WRITE = process.argv.includes('--write');

export const MIN_DIEPTE = 2.0;     // m: minder diep is geen duikplek
export const MIN_VRIJ = 9;         // m: zo ver van de oever in elke richting
export const MIN_AFSTAND = 700;    // m tussen twee plekken
export const MAX_PLEKKEN = 64;
const MAX_PER_NAAM = 4;
const MAX_NAAMLOOS = 10;   // water zonder naam in de tegels: hooguit zoveel plekken, de genoemde meren gaan voor
const r1 = (v) => Math.round(v * 10) / 10;

let index = null;   // pas gelezen als het script zelf draait: de test importeert alleen de functies
const fds = new Map();
function loadBlob(k) {
  const t = index.tiles[k];
  const f = index.packs[t.pack].file;
  if (!fds.has(f)) fds.set(f, fs.openSync(path.join(WORLD, f), 'r'));
  const buf = Buffer.alloc(t.len);
  fs.readSync(fds.get(f), buf, 0, t.len, t.off);
  return G.decodeBlob(new Uint8Array(zlib.inflateRawSync(buf)));
}
const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const segDist = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1e-9; const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)); return Math.hypot(ax + dx * t - px, ay + dy * t - py); };
const randPunt = (x, y, P) => { let d = Infinity; for (let i = 0, j = P.length - 1; i < P.length; j = i++) d = Math.min(d, segDist(x, y, P[i][0], P[i][1], P[j][0], P[j][1])); return d; };

// Het punt met de meeste vrije ruimte in een polygoon: een grof raster, daarna een verfijning rond het beste punt.
export function besteRuimte(P) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const span = Math.max(x1 - x0, y1 - y0);
  let stap = Math.max(4, span / 24), best = null;
  for (let ronde = 0; ronde < 3; ronde++) {
    const lo = best ? { x: best.x - stap * 2, y: best.y - stap * 2, X: best.x + stap * 2, Y: best.y + stap * 2 } : { x: x0, y: y0, X: x1, Y: y1 };
    for (let x = lo.x; x <= lo.X; x += stap) for (let y = lo.y; y <= lo.Y; y += stap) {
      if (!inPoly(x, y, P)) continue;
      const d = randPunt(x, y, P);
      if (!best || d > best.vrij) best = { x, y, vrij: d };
    }
    if (!best) return null;
    stap /= 4;
  }
  return best;
}

export function kiesPlekken(kandidaten) {
  const gesorteerd = [...kandidaten].sort((a, b) => b.score - a.score || a.x - b.x || a.y - b.y);
  const uit = [], perNaam = new Map();
  for (const k of gesorteerd) {
    if (uit.length >= MAX_PLEKKEN) break;
    if (uit.some((u) => Math.hypot(u.x - k.x, u.y - k.y) < MIN_AFSTAND)) continue;
    const sleutel = k.naam || '';
    if ((perNaam.get(sleutel) || 0) >= (k.naam ? MAX_PER_NAAM : MAX_NAAMLOOS)) continue;
    uit.push(k);
    perNaam.set(sleutel, (perNaam.get(sleutel) || 0) + 1);
  }
  return uit;
}

// Alleen uitvoeren als het script zelf draait (de test importeert de functies).
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  index = JSON.parse(fs.readFileSync(path.join(WORLD, 'index-provincie.json'), 'utf8'));
  const seen = new Set(), kandidaten = [];
  for (const k of Object.keys(index.tiles)) {
    if (!index.tiles[k].n) continue;
    const blob = loadBlob(k);
    const s = blob.sections.find((q) => q.type === G.SECTION.WATER);
    if (!s) continue;
    for (const r of s.rows) {
      if (!r.pts || r.pts.length < 4) continue;
      const id = r.gid ?? JSON.stringify(r.pts[0]);
      if (seen.has(id)) continue;
      seen.add(id);
      const diepte = Number.isFinite(r.dp) && r.dp > 0 ? r.dp : (KIND_DEPTH[r.kind] ?? 0);
      if (diepte < MIN_DIEPTE || r.kind === 'sloot') continue;
      const b = besteRuimte(r.pts);
      if (!b || b.vrij < MIN_VRIJ) continue;
      kandidaten.push({ x: r1(b.x), y: r1(b.y), vrij: r1(b.vrij), diepte: r1(diepte), soort: r.kind, naam: r.name || null, lichaam: r.body ?? null, score: Math.min(b.vrij, 120) * Math.min(diepte, 8) });
    }
  }
  const keuze = kiesPlekken(kandidaten).map((k, i) => ({ id: 'dp-' + (i + 1), naam: k.naam, soort: k.soort, x: k.x, y: k.y, diepte: k.diepte, vrij: k.vrij }));
  console.log(`${seen.size} watervlakken, ${kandidaten.length} kandidaten, ${keuze.length} duikplekken`);
  const bySoort = {};
  for (const k of keuze) bySoort[k.soort] = (bySoort[k.soort] || 0) + 1;
  console.log(JSON.stringify(bySoort));
  if (WRITE) {
    fs.writeFileSync(path.join(ROOT, 'game/duikplekken.json'), JSON.stringify({ v: 1, bron: 'waterkaart van de tegels (dp en kind per polygoon)', minDiepte: MIN_DIEPTE, minVrij: MIN_VRIJ, plekken: keuze }, null, 1) + '\n');
    console.log('game/duikplekken.json geschreven');
  }
}
