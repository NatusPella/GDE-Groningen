// Gevelkleur per pand uit Mapillary-straatbeeld (docs/ECHTE-DATA-STRAATBEELD.md, docs/GEVELKLEUR-BRONNEN.md). Alleen ONTWIKKELING.
// Per pand: de beste beelden (5-35 m van de gevel, kijkrichting binnen 35 graden naar het pand, geen panorama, recent), de segmentatie
// (detections) voor de gebouwvlakken, de miniatuur tijdelijk in <cache>/img (buiten git), de mediane gevelkleur (scripts/lib/facade_color.mjs).
// Uitvoer: game/data/gevelkleuren_straatbeeld.json.gz: alleen positie, kleur, aantal beelden en spreiding (geen foto's, geen bijdragers).
//   node scripts/data/mapillary_gevel.mjs --osm=<map met c*_*.json.gz> --top=<top1000.json> [--cache=data/cache/mapillary] [--straal=1200] [--max=2000]
//        [--beelden=3] [--detecties] [--bladen=<n>] [--bouw-alleen]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createClient, findToken, mask, qs, tileBbox, quarter } from '../lib/mapillary_api.mjs';
import { decodeDetectionGeometry } from '../lib/mvt_polygon.mjs';
import { facadeColor } from '../lib/facade_color.mjs';
import { decodeImage } from '../lib/image_decode.mjs';
import { contactSheet } from '../lib/png_write.mjs';
import { wgsToRd } from '../../game/js/rdnew.js';
import { packGevel } from '../../game/js/streetviewfacade.js';

const arg = (k, d = null) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const CENTER = { lat: 53.2194, lon: 6.5665 };
const KLAT = 111320;
export const HFOV = 70; // aangenomen horizontale beeldhoek van een gewone foto (graden)

// --- geometrie (puur, getest) ---------------------------------------------------------------------------------------------
const toM = (lat0, lon0, lat, lon) => [(lon - lon0) * KLAT * Math.cos((lat0 * Math.PI) / 180), (lat - lat0) * KLAT]; // oost, noord
export const normDeg = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

// gevels van een polygoon [[lat, lon], ...]: [{ ax, ay, bx, by (eindpunten), mx, my (middelpunt, m, t.o.v. het zwaartepunt), nx, ny (uitwaartse normaal), len }]
export function facades(poly) {
  const lat0 = poly.reduce((s, p) => s + p[0], 0) / poly.length, lon0 = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  const P = poly.map(([la, lo]) => toM(lat0, lon0, la, lo));
  let area = 0;
  for (let i = 0; i < P.length - 1; i++) area += P[i][0] * P[i + 1][1] - P[i + 1][0] * P[i][1];
  const sgn = area > 0 ? 1 : -1; // tegen de klok in: uitwaarts = rechts van de looprichting
  const out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], len = Math.hypot(dx, dy);
    if (len < 4) continue;
    out.push({ ax: P[i][0], ay: P[i][1], bx: P[i + 1][0], by: P[i + 1][1], mx: (P[i][0] + P[i + 1][0]) / 2, my: (P[i][1] + P[i + 1][1]) / 2, nx: (sgn * dy) / len, ny: (-sgn * dx) / len, len });
  }
  return { lat0, lon0, edges: out };
}

