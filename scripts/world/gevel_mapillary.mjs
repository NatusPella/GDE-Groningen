// Gevelkleur uit Mapillary-straatbeeld voor de gebouwen van de top 1000 zonder zekere kleur (ontwikkeling, buiten git; CC BY-SA 4.0).
// Het token komt UITSLUITEND uit scripts/lib/mapillary_token.mjs (alleen MAPILLARY*-variabelen) en gaat als header naar graph.mapillary.com.
// Per gebouw: beelden binnen 5-30 m van een gevel die er recht voor staat (kijkrichting binnen 35 graden), het gevelvlak met het herberekende
// cameramodel in het beeld geprojecteerd (geometrie overgenomen uit v077-d-mapillary, scripts/data/mapillary_gevel.mjs), de pixels in dat vlak
// zonder groen, ramen en overbelichting, k-means (gevel_kleur.mjs dominant). Beelden en antwoorden staan in <cache>/mapillary (gitignored);
// het log (<cache>/mapillary_log.json) bewaart alleen beeld-id's, opnamedatum en afstand, geen bijdragers, personen of kentekens.
//   node scripts/world/gevel_mapillary.mjs --osm=<tegelmap> --cache=<map> [--max=<n>]    (hervatbaar)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createClient, findToken, mask, qs } from '../lib/mapillary_api.mjs';
import { decodeImage } from '../lib/image_decode.mjs';
import { encodePng, drawNumber } from '../lib/png_write.mjs';
import { dominant, classifyMaterial } from './gevel_kleur.mjs';

const arg = (k, d = null) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const KLAT = 111320;
const toM = (lat0, lon0, lat, lon) => [(lon - lon0) * KLAT * Math.cos((lat0 * Math.PI) / 180), (lat - lat0) * KLAT];
export const normDeg = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
export const CAM_H = 1.6;

