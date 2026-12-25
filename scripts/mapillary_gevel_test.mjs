// Gevelkleur uit straatbeeld: de MVT-lezer (rondreis), het vullen van vlakken, de kleurextractie op synthetische beelden (baksteen met ramen,
// lucht, begroeiing, schaduw, kleurzweem), de beeldkeuze per pand, het samenvoegen en de koppeling in het spel (streetviewfacade.js).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { decodeDetectionGeometry, encodePolygonTile } from './lib/mvt_polygon.mjs';
import { facadeColor, rasterize, toHex } from './lib/facade_color.mjs';
import { contactSheet } from './lib/png_write.mjs';
import { facades, candidates, pickImages, projectX, projectFacade, segments, aggregate, rodrigues, levelRotation, parseImage } from './data/mapillary_gevel.mjs';
import { loadGevelkleuren, packGevel, buildGevelIndex, streetViewWall, applyStreetViewWall } from '../game/js/streetviewfacade.js';
import { wgsToRd, rdToWorld } from '../game/js/rdnew.js';

let n = 0;
const ok = (c, m) => { n++; if (!c) { console.error('MISLUKT: ' + m); process.exit(1); } };
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');

// --- MVT ---
const sq = [[0.1, 0.2], [0.9, 0.2], [0.9, 0.8], [0.1, 0.8]];
const feats = decodeDetectionGeometry(encodePolygonTile([sq]).toString('base64'));
ok(feats.length === 1 && feats[0].rings.length === 1 && feats[0].rings[0].length >= 4, 'MVT: een ring terug');
ok(feats[0].rings[0].every(([x, y], i) => Math.abs(x - sq[i % 4][0]) < 1e-3 && Math.abs(y - sq[i % 4][1]) < 1e-3), 'MVT: coordinaten genormaliseerd op 0..1');
const withHole = decodeDetectionGeometry(encodePolygonTile([sq, [[0.4, 0.4], [0.6, 0.4], [0.6, 0.6], [0.4, 0.6]]]).toString('base64'));
const mk = rasterize(withHole[0].rings, 100, 100);
ok(mk[50 * 100 + 20] === 1 && mk[50 * 100 + 50] === 0 && mk[5 * 100 + 5] === 0, 'even-odd: gat in het vlak, buiten het vlak leeg');
ok(decodeDetectionGeometry('').length === 0, 'lege geometrie geeft niets');