// beeldkandidaten voor een pand: [{ img, edge, d, delta, score }]; img { id, lat, lon, compass, captured (ms), seq }
export function candidates(poly, images, nowMs = Date.now()) {
  const { lat0, lon0, edges } = facades(poly), out = [];
  for (const im of images) {
    const [cx, cy] = toM(lat0, lon0, im.lat, im.lon);
    for (const e of edges) {
      const vx = cx - e.mx, vy = cy - e.my, d = Math.hypot(vx, vy);
      if (d < 5 || d > 30) continue;
      const facing = (vx * e.nx + vy * e.ny) / d; // 1 = recht voor de gevel
      if (facing < 0.6) continue;
      const bearing = (Math.atan2(-vx, -vy) * 180) / Math.PI; // van de camera naar de gevel, kompas
      const delta = normDeg(bearing - im.compass);
      if (Math.abs(delta) > 35) continue;
      const age = (nowMs - im.captured) / (365.25 * 86400000);
      const score = 2 * (1 - Math.abs(d - 15) / 20) + (1 - Math.abs(delta) / 35) + facing + Math.max(0, 1 - age / 8) + Math.min(1, e.len / 20) * 0.5;
      out.push({ img: im, edge: e, d, delta, score, ex: e.mx, ey: e.my, cx, cy });
    }
  }
  return out.sort((a, b) => b.score - a.score || (a.img.id < b.img.id ? -1 : 1));
}
// hoogstens `k` beelden die minstens 8 m uit elkaar genomen zijn
export function pickImages(cands, k = 3) {
  const out = [];
  for (const c of cands) {
    if (out.some((o) => o.img.id === c.img.id || Math.hypot(o.cx - c.cx, o.cy - c.cy) < 8)) continue;
    out.push(c); if (out.length >= k) break;
  }
  return out;
}
// waar valt het gevelmidden in het beeld (0..1 van links naar rechts)
export const projectX = (delta, hfov = HFOV) => 0.5 + Math.tan((delta * Math.PI) / 180) / (2 * Math.tan((hfov * Math.PI) / 360));

// De detecties (Mapillary) geven voor de meeste beelden geen gebouwvlak (alleen voorwerpen en borden), dus het masker komt uit de
// bekende voetafdruk: de gevel wordt met het cameramodel van het beeld in het beeld geprojecteerd. De ruwe kompashoek (compass_angle) van een
// telefoonbeeld klopt vaak niet (tot 180 graden ernaast); de herberekende pose wel: computed_geometry, computed_rotation (Rodrigues-vector van
// de wereld (oost, noord, omhoog) naar de camera: x rechts, y omlaag, z vooruit) en camera_parameters[0] (brandpuntsafstand gedeeld door de lange
// zijde). Het masker is het middenstuk van de gevel (22% van de rand af, van 1,5 m tot hoogte min 1,2 m; bij een pand van 8 m of hoger vanaf
// 3,4 m, boven de winkelpui, want de pui zegt niets over de gevel): daar zitten de minste auto's, stoepen en dakranden.
export const CAM_H = 1.6;
export function rodrigues(v) {
  const th = Math.hypot(v[0], v[1], v[2]);
  if (th < 1e-12) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const [x, y, z] = v.map((q) => q / th), c = Math.cos(th), s = Math.sin(th), C = 1 - c;
  return [[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]];
}
// de wereld->camera-matrix van een beeld dat naar kompashoek `az` kijkt, zonder kanteling (voor de tests)
export const levelRotation = (az) => { const t = (az * Math.PI) / 180; return [[Math.cos(t), -Math.sin(t), 0], [0, 0, -1], [Math.sin(t), Math.cos(t), 0]]; };
export function projectFacade(cand, w, h, height = 10, { inset = 0.22, z0 = height >= 8 ? 3.4 : 1.5, zTop = 1.2 } = {}) {
  const R = cand.img.R, fnorm = cand.img.f, L = Math.max(w, h);
  const e = cand.edge, pt = (px, py, z) => {
    const V = [px - cand.cx, py - cand.cy, z - CAM_H];
    const X = R[0][0] * V[0] + R[0][1] * V[1] + R[0][2] * V[2], Y = R[1][0] * V[0] + R[1][1] * V[1] + R[1][2] * V[2], Z = R[2][0] * V[0] + R[2][1] * V[1] + R[2][2] * V[2];
    if (Z < 1) return null;
    return [0.5 + (fnorm * L * X / Z) / w, 0.5 + (fnorm * L * Y / Z) / h];
  };
  const ax = e.ax + (e.bx - e.ax) * inset, ay = e.ay + (e.by - e.ay) * inset, bx = e.bx + (e.ax - e.bx) * inset, by = e.by + (e.ay - e.by) * inset;
  const top = Math.max(z0 + 1.5, height - zTop);
  const q = [pt(ax, ay, z0), pt(bx, by, z0), pt(bx, by, top), pt(ax, ay, top)];
  if (q.some((p) => !p)) return null;
  // minstens de helft van het vlak moet in beeld liggen
  const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
  const ix = Math.max(0, Math.min(1, Math.max(...xs)) - Math.max(0, Math.min(...xs))), iy = Math.max(0, Math.min(1, Math.max(...ys)) - Math.max(0, Math.min(...ys)));
  const wx = Math.max(...xs) - Math.min(...xs), wy = Math.max(...ys) - Math.min(...ys);
  if (wx < 0.12 || wy < 0.1 || (ix * iy) / (wx * wy) < 0.5) return null;
  return [q];
}
// detections: [{ value, geometry (base64) }] -> { exclude: voertuigen, mensen, palen, begroeiing enz. (ringen), road }
export function segments(dets) {
  const exclude = [], road = [];
  for (const d of dets) {
    const v = d.value || '';
    let feats; try { feats = decodeDetectionGeometry(d.geometry); } catch { continue; }
    for (const f of feats) {
      if (v.startsWith('construction--flat--road')) road.push(...f.rings);
      else if (/^(nature--|human--|object--vehicle|object--support|object--street-light|object--trash|object--bench|object--bike|object--banner|construction--barrier|marking--)/.test(v)) exclude.push(...f.rings);
    }
  }
  return { exclude, road };
}