// gevels van een polygoon [[lat, lon], ...]
export function facades(poly) {
  const lat0 = poly.reduce((s, p) => s + p[0], 0) / poly.length, lon0 = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  const P = poly.map(([la, lo]) => toM(lat0, lon0, la, lo));
  let area = 0;
  for (let i = 0; i < P.length - 1; i++) area += P[i][0] * P[i + 1][1] - P[i + 1][0] * P[i][1];
  const sgn = area > 0 ? 1 : -1, out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], len = Math.hypot(dx, dy);
    if (len < 4) continue;
    out.push({ ax: P[i][0], ay: P[i][1], bx: P[i + 1][0], by: P[i + 1][1], mx: (P[i][0] + P[i + 1][0]) / 2, my: (P[i][1] + P[i + 1][1]) / 2, nx: (sgn * dy) / len, ny: (-sgn * dx) / len, len });
  }
  return { lat0, lon0, edges: out };
}
export function candidates(poly, images, nowMs = Date.now(), { dMax = 30, facingMin = 0.6, deltaMax = 35 } = {}) {
  const { lat0, lon0, edges } = facades(poly), out = [];
  for (const im of images) {
    const [cx, cy] = toM(lat0, lon0, im.lat, im.lon);
    for (const e of edges) {
      const vx = cx - e.mx, vy = cy - e.my, d = Math.hypot(vx, vy);
      if (d < 5 || d > dMax) continue;
      const facing = (vx * e.nx + vy * e.ny) / d;
      if (facing < facingMin) continue;
      const bearing = (Math.atan2(-vx, -vy) * 180) / Math.PI;
      const delta = normDeg(bearing - im.compass);
      if (Math.abs(delta) > deltaMax) continue;
      const age = (nowMs - im.captured) / (365.25 * 86400000);
      const score = 2 * (1 - Math.abs(d - 15) / 20) + (1 - Math.abs(delta) / 35) + facing + Math.max(0, 1 - age / 8) + Math.min(1, e.len / 20) * 0.5;
      out.push({ img: im, edge: e, d, delta, score, cx, cy });
    }
  }
  return out.sort((a, b) => b.score - a.score || (a.img.id < b.img.id ? -1 : 1));
}
export function pickImages(cands, k = 3) {
  const out = [];
  for (const c of cands) {
    if (out.some((o) => o.img.id === c.img.id || Math.hypot(o.cx - c.cx, o.cy - c.cy) < 8)) continue;
    out.push(c); if (out.length >= k) break;
  }
  return out;
}
export function rodrigues(v) {
  const th = Math.hypot(v[0], v[1], v[2]);
  if (th < 1e-12) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const [x, y, z] = v.map((q) => q / th), c = Math.cos(th), s = Math.sin(th), C = 1 - c;
  return [[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]];
}
// het gevelvlak (4 hoeken, 0..1 in het beeld) of null; het middenstuk van de gevel, boven de pui
export function projectFacade(cand, w, h, height = 10, { inset = 0.22, z0 = height >= 8 ? 3.4 : 1.5, zTop = 1.2, minW = 0.12, minIn = 0.5 } = {}) {
  const R = cand.img.R, fnorm = cand.img.f, L = Math.max(w, h), e = cand.edge;
  const pt = (px, py, z) => {
    const V = [px - cand.cx, py - cand.cy, z - CAM_H];
    const X = R[0][0] * V[0] + R[0][1] * V[1] + R[0][2] * V[2], Y = R[1][0] * V[0] + R[1][1] * V[1] + R[1][2] * V[2], Z = R[2][0] * V[0] + R[2][1] * V[1] + R[2][2] * V[2];
    if (Z < 1) return null;
    return [0.5 + (fnorm * L * X / Z) / w, 0.5 + (fnorm * L * Y / Z) / h];
  };
  const ax = e.ax + (e.bx - e.ax) * inset, ay = e.ay + (e.by - e.ay) * inset, bx = e.bx + (e.ax - e.bx) * inset, by = e.by + (e.ay - e.by) * inset;
  const top = Math.max(z0 + 1.5, height - zTop);
  const q = [pt(ax, ay, z0), pt(bx, by, z0), pt(bx, by, top), pt(ax, ay, top)];
  if (q.some((p) => !p)) return null;
  const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
  const ix = Math.max(0, Math.min(1, Math.max(...xs)) - Math.max(0, Math.min(...xs))), iy = Math.max(0, Math.min(1, Math.max(...ys)) - Math.max(0, Math.min(...ys)));
  const wx = Math.max(...xs) - Math.min(...xs), wy = Math.max(...ys) - Math.min(...ys);
  if (wx < minW || wy < 0.08 || (ix * iy) / (wx * wy) < minIn) return null;
  return q;
}
const IMG_FIELDS = 'id,captured_at,computed_compass_angle,computed_geometry,computed_rotation,camera_parameters,camera_type,is_pano,thumb_1024_url,sequence';
export const parseImage = (d) => {
  if (!d || !d.thumb_1024_url || d.camera_type !== 'perspective' || !d.computed_geometry || !Array.isArray(d.computed_rotation) || d.computed_rotation.length !== 3 || !Array.isArray(d.camera_parameters) || !(d.camera_parameters[0] > 0.2) || !Number.isFinite(d.computed_compass_angle)) return null;
  return { id: String(d.id), lat: d.computed_geometry.coordinates[1], lon: d.computed_geometry.coordinates[0], compass: d.computed_compass_angle, R: rodrigues(d.computed_rotation), f: d.camera_parameters[0], captured: Number(d.captured_at) || 0, url: d.thumb_1024_url };
};