// --- synthetisch beeld: lucht boven, baksteen (150,70,52) met ramen, boom links, asfalt onder (met blauwe zweem) ---
function scene({ w = 640, h = 480, brick = [150, 70, 52], cast = [1, 1, 1], shade = 1 } = {}) {
  const data = new Uint8ClampedArray(w * h * 4);
  const put = (x, y, c) => { const o = (y * w + x) * 4; data[o] = Math.min(255, c[0] * cast[0]); data[o + 1] = Math.min(255, c[1] * cast[1]); data[o + 2] = Math.min(255, c[2] * cast[2]); data[o + 3] = 255; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let c;
    if (y < h * 0.15) c = [150, 190, 235];                                        // lucht
    else if (y > h * 0.8) c = [110, 110, 112];                                    // asfalt
    else if (x < w * 0.12) c = [50, 110, 40];                                     // boom
    else {
      c = brick.map((v) => v * shade * (0.92 + 0.16 * (((x * 7 + y * 13) % 17) / 17)));  // baksteen met korrel
      if (((x - 120) % 90 < 40) && ((y - 110) % 100 < 55)) c = [40, 55, 80];      // raam (donker glas)
    }
    put(x, y, c);
  }
  return { w, h, data };
}
const polys = {
  building: [[[0.1, 0.15], [1, 0.15], [1, 0.8], [0.1, 0.8]]],
  exclude: [[[0, 0], [1, 0], [1, 0.15], [0, 0.15]], [[0, 0.15], [0.12, 0.15], [0.12, 0.8], [0, 0.8]]],
  road: [[[0, 0.82], [1, 0.82], [1, 1], [0, 1]]],
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const r1 = facadeColor(scene(), polys);
ok(r1 && dist(r1.rgb, [150, 70, 52]) < 14, 'baksteen met ramen, lucht en boom: ' + JSON.stringify(r1 && r1.rgb));
ok(r1.hex === toHex(r1.rgb) && r1.spread < 15 && r1.px > 5000, 'spreiding en pixelaantal');
const r2 = facadeColor(scene({ shade: 0.75 }), polys);
ok(r2 && dist(r2.rgb, [150, 70, 52]) < 55 && r2.rgb[0] > r2.rgb[2] + 30, 'schaduw: nog steeds roodachtig baksteen');
const r3 = facadeColor(scene({ cast: [0.88, 1, 1.15] }), polys);
ok(r3.wb && dist(r3.rgb, [150, 70, 52]) < dist(facadeColor(scene({ cast: [0.88, 1, 1.15] }), { ...polys, road: [] }).rgb, [150, 70, 52]) + 1, 'de witbalans uit het asfalt corrigeert de kleurzweem (niet slechter)');
ok(facadeColor(scene(), { building: [[[0, 0], [0.02, 0], [0.02, 0.02]]], exclude: [], road: [] }) === null, 'te weinig pixels: geen resultaat');
ok(dist(facadeColor(scene({ brick: [225, 218, 200] }), polys).rgb, [225, 218, 200]) < 16, 'witte gevel blijft wit');
const bomen = scene(); for (let y = 100; y < 380; y++) for (let x = 90; x < 600; x++) if (((x >> 3) + (y >> 3)) % 4) { const o = (y * 640 + x) * 4; bomen.data[o] = 20; bomen.data[o + 1] = 38; bomen.data[o + 2] = 28; }
ok(facadeColor(bomen, polys) === null, 'een gevel die achter (donkere) bomen staat geeft geen kleur');
const grijzeLucht = scene({ brick: [200, 205, 215] });
ok(facadeColor(grijzeLucht, polys) === null, 'lichte, blauwachtige vlakken (overtrokken lucht) tellen niet als gevel');

// --- segmenten uit detecties ---
const b64 = (rings) => encodePolygonTile(rings).toString('base64');
const dets = [{ value: 'construction--structure--building', geometry: b64([[[0.1, 0.15], [0.5, 0.15], [0.5, 0.8], [0.1, 0.8]]]) }, { value: 'construction--structure--building', geometry: b64([[[0.55, 0.1], [0.95, 0.1], [0.95, 0.8], [0.55, 0.8]]]) },
  { value: 'nature--sky', geometry: b64([[[0, 0], [1, 0], [1, 0.1], [0, 0.1]]]) }, { value: 'construction--flat--road', geometry: b64([[[0, 0.85], [1, 0.85], [1, 1], [0, 1]]]) }, { value: 'human--person--individual', geometry: b64([[[0.2, 0.5], [0.25, 0.5], [0.25, 0.7], [0.2, 0.7]]]) }];
const s1 = segments(dets);
ok(s1.exclude.length >= 2 && s1.road.length === 1, 'segments: voertuigen, mensen en begroeiing vallen eruit, het asfalt is de referentie');
ok(segments([]).exclude.length === 0 && segments([{ value: 'x', geometry: '!!' }]).road.length === 0, 'geen of kapotte detecties: lege lijsten');

// --- beeldkeuze ---
const lat0 = 53.2194, lon0 = 6.5665, KLAT = 111320, KLON = KLAT * Math.cos(lat0 * Math.PI / 180);
const poly = [[lat0 - 10 / KLAT, lon0 - 10 / KLON], [lat0 - 10 / KLAT, lon0 + 10 / KLON], [lat0 + 10 / KLAT, lon0 + 10 / KLON], [lat0 + 10 / KLAT, lon0 - 10 / KLON], [lat0 - 10 / KLAT, lon0 - 10 / KLON]]; // 20 x 20 m
const F = facades(poly);
ok(F.edges.length === 4 && F.edges.every((e) => Math.abs(e.len - 20) < 0.3 && Math.abs(Math.hypot(e.nx, e.ny) - 1) < 1e-9), 'vier gevels van 20 m met een eenheidsnormaal');
ok(F.edges.every((e) => e.mx * e.nx + e.my * e.ny > 0), 'de normalen wijzen naar buiten');
const NOW = Date.UTC(2026, 11, 19);
const cam = (id, dxm, dym, compass, years = 1, seq = 's') => ({ id, lat: lat0 + dym / KLAT, lon: lon0 + dxm / KLON, compass, captured: NOW - years * 365.25 * 86400000, seq, R: levelRotation(compass), f: 0.74 });
const imgs = [cam('zuid', 0, -28, 0), cam('zuid-af', 0, -30, 90), cam('verweg', 0, -80, 0), cam('binnen', 0, -17, 0), cam('noord', 0, 28, 180, 2), cam('ver-zuid', 30, -30, 0, 0.5), cam('oost-van-binnenuit', 0, 0, 0)];
const c = candidates(poly, imgs, NOW), ids = c.map((x) => x.img.id);
ok(ids.includes('zuid') && ids.includes('noord') && ids.includes('binnen'), 'beelden op 20-30 m recht voor een gevel zijn kandidaat');
ok(!ids.includes('zuid-af') && !ids.includes('verweg') && !ids.includes('oost-van-binnenuit'), 'kijkt van het pand af, te ver of op het pand zelf: geen kandidaat');
ok(c.every((x) => x.d >= 5 && x.d <= 30 && Math.abs(x.delta) <= 35), 'afstand 5-35 m en hoek binnen 35 graden');
ok(Math.abs(c.find((x) => x.img.id === 'zuid').delta) < 1, 'de kijkrichting wijst op het gevelmidden');
const pk = pickImages(c, 3);
ok(pk.length >= 2 && pk.length <= 3 && pk.every((p, i) => pk.every((q, j) => i === j || Math.hypot(p.cx - q.cx, p.cy - q.cy) >= 8)), 'hoogstens 3 beelden, onderling 8 m uit elkaar');
ok(JSON.stringify(candidates(poly, imgs, NOW).map((x) => x.img.id)) === JSON.stringify(ids), 'deterministische volgorde');
ok(Math.abs(projectX(0) - 0.5) < 1e-9 && projectX(20) > 0.5 && projectX(-20) < 0.5, 'projectie: midden bij delta 0');

// --- het gevelvlak in het beeld (cameramodel) ---
const zuid = c.find((x) => x.img.id === 'zuid'), q = projectFacade(zuid, 640, 480, 10);
ok(q && q.length === 1 && q[0].length === 4, 'projectFacade: een vierhoek');
const qx = q[0].map((p) => p[0]), qy = q[0].map((p) => p[1]);
ok(Math.min(...qx) > 0 && Math.max(...qx) < 1 && Math.abs((Math.min(...qx) + Math.max(...qx)) / 2 - 0.5) < 0.02, 'recht voor de gevel: het vlak staat in het midden van het beeld');
ok(qy[0] > qy[3] && qy[3] < 0.35 && qy[0] < 0.5, 'onderrand onder de bovenrand, het vlak staat boven de horizon (bovenverdiepingen)');
const nr = c.find((x) => x.img.id === 'noord');
ok(projectFacade(nr, 480, 640, 10) !== null, 'ook een staand beeld');
ok(projectFacade({ ...zuid, cy: F.edges[0].my - 0.2, cx: 0 }, 640, 480, 10) === null, 'een camera vlak bij het vlak (fwd < 1): geen vlak');
const wide = projectFacade(c.find((x) => x.img.id === 'binnen'), 640, 480, 10);
ok(wide === null || Math.max(...wide[0].map((p) => p[0])) - Math.min(...wide[0].map((p) => p[0])) > Math.max(...qx) - Math.min(...qx), 'dichterbij is het vlak breder');

// --- pose uit Mapillary (computed_rotation) ---
const sampleImg = { id: '1002012697209471', thumb_1024_url: 'https://x/y.jpg', camera_type: 'perspective', computed_compass_angle: 110.88116265397, computed_rotation: [1.2405019031563, -1.3964554130078, 1.6332980351988], computed_geometry: { type: 'Point', coordinates: [6.5652660898557, 53.218687246547] }, camera_parameters: [0.76207245123542, 0.018749006162372, -0.045688997418486], captured_at: 1700000000000 };
const pi = parseImage(sampleImg);
const fwd = [0, 1, 2].map((j) => pi.R[2][j]), down = [0, 1, 2].map((j) => pi.R[1][j]);
ok(Math.abs(((Math.atan2(fwd[0], fwd[1]) * 180) / Math.PI + 360) % 360 - 110.88) < 0.1 && down[2] < -0.9, 'computed_rotation: de optische as wijst naar de herberekende kompashoek, omlaag is -z');
ok(parseImage({ ...sampleImg, camera_type: 'fisheye' }) === null && parseImage({ ...sampleImg, computed_rotation: null }) === null, 'zonder herberekende pose of met een niet-perspectiefcamera: geen beeld');
const R0 = rodrigues([0, 0, 0]);
ok(R0[0][0] === 1 && R0[1][1] === 1 && R0[2][2] === 1, 'rodrigues: nul is de eenheidsmatrix');
const tilted = { ...zuid, img: { ...zuid.img, R: (() => { const a = (20 * Math.PI) / 180, L = levelRotation(0); const Rx = [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]]; return Rx.map((r) => [0, 1, 2].map((j) => r[0] * L[0][j] + r[1] * L[1][j] + r[2] * L[2][j])); })() } };
const qt = projectFacade(tilted, 640, 480, 10);
ok(qt === null || qt[0][0][1] > q[0][0][1] + 0.1 || qt[0][0][1] < q[0][0][1] - 0.1, 'een gekantelde camera schuift het vlak in het beeld');