// kleur van een pand uit de per-beeld-uitkomsten: mediaan per kanaal, spreiding = grootste afstand tot de mediaan
export function aggregate(colours) {
  if (!colours.length) return null;
  const med = [0, 1, 2].map((k) => { const s = colours.map((c) => c[k]).sort((a, b) => a - b); return s[s.length >> 1]; });
  const d = (c) => Math.round((Math.abs(c[0] - med[0]) + Math.abs(c[1] - med[1]) + Math.abs(c[2] - med[2])) / 3);
  // alleen beelden die het eens zijn (binnen 16 van de mediaan) tellen mee voor de betrouwbaarheid; de kleur is dan hun mediaan
  const agree = colours.filter((c) => d(c) <= 16);
  if (agree.length >= 1 && agree.length < colours.length) return aggregate(agree);
  return { rgb: med, hex: (med[0] << 16) | (med[1] << 8) | med[2], n: colours.length, spread: Math.max(...colours.map(d)) };
}

// --- panden uit de OSM-tegels ----------------------------------------------------------------------------------------------
function loadBuildings(osmDir, topFile, straal, max) {
  const tags = new Map(); // id -> prio
  let top = [];
  if (topFile && fs.existsSync(topFile)) top = JSON.parse(fs.readFileSync(topFile, 'utf8'));
  const topIds = new Map(top.map((t, i) => [t.id, i]));
  const out = [];
  for (const fn of fs.readdirSync(osmDir).sort()) {
    if (!/^c-?\d+_-?\d+\.json\.gz$/.test(fn)) continue;
    for (const e of JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(osmDir, fn)))).elements) {
      if (!e.tags || !e.tags.building || e.type === 'node') continue;
      let g = e.g; if (!g && e.members) { const m = e.members.find((x) => x.g); g = m && m.g; }
      if (!g || g.length < 4) continue;
      const id = e.type[0] + e.id, lat = g.reduce((s, p) => s + p[0], 0) / g.length, lon = g.reduce((s, p) => s + p[1], 0) / g.length;
      const dc = Math.hypot((lat - CENTER.lat) * KLAT, (lon - CENTER.lon) * KLAT * Math.cos((lat * Math.PI) / 180));
      const isTop = topIds.has(id);
      if (!isTop && dc > straal) continue;
      const lv = Number(e.tags['building:levels']), hh = Number(String(e.tags.height || '').replace(',', '.'));
      out.push({ id, lat, lon, g, top: isTop ? topIds.get(id) : null, dc, height: Number.isFinite(hh) && hh > 2 ? hh : Number.isFinite(lv) && lv > 0 ? Math.min(40, lv * 3 + 1.5) : 10 });
    }
  }
  tags.clear();
  out.sort((a, b) => (a.top === null ? 1e6 + a.dc : a.top) - (b.top === null ? 1e6 + b.dc : b.top));
  return out.slice(0, max);
}

