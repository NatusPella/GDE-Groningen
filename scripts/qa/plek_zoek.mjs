// Zoekt een scèneplek op de echte kaart (OSM-tegels van de provincie, alleen lezen) rond een doelpunt.
//   node scripts/qa/plek_zoek.mjs <lat> <lon> [--r=80] [--water=bij|weg|geen] [--top=6] [--dir=<pad naar data/cache/province>]
// Per rasterpunt (3 m): niet in een gebouw of water, vrije ruimte rond het punt (afstand tot de dichtstbijzijnde gevelrand en
// de dichtstbijzijnde weg met zijn richting), en de afstand tot water. Kiest punten op of naast een weg met ruimte (>= 9 m tot
// een gevel) en, met --water=bij, 4 tot 14 m van het water. Uitvoer: lat, lon, graden naar het noorden van de weg.
// Zonder de tegels (niet in git): SKIP. Wordt ook gebruikt door scripts/regie_h7h10_test.mjs (controle van de plekken).
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const mPerLat = 111320;
const mPerLon = (lat) => 111320 * Math.cos((lat * Math.PI) / 180);
const WEG = new Set(['residential', 'service', 'tertiary', 'secondary', 'primary', 'unclassified', 'living_street', 'pedestrian', 'footway', 'path', 'track', 'cycleway', 'road', 'trunk']);

export function osmDir() {
  const cand = [process.env.GDE_OSM_DIR, path.join(HERE, '..', '..', 'data', 'cache', 'province')].filter(Boolean);
  return cand.find((d) => fs.existsSync(d)) || null;
}

const inPoly = (p, g) => { let c = false; for (let i = 0, j = g.length - 1; i < g.length; j = i++) { if ((g[i][0] > p[0]) !== (g[j][0] > p[0]) && p[1] < ((g[j][1] - g[i][1]) * (p[0] - g[i][0])) / (g[j][0] - g[i][0]) + g[i][1]) c = !c; } return c; };
// lokale meters rond een oorsprong
const loc = (o) => (q) => [(q[1] - o[1]) * mPerLon(o[0]), (q[0] - o[0]) * mPerLat];
function segInfo(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0;
  const cx = a[0] + dx * t, cy = a[1] + dy * t;
  return { d: Math.hypot(cx - p[0], cy - p[1]), ang: Math.atan2(dx, dy), naar: Math.atan2(cx - p[0], cy - p[1]) };
}

// Laadt de elementen rond (lat, lon) binnen r m: { gebouwen: [lokale ringen], water: [ringen], waterlijnen, wegen: [lijnen], o, L }
export function laadOmgeving(lat, lon, r = 120, dir = osmDir()) {
  if (!dir) return null;
  const o = [lat, lon], L = loc(o);
  const near = (e) => e.g.some((q) => Math.abs(q[0] - lat) < (r + 150) / mPerLat && Math.abs(q[1] - lon) < (r + 150) / mPerLon(lat));
  const out = { o, L, gebouwen: [], water: [], waterlijnen: [], wegen: [] };
  const seen = new Set();
  for (const f of fs.readdirSync(dir).filter((x) => /^c-?\d+_-?\d+\.json\.gz$/.test(x))) {
    const j = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f))));
    for (const e of j.elements) {
      // een meer is een multipolygon-relatie (Leekstermeer): de buitenranden zijn de waterlichamen (de losse ringen hebben zelf geen tags)
      if (e.type === 'relation' && e.tags && (e.tags.natural === 'water' || e.tags.landuse === 'reservoir') && !seen.has('r' + e.id)) {
        seen.add('r' + e.id);
        for (const m of e.members || []) if (m.role === 'outer' && m.g && m.g.length > 3 && near({ g: m.g })) out.water.push(m.g.map(L));
        continue;
      }
      if (e.type !== 'way' || !e.g || e.g.length < 2 || !near(e) || seen.has(e.id)) continue;
      seen.add(e.id);
      const t = e.tags || {};
      const pts = e.g.map(L);
      if (t.building && e.g.length > 3) out.gebouwen.push(pts);
      else if ((t.natural === 'water' || t.waterway === 'riverbank' || t.landuse === 'reservoir') && e.g.length > 3) out.water.push(pts);
      else if (t.waterway && ['river', 'canal', 'stream', 'drain', 'ditch'].includes(t.waterway)) out.waterlijnen.push(pts);
      else if (WEG.has(t.highway)) out.wegen.push({ pts, hw: t.highway });
    }
  }
  return out;
}