// --- samenvoegen en data ---
const ag = aggregate([[150, 70, 52], [152, 72, 50], [140, 60, 45]]);
ok(ag.n === 3 && ag.rgb[0] === 150 && ag.hex === (150 << 16 | 70 << 8 | 50) && ag.spread <= 10, 'aggregate: mediaan en spreiding');
ok(aggregate([]) === null, 'aggregate: niets is null');
const [rx, ry] = wgsToRd(lat0, lon0);
const tbl = packGevel([{ rx, ry, hex: 0x964634, n: 3, spread: 4.2 }, { rx: rx + 300, ry, hex: 0xe1dac8, n: 1, spread: 9 }]);
const gi = buildGevelIndex(tbl);
const [wx, wy] = rdToWorld(rx, ry);
const rec = streetViewWall(gi, wx + 2, wy - 1);
ok(rec && rec.hex === 0x964634 && rec.n === 3 && rec.rgb[0] === 0x96, 'het pand binnen 6 m vindt zijn kleur');
ok(streetViewWall(gi, wx + 300, wy) === null, 'betrouwbaarheid 1 telt niet (minimaal 2)');
ok(streetViewWall(gi, wx + 100, wy) === null && streetViewWall(null, 0, 0) === null, 'ver weg of zonder data: niets');
const nw = (rgb) => ({ k: rgb[0] > 140 ? 'baksteen-rood' : 'pleister-wit', hex: 0 });
ok(applyStreetViewWall({ wall: 'x', wallSrc: 'stijl' }, rec, nw).wallSrc === 'straatbeeld' && applyStreetViewWall({ wall: 'x', wallSrc: 'stijl' }, rec, nw).wall === 'baksteen-rood', 'straatbeeld gaat voor de schatting');
ok(applyStreetViewWall({ wall: 'x', wallSrc: 'landmark', wallHex: 5 }, rec, nw).wallHex === 5, 'de handmatige override van de landmarks gaat voor straatbeeld');
ok(applyStreetViewWall({ wall: 'x', wallSrc: 'osm-kleur' }, rec, nw).wallSrc === 'straatbeeld', 'straatbeeld gaat ook voor de OSM-kleur');