// --- kleur uit de pixels in het gevelvlak ---
function inPoly(q, x, y) {
  let c = false;
  for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > y) !== (q[j][1] > y) && x < ((q[j][0] - q[i][0]) * (y - q[i][1])) / (q[j][1] - q[i][1]) + q[i][0]) c = !c;
  return c;
}
function hsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d > 0) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return [h, mx ? d / mx : 0, mx / 255];
}
// -> { rgb, rgb2, share, n } of null. Zonder groen (bomen, klimop), ramen (donker en blauwe weerspiegeling), overbelichting en lucht.
export function colourInQuad(img, q) {
  const pts = [];
  const x0 = Math.max(0, Math.floor(Math.min(...q.map((p) => p[0])) * img.w)), x1 = Math.min(img.w - 1, Math.ceil(Math.max(...q.map((p) => p[0])) * img.w));
  const y0 = Math.max(0, Math.floor(Math.min(...q.map((p) => p[1])) * img.h)), y1 = Math.min(img.h - 1, Math.ceil(Math.max(...q.map((p) => p[1])) * img.h));
  let inside = 0;
  for (let y = y0; y <= y1; y += 2) for (let x = x0; x <= x1; x += 2) {
    if (!inPoly(q, (x + 0.5) / img.w, (y + 0.5) / img.h)) continue;
    inside++;
    const o = (y * img.w + x) * 4, r = img.data[o], g = img.data[o + 1], b = img.data[o + 2], [h, s, v] = hsv(r, g, b);
    if (h >= 55 && h <= 175 && s > 0.12) continue;
    if (v < 0.2 || (b > r + 10 && v < 0.5 && s > 0.15)) continue;
    if (v > 0.96 && s < 0.08) continue;
    if (b >= r + 6 && b >= g - 4 && v > 0.4) continue; // lucht of een blauwe weerspiegeling
    pts.push([r, g, b]);
  }
  if (inside < 40 || pts.length < Math.max(30, inside * 0.25)) return null;
  const d = dominant(pts);
  return { rgb: d.rgb, rgb2: d.rgb2, share: d.share, n: pts.length, frac: pts.length / inside };
}
// mediaan van de overeenstemmende beelden (binnen 28 van de mediaan)
export function aggregate(cols) {
  if (!cols.length) return null;
  const med = [0, 1, 2].map((k) => { const s = cols.map((c) => c[k]).sort((a, b) => a - b); return s[s.length >> 1]; });
  const dist = (c) => (Math.abs(c[0] - med[0]) + Math.abs(c[1] - med[1]) + Math.abs(c[2] - med[2])) / 3;
  const agree = cols.filter((c) => dist(c) <= 28);
  if (agree.length >= 1 && agree.length < cols.length) return aggregate(agree);
  return { rgb: med, n: cols.length, spread: Math.round(Math.max(...cols.map(dist))) };
}