// --- Mapillary-beelden per vak ---------------------------------------------------------------------------------------------
const IMG_FIELDS = 'id,captured_at,computed_compass_angle,computed_geometry,computed_rotation,camera_parameters,camera_type,is_pano,thumb_1024_url,sequence';
async function imagesIn(client, bbox, limit = 2000, minSide = 0.0005) {
  let data;
  try { data = ((await client.getJson('/images?' + qs({ bbox: bbox.join(','), fields: IMG_FIELDS, limit, is_pano: 'false' }))) || {}).data || []; }
  catch (e) { if (/HTTP 400/.test(e.message) && bbox[2] - bbox[0] > minSide) data = new Array(limit); else throw e; } // foutcode 100: te veel beelden doorzocht, verklein het vak
  if (data.length >= limit && bbox[2] - bbox[0] > minSide) { const o = []; for (const q of quarter(bbox)) o.push(...await imagesIn(client, q, limit, minSide)); return o; }
  return data;
}
export const parseImage = (d) => {
  if (!d || !d.thumb_1024_url || d.camera_type !== 'perspective' || !d.computed_geometry || !Array.isArray(d.computed_rotation) || d.computed_rotation.length !== 3 || !Array.isArray(d.camera_parameters) || !(d.camera_parameters[0] > 0.2) || !Number.isFinite(d.computed_compass_angle)) return null;
  const R = rodrigues(d.computed_rotation).map((r) => r.map((v) => Math.round(v * 1e5) / 1e5));
  return { id: String(d.id), lat: d.computed_geometry.coordinates[1], lon: d.computed_geometry.coordinates[0], compass: d.computed_compass_angle, R, f: d.camera_parameters[0], captured: Number(d.captured_at) || 0, seq: d.sequence || '', url: d.thumb_1024_url };
};