// --- laden ---
const realFetch = globalThis.fetch;
const hadLoc = 'location' in globalThis;
const prevLoc = globalThis.location;
try {
  globalThis.fetch = async () => new Response(zlib.gzipSync(Buffer.from(JSON.stringify(tbl))), { status: 200 });
  const lg = await loadGevelkleuren('http://x/');
  globalThis.fetch = async () => new Response('', { status: 404 });
  const lg2 = await loadGevelkleuren('http://x/');
  ok(lg && lg.n === 2 && lg2 === null, 'loadGevelkleuren: laadt het .json.gz, geen bestand geeft null');

  // Node zonder location en zonder base: geen fetch-aanroep
  delete globalThis.location;
  let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response('', { status: 404 }); };
  const lgNode = await loadGevelkleuren();
  ok(lgNode === null && calls === 0, 'loadGevelkleuren: in Node zonder location geen fetch-aanroep');

  // Worker-context (/js/geoworker.js): lost op tegen app-root (game/), niet /js/
  globalThis.location = { href: 'http://127.0.0.1:8000/gde/js/geoworker.js' };
  const seenUrls = [];
  globalThis.fetch = async (u) => { seenUrls.push(String(u)); return new Response(zlib.gzipSync(Buffer.from(JSON.stringify(tbl))), { status: 200 }); };
  const lgWorker = await loadGevelkleuren();
  const expectedUrl = new URL('../game/data/gevelkleuren_straatbeeld.json.gz', import.meta.url).href;
  ok(lgWorker && lgWorker.n === 2 && seenUrls.length === 1 && seenUrls[0] === expectedUrl && !seenUrls[0].includes('/js/'),
    'loadGevelkleuren: worker-context laadt vanaf app-root, niet /js/ (' + JSON.stringify(seenUrls) + ')');
} finally {
  globalThis.fetch = realFetch;
  if (hadLoc) globalThis.location = prevLoc; else delete globalThis.location;
}

// --- contactblad ---
const png = contactSheet([{ img: scene(), colours: [[150, 70, 52]], final: [150, 70, 52] }]);
ok(png.subarray(1, 4).toString() === 'PNG' && png.length > 500, 'het contactblad is een PNG');

// --- afgeleid bestand (als aanwezig) ---
const gf = path.join(ROOT, 'game/data/gevelkleuren_straatbeeld.json.gz');
if (fs.existsSync(gf)) {
  const raw = fs.readFileSync(gf), txt = zlib.gunzipSync(raw).toString('utf8'), d = JSON.parse(txt);
  ok(d.v === 1 && d.n === d.x.length && d.n === d.y.length && d.n === d.c.length && d.n === d.k.length && d.n === d.s.length, 'gevelkleuren: kolommen even lang');
  ok(d.c.every((v) => v >= 0 && v <= 0xffffff) && d.k.every((v) => v >= 1 && v <= 5), 'gevelkleuren: kleuren en aantallen in bereik');
  ok(!/MLY\||access_token|creator|username/.test(txt) && raw.length < 600 * 1024, 'gevelkleuren: geen token, geen bijdragers, klein (' + raw.length + ' B)');
}
console.log(`mapillary_gevel_test: ${n}/${n} ok`);