async function main() {
  const OSM = arg('osm', 'data/cache/_neu/province'), CACHE = arg('cache', 'data/cache/gevelkleur'), MAX = Number(arg('max', 10000));
  const MD = path.join(CACHE, 'mapillary'), IMGD = path.join(MD, 'img'), CELLD = path.join(MD, 'cel');
  for (const d of [IMGD, CELLD]) fs.mkdirSync(d, { recursive: true });
  const top = JSON.parse(fs.readFileSync(path.join(CACHE, 'top1000.json'), 'utf8'));
  const data = JSON.parse(fs.readFileSync('game/data/gevelkleuren_landmarks.json', 'utf8'));
  const unc = new Set(data.g.filter((e) => e[6] < 2).map((e) => e[0]));
  const targets = top.filter((c) => unc.has(c.id)).slice(0, MAX);
  // polygonen uit de OSM-tegels
  const polyFile = path.join(MD, 'polygonen.json');
  let polys = fs.existsSync(polyFile) ? JSON.parse(fs.readFileSync(polyFile, 'utf8')) : null;
  if (!polys || targets.some((t) => !polys[t.id])) {
    const want = new Set(targets.map((t) => t.id));
    polys = {};
    for (const fn of fs.readdirSync(OSM)) {
      if (!/^c-?\d+_-?\d+\.json\.gz$/.test(fn)) continue;
      for (const e of JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(OSM, fn)))).elements) {
        const id = e.type[0] + e.id;
        if (e.type === 'node' || !want.has(id)) continue;
        let g = e.g; if (!g && e.members) { const m = e.members.find((x) => x.g); g = m && m.g; }
        if (!g || g.length < 4) continue;
        const t = e.tags || {}, lv = Number(t['building:levels']), hh = Number(String(t.height || '').replace(',', '.'));
        polys[id] = { g, height: Number.isFinite(hh) && hh > 2 ? hh : Number.isFinite(lv) && lv > 0 ? Math.min(40, lv * 3 + 1.5) : /church|chapel|cathedral/.test(t.building || '') ? 14 : 10 };
      }
    }
    fs.writeFileSync(polyFile, JSON.stringify(polys));
  }
  const tok = findToken();
  if (!tok) { console.error('geen token'); process.exit(1); }
  const client = createClient({ token: tok.value });
  const logFile = path.join(CACHE, 'mapillary_log.json');
  const log = fs.existsSync(logFile) ? JSON.parse(fs.readFileSync(logFile, 'utf8')) : {};
  const resFile = path.join(CACHE, 'kleur_mapillary.json');
  const res = fs.existsSync(resFile) ? JSON.parse(fs.readFileSync(resFile, 'utf8')) : {};
  let done = 0;
  for (const t of targets) {
    if (res[t.id]) continue;
    const pg = polys[t.id]; if (!pg) { res[t.id] = { fout: 'geen polygoon' }; continue; }
    const lat = t.blat || t.lat, lon = t.blon || t.lon, dLat = 0.00045, dLon = 0.00075; // ca. 50 m rond het midden, plus de grootte van het pand
    const ext = Math.max(...pg.g.map((p) => Math.abs(p[0] - lat))), extL = Math.max(...pg.g.map((p) => Math.abs(p[1] - lon)));
    const bb = [lon - extL - dLon, lat - ext - dLat, lon + extL + dLon, lat + ext + dLat].map((v) => Math.round(v * 1e6) / 1e6);
    if ((bb[2] - bb[0]) * (bb[3] - bb[1]) >= 0.009) { res[t.id] = { fout: 'te groot' }; continue; }
    const cf = path.join(CELLD, t.id + '.json');
    let imgs;
    if (fs.existsSync(cf)) imgs = JSON.parse(fs.readFileSync(cf, 'utf8'));
    else {
      try { imgs = (((await client.getJson('/images?' + qs({ bbox: bb.join(','), fields: IMG_FIELDS, limit: 5000, is_pano: 'false' }))) || {}).data || []).map(parseImage).filter(Boolean); }
      catch (e) { console.error(t.id + ': ' + mask(e.message, tok.value)); continue; }
      fs.writeFileSync(cf, JSON.stringify(imgs));
    }
    // drie rondes: streng (5-30 m, recht voor de gevel), ruimer (tot 60 m) en schuin (de gevel onder een scherpe hoek, zoals een dashcam langs de straat hem ziet)
    const PASSES = [{ c: {}, p: {} }, { c: { dMax: 60, facingMin: 0.4, deltaMax: 45 }, p: {} }, { c: { dMax: 45, facingMin: 0.25, deltaMax: 58 }, p: { minW: 0.05, minIn: 0.4 } }];
    let cols = [], used = [], ruim = 0, nPicks = 0;
    for (let pi = 0; pi < PASSES.length && !cols.length; pi++) {
      const picks = pickImages(candidates(pg.g, imgs, Date.now(), PASSES[pi].c), 3);
      nPicks += picks.length;
      for (const c of picks) {
        const jf = path.join(IMGD, c.img.id + '.jpg');
        if (!fs.existsSync(jf)) { try { fs.writeFileSync(jf, await client.getBinary(c.img.url)); } catch (e) { continue; } }
        let im; try { im = decodeImage(fs.readFileSync(jf)); } catch { continue; }
        const q = projectFacade(c, im.w, im.h, pg.height, PASSES[pi].p);
        if (!q) continue;
        const col = colourInQuad(im, q);
        if (!col) continue;
        cols.push(col.rgb); used.push({ id: c.img.id, q, rgb: col.rgb, rgb2: col.rgb2, d: Math.round(c.d), captured: c.img.captured });
        ruim = pi;
      }
    }
    const picks = { length: nPicks };
    const agg = aggregate(cols);
    res[t.id] = agg ? { ruim, rgb: agg.rgb, rgb2: used[0].rgb2, n: agg.n, spread: agg.spread, beelden: used.map((u) => ({ id: u.id, q: u.q.map((p) => [+p[0].toFixed(3), +p[1].toFixed(3)]), rgb: u.rgb })) } : { fout: picks.length ? 'geen bruikbaar vlak' : 'geen beeld' };
    log[t.id] = used.map((u) => ({ beeld: u.id, opname: u.captured ? new Date(u.captured).toISOString().slice(0, 10) : null, afstand: u.d }));
    if (++done % 20 === 0) { fs.writeFileSync(resFile, JSON.stringify(res)); fs.writeFileSync(logFile, JSON.stringify(log)); console.log('mapillary', done, '/', targets.length, 'verzoeken', client.requests, 'x-app-usage', client.usage); }
  }
  fs.writeFileSync(resFile, JSON.stringify(res)); fs.writeFileSync(logFile, JSON.stringify(log));
  const ok = Object.values(res).filter((r) => r.rgb).length;
  console.log(`klaar: ${ok} van ${targets.length} gebouwen met een kleur uit straatbeeld (verzoeken ${client.requests})`);
  // contactbladen: het beste beeld met het gevelvlak en de kleur
  const dir = path.join(CACHE, 'bladen_mapillary'); fs.mkdirSync(dir, { recursive: true });
  const ids = Object.keys(res).filter((id) => res[id].rgb).sort(), index = [];
  for (let b = 0; b < Math.ceil(ids.length / 12); b++) {
    const CW = 168, CH = 150, W = CW * 4, Hh = CH * 3, out = new Uint8Array(W * Hh * 3).fill(40);
    for (let k = 0; k < 12; k++) {
      const id = ids[b * 12 + k]; if (!id) break;
      const r = res[id], be = r.beelden[0], cx = (k % 4) * CW, cy = Math.floor(k / 4) * CH;
      const im = decodeImage(fs.readFileSync(path.join(IMGD, be.id + '.jpg')));
      for (let y = 0; y < 112; y++) for (let x = 0; x < 168; x++) { const sx = Math.min(im.w - 1, Math.floor((x / 168) * im.w)), sy = Math.min(im.h - 1, Math.floor((y / 112) * im.h)), o = (sy * im.w + sx) * 4, d = ((cy + y) * W + cx + x) * 3; out[d] = im.data[o]; out[d + 1] = im.data[o + 1]; out[d + 2] = im.data[o + 2]; }
      // omtrek van het gevelvlak (magenta)
      const q = be.q;
      for (let e = 0; e < 4; e++) { const [ax, ay] = q[e], [bx, by] = q[(e + 1) % 4]; for (let s = 0; s <= 60; s++) { const x = Math.round((ax + (bx - ax) * s / 60) * 167), y = Math.round((ay + (by - ay) * s / 60) * 111); if (x >= 0 && x < 168 && y >= 0 && y < 112) { const d = ((cy + y) * W + cx + x) * 3; out[d] = 255; out[d + 1] = 0; out[d + 2] = 255; } } }
      for (let y = 114; y < 148; y++) for (let x = 2; x < 166; x++) { const c = x < 112 ? r.rgb : r.rgb2, d = ((cy + y) * W + cx + x) * 3; out[d] = c[0]; out[d + 1] = c[1]; out[d + 2] = c[2]; }
      drawNumber(out, W, cx + 2, cy + 2, b * 12 + k + 1, 3, [255, 255, 255], [0, 0, 0]);
      drawNumber(out, W, cx + 140, cy + 2, r.n, 3, [255, 255, 0], [0, 0, 0]);
      index.push(`${b * 12 + k + 1}\t${id}\t${classifyMaterial(r.rgb)}\t${r.n}\t${r.spread}`);
    }
    fs.writeFileSync(path.join(dir, `blad${String(b + 1).padStart(3, '0')}.png`), encodePng(W, Hh, out));
  }
  fs.writeFileSync(path.join(dir, 'index.tsv'), index.join('\n'));
}
if (process.argv[1] && process.argv[1].endsWith('gevel_mapillary.mjs')) main().catch((e) => { console.error(mask(e.message)); process.exit(1); });