// Wat staat er op het lokale punt p ([x, y] m)?
export function meet(env, p) {
  const r = { gebouw: false, water: false, gevel: Infinity, weg: Infinity, wegHoek: null, waterAfst: Infinity, waterHoek: null };
  const waterMin = (g) => { for (let i = 1; i < g.length; i++) { const q = segInfo(p, g[i - 1], g[i]); if (q.d < r.waterAfst) { r.waterAfst = q.d; r.waterHoek = Math.round(((q.naar * 180) / Math.PI + 360) % 360); } } };
  for (const g of env.gebouwen) {
    if (inPoly([p[1], p[0]], g.map((q) => [q[1], q[0]]))) r.gebouw = true;
    for (let i = 1; i < g.length; i++) r.gevel = Math.min(r.gevel, segInfo(p, g[i - 1], g[i]).d);
  }
  for (const g of env.water) {
    if (inPoly([p[1], p[0]], g.map((q) => [q[1], q[0]]))) { r.water = true; r.waterAfst = 0; }
    waterMin(g);
  }
  for (const g of env.waterlijnen) waterMin(g);
  for (const w of env.wegen) for (let i = 1; i < w.pts.length; i++) { const s = segInfo(p, w.pts[i - 1], w.pts[i]); if (s.d < r.weg) { r.weg = s.d; r.wegHoek = Math.round(((s.ang * 180) / Math.PI + 360) % 360); } }
  return r;
}
export const naarWgs = (env, p) => [env.o[0] + p[1] / mPerLat, env.o[1] + p[0] / mPerLon(env.o[0])];
export const naarLokaal = (env, lat, lon) => env.L([lat, lon]);

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const arg = (k, d) => { const a = process.argv.find((v) => v.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
  const [lat, lon] = [Number(process.argv[2]), Number(process.argv[3])];
  const GEVEL = Number(arg('gevel', 9)), WEGMAX = Number(arg('weg', 6));
  const R = Number(arg('r', 80)), waterMode = arg('water', 'geen'), top = Number(arg('top', 6));
  const env = laadOmgeving(lat, lon, R, arg('dir', osmDir()));
  if (!env) { console.log('SKIP plek_zoek: geen data/cache/province'); process.exit(0); }
  console.log(`omgeving: ${env.gebouwen.length} gebouwen, ${env.water.length} waterlichamen, ${env.waterlijnen.length} waterlijnen, ${env.wegen.length} wegen`);
  const c0 = meet(env, [0, 0]);
  console.log(`doelpunt zelf: gebouw ${c0.gebouw}, water ${c0.water}, gevel ${c0.gevel.toFixed(0)} m, weg ${c0.weg.toFixed(0)} m, water ${c0.waterAfst.toFixed(0)} m`);
  const lijst = [];
  for (let x = -R; x <= R; x += 3) for (let y = -R; y <= R; y += 3) {
    if (Math.hypot(x, y) > R) continue;
    const m = meet(env, [x, y]);
    if (m.gebouw || m.water || m.gevel < GEVEL || m.weg > WEGMAX || m.weg < Number(arg('wegmin', 0))) continue;
    if (waterMode === 'bij' && !(m.waterAfst >= 4 && m.waterAfst <= 14)) continue;
    if (waterMode === 'weg' && m.waterAfst < 25) continue;
    lijst.push({ x, y, ...m, score: Math.hypot(x, y) + (waterMode === 'bij' ? Math.abs(m.waterAfst - 8) : 0) - Math.min(m.gevel, 25) * 0.5 });
  }
  lijst.sort((a, b) => a.score - b.score);
  for (const m of lijst.slice(0, top)) { const [la, lo] = naarWgs(env, [m.x, m.y]); console.log(`${la.toFixed(5)}, ${lo.toFixed(5)}  (${Math.round(Math.hypot(m.x, m.y))} m van het doel) gevel ${m.gevel.toFixed(0)} m, weg ${m.weg.toFixed(0)} m (${m.wegHoek} graden), water ${Number.isFinite(m.waterAfst) ? m.waterAfst.toFixed(0) + ' m naar ' + m.waterHoek + ' graden' : '-'}`); }
  if (!lijst.length) console.log('geen punt gevonden: verruim --r');
}