async function main() {
  const cache = arg('cache', 'data/cache/mapillary'), imgDir = path.join(cache, 'img'), cellDir = path.join(cache, 'beelden2'), detDir = path.join(cache, 'det');
  for (const d of [imgDir, cellDir, detDir]) fs.mkdirSync(d, { recursive: true });
  const bouwAlleen = process.argv.includes('--bouw-alleen');
  const blds = loadBuildings(arg('osm', 'data/cache/province'), arg('top', 'data/cache/gevelkleur/top1000.json'), Number(arg('straal', 1200)), Number(arg('max', 2000)));
  console.log('panden: ' + blds.length + ' (top ' + blds.filter((b) => b.top !== null).length + ')');
  const tok = findToken();
  console.log('token gevonden: ' + (tok ? 'ja' : 'nee'));
  const client = !bouwAlleen && tok ? createClient({ token: tok.value }) : null;
  const STEP = 0.005, cells = new Map();
  for (const b of blds) { const cx = Math.floor(b.lon / STEP), cy = Math.floor(b.lat / STEP); cells.set(cx + '_' + cy, [cx * STEP, cy * STEP, (cx + 1) * STEP, (cy + 1) * STEP].map((v) => Math.round(v * 1e6) / 1e6)); }
  const images = new Map();
  let todo = 0;
  for (const [k, bb] of cells) {
    const f = path.join(cellDir, k + '.json');
    if (!fs.existsSync(f)) {
      if (!client) continue;
      todo++;
      try { fs.writeFileSync(f, JSON.stringify((await imagesIn(client, bb)).map(parseImage).filter(Boolean))); } catch (e) { console.error('vak ' + k + ': ' + mask(e.message, tok && tok.value)); continue; }
    }
    for (const im of JSON.parse(fs.readFileSync(f, 'utf8'))) images.set(im.id, im);
  }
  console.log(`beeldvakken ${cells.size} (nieuw ${todo}), beelden ${images.size}`);
  const all = [...images.values()];
  const grid = new Map();
  for (const im of all) { const k = Math.floor(im.lon / 0.001) + '_' + Math.floor(im.lat / 0.001); (grid.get(k) || grid.set(k, []).get(k)).push(im); }
  const nearImgs = (b) => { const o = []; for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) o.push(...(grid.get((Math.floor(b.lon / 0.001) + a) + '_' + (Math.floor(b.lat / 0.001) + c)) || [])); return o; };
  const rows = [], sheet = [], stat = { zonderBeeld: 0, zonderVlak: 0, zonderKleur: 0, ok: 0 };
  let nDet = 0, nDl = 0;
  for (const b of blds) {
    const picks = pickImages(candidates(b.g, nearImgs(b)), Number(arg('beelden', 3)));
    if (!picks.length) { stat.zonderBeeld++; continue; }
    const cols = [], previews = [];
    for (const c of picks) {
      const jf = path.join(imgDir, c.img.id + '.jpg'), df = path.join(detDir, c.img.id + '.json');
      // de detecties (voorwerpen, asfalt) zijn een extra: alleen met --detecties worden ze gevraagd (kost een verzoek per beeld)
      if (!fs.existsSync(df) && client && process.argv.includes('--detecties')) { try { const j = await client.getJson('/' + c.img.id + '/detections?fields=value,geometry'); fs.writeFileSync(df, JSON.stringify(j.data || [])); nDet++; } catch (e) { /* zonder */ } }
      if (!fs.existsSync(jf)) { if (!client) continue; try { fs.writeFileSync(jf, await client.getBinary(c.img.url)); nDl++; } catch (e) { continue; } }
      let img; try { img = decodeImage(fs.readFileSync(jf)); } catch { continue; }
      const quad = projectFacade(c, img.w, img.h, b.height);
      if (!quad) { stat.zonderVlak++; continue; }
      const seg = segments(fs.existsSync(df) ? JSON.parse(fs.readFileSync(df, 'utf8')) : []);
      const col = facadeColor(img, { building: quad, exclude: seg.exclude, road: seg.road });
      if (!col) { stat.zonderKleur++; continue; }
      cols.push(col.rgb); previews.push({ img, colours: [col.rgb], quad });
    }
    const agg = aggregate(cols);
    if (!agg) continue;
    stat.ok++;
    const [rx, ry] = wgsToRd(b.lat, b.lon);
    rows.push({ id: b.id, rx: Math.round(rx * 10) / 10, ry: Math.round(ry * 10) / 10, hex: agg.hex, n: agg.n, spread: agg.spread, top: b.top !== null });
    sheet.push({ img: previews[0].img, quad: previews[0].quad, colours: cols, final: agg.rgb, id: b.id, n: agg.n });
  }
  console.log(`detecties nieuw ${nDet}, miniaturen nieuw ${nDl}, panden met kleur ${stat.ok} (zonder beeld ${stat.zonderBeeld}, zonder gevelvlak in beeld ${stat.zonderVlak}, zonder kleur ${stat.zonderKleur})` + (client ? `, verzoeken ${client.requests}, x-app-usage ${client.usage}` : ''));
  fs.writeFileSync(path.join(cache, 'gevel_rijen.json'), JSON.stringify(rows));
  const buf = zlib.gzipSync(Buffer.from(JSON.stringify({ bron: 'Mapillary-bijdragers (CC BY-SA 4.0)', datum: new Date().toISOString().slice(0, 10), ...packGevel(rows) })), { level: 9 });
  fs.writeFileSync('game/data/gevelkleuren_straatbeeld.json.gz', buf);
  console.log(`gevelkleuren_straatbeeld.json.gz: ${rows.length} panden, ${rows.filter((r) => r.n >= 2).length} met betrouwbaarheid >= 2, ${buf.length} B`);
  // contactbladen voor de controle met het oog: elke 10e (of --stap) resultaat, 12 per blad
  const nB = Number(arg('bladen', 0));
  if (nB) {
    fs.mkdirSync(path.join(cache, 'bladen'), { recursive: true });
    // de controle gaat over de panden die het spel gebruikt (betrouwbaarheid 2 of meer); met --alle ook de rest
    const pool = process.argv.includes('--alle') ? sheet : sheet.filter((x) => x.n >= 2);
    const stap = Math.max(1, Math.floor(pool.length / (nB * 12)));
    const pick = pool.filter((_, i) => i % stap === 0).slice(0, nB * 12);
    for (let i = 0; i < nB; i++) { const part = pick.slice(i * 12, i * 12 + 12); if (part.length) fs.writeFileSync(path.join(cache, 'bladen', 'blad_' + (i + 1) + '.png'), contactSheet(part)); }
    fs.writeFileSync(path.join(cache, 'bladen', 'volgorde.json'), JSON.stringify(pick.map((p) => p.id)));
  }
}
if (process.argv[1] && process.argv[1].endsWith('mapillary_gevel.mjs')) main().catch((e) => { console.error(mask(e.message)); process.exit(1); });
