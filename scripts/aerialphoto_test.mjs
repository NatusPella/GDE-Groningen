// Test: de luchtfoto-lezer van de wereldbouw (scripts/world/aerialphoto.mjs, scripts/lib/jpeg_baseline.mjs; #1168).
// Geen netwerk en geen echte foto: een kleine JPEG wordt hier gemaakt (alleen DC, vlakke blokken) en via een tijdelijke cache gelezen.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { decodeJpeg } from './lib/jpeg_baseline.mjs';
import { aerialPixels, polygonMedianRgb, tileRdBbox, getMapUrl, aerialPath, GRID } from './world/aerialphoto.mjs';

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } };

// Een baseline-JPEG met vlakke 8x8-blokken: per blok Y, Cb, Cr; kwantisatie 1, DC-codes van 4 bits, AC alleen EOB ('0').
function flatJpeg(blocksX, blocksY, ycc, restart = 0) {
  const out = [0xff, 0xd8];
  const seg = (m, body) => { out.push(0xff, m, (body.length + 2) >> 8, (body.length + 2) & 255, ...body); };
  seg(0xdb, [0, ...new Array(64).fill(1)]);
  const W = blocksX * 8, H = blocksY * 8;
  seg(0xc0, [8, H >> 8, H & 255, W >> 8, W & 255, 3, 1, 0x11, 0, 2, 0x11, 0, 3, 0x11, 0]);
  const dcCounts = new Array(16).fill(0); dcCounts[3] = 12;
  seg(0xc4, [0x00, ...dcCounts, ...Array.from({ length: 12 }, (_, k) => k)]);
  const acCounts = new Array(16).fill(0); acCounts[0] = 1;
  seg(0xc4, [0x10, ...acCounts, 0x00]);
  if (restart) seg(0xdd, [restart >> 8, restart & 255]);
  seg(0xda, [3, 1, 0x00, 2, 0x00, 3, 0x00, 0, 63, 0]);
  let acc = 0, n = 0;
  const data = [];
  const put = (v, len) => { for (let k = len - 1; k >= 0; k--) { acc = (acc << 1) | ((v >> k) & 1); n++; if (n === 8) { data.push(acc); if (acc === 0xff) data.push(0); acc = 0; n = 0; } } };
  const flush = () => { if (n) { put(0xff, 8 - n); } };
  let pred = [0, 0, 0], mcu = 0, rst = 0;
  for (let by = 0; by < blocksY; by++) for (let bx = 0; bx < blocksX; bx++) {
    if (restart && mcu > 0 && mcu % restart === 0) { flush(); data.push(0xff, 0xd0 + (rst++ % 8)); pred = [0, 0, 0]; }
    mcu++;
    for (let c = 0; c < 3; c++) {
      const dc = (ycc[by * blocksX + bx][c] - 128) * 8, diff = dc - pred[c];
      pred[c] = dc;
      const a = Math.abs(diff), cat = a === 0 ? 0 : Math.floor(Math.log2(a)) + 1;
      put(cat, 4);
      if (cat) put(diff > 0 ? diff : diff + (1 << cat) - 1, cat);
      put(0, 1); // EOB
    }
  }
  flush();
  out.push(...data, 0xff, 0xd9);
  return new Uint8Array(out);
}
const toRgb = ([Y, cb, cr]) => [Y + 1.402 * (cr - 128), Y - 0.344136 * (cb - 128) - 0.714136 * (cr - 128), Y + 1.772 * (cb - 128)].map((v) => Math.max(0, Math.min(255, Math.round(v))));

// 1) decoder: vier vlakke blokken, met en zonder restart-markers
const ycc = [[120, 100, 150], [200, 128, 128], [60, 160, 90], [140, 110, 140]];
for (const rs of [0, 1]) {
  const im = decodeJpeg(flatJpeg(2, 2, ycc, rs));
  ok(im.width === 16 && im.height === 16, `maat ${im.width}x${im.height}`);
  for (let b = 0; b < 4; b++) {
    const px = (b % 2) * 8 + 3, py = Math.floor(b / 2) * 8 + 5, o = (py * 16 + px) * 3;
    const expected = toRgb(ycc[b]), got = [im.rgb[o], im.rgb[o + 1], im.rgb[o + 2]];
    ok(expected.every((v, k) => Math.abs(v - got[k]) <= 1), `restart ${rs} blok ${b}: ${got} != ${expected}`);
  }
}
let refused = false;
try { const b = flatJpeg(1, 1, [[128, 128, 128]]); b[b.indexOf(0xc0, 2)] = 0xc2; decodeJpeg(b); } catch (e) { refused = /baseline/.test(e.message); }
ok(refused, 'een progressieve JPEG wordt geweigerd met een duidelijke fout');

// 2) tegelindeling: sleutel 234_581 is RD 234-235 km x 581-582 km, noord boven
ok(JSON.stringify(tileRdBbox('234_581')) === JSON.stringify([234000, 581000, 235000, 582000]), 'RD-bbox van 234_581: ' + tileRdBbox('234_581'));
const url = getMapUrl('236_579', { res: 2 });
ok(/BBOX=236000%2C579000%2C237000%2C580000/.test(url) && /WIDTH=500/.test(url) && /CRS=EPSG%3A28992/.test(url), 'GetMap-URL: ' + url);
ok(!/[?&](email|user|token)=/i.test(url), 'geen spelergegevens in de URL');

// 3) aerialPixels en polygonMedianRgb uit een tijdelijke cache (16 px over 1 km: 62,5 m per pixel)
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gde-aerial-'));
try {
  const opts = { dir, layer: 'test', res: 62.5 };
  const f = aerialPath('234_581', opts);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, flatJpeg(2, 2, ycc));
  const P = aerialPixels([330, 75, 1330, 1075], opts);
  ok(P.w === 16 && P.h === 16, `pixels ${P.w}x${P.h}`);
  ok(P.valid.every((v) => v === 1), 'alle pixels in de tegel zijn geldig');
  const Q = aerialPixels([-670, 75, 330, 1075], opts);
  ok(Q.valid.every((v) => v === 0), 'een tegel zonder foto geeft geen geldige pixels');
  const m = polygonMedianRgb([[330, 1075], [830, 1075], [830, 575], [330, 575]], opts); // het blok linksonder (zuid = grotere y)
  const expected = toRgb(ycc[2]);
  ok(m && m.rgb.every((v, k) => Math.abs(v - expected[k]) <= 1), `mediaan linksonder ${m && m.rgb} != ${expected}`);
  ok(polygonMedianRgb([[-600, 100], [-500, 100], [-500, 200]], opts) === null, 'geen foto: geen mediaan');
} finally { fs.rmSync(dir, { recursive: true, force: true }); }

// the copy of the grid in aerialphoto.mjs is that of the game, as long as the game is there (#1919)
if (fs.existsSync(new URL('../game/js/gdt.js', import.meta.url))) {
  const gdt = await import('../game/js/gdt.js'), rd = await import('../game/js/rdnew.js');
  ok(GRID.TILE_M === gdt.TILE_M && GRID.RD_ORIGIN_X === rd.RD_ORIGIN_X && GRID.RD_ORIGIN_Y === rd.RD_ORIGIN_Y, 'tile size and origin as in the game');
  for (const [x, y] of [[0, 0], [-670.5, 75], [12345.6, -9876.5]]) {
    const i = GRID.tileIndexX(x), j = GRID.tileIndexY(y);
    ok(i === gdt.tileIndexX(x) && j === gdt.tileIndexY(y) && GRID.tileKey(i, j) === gdt.tileKey(i, j), `tile of ${x},${y}`);
    ok(String(GRID.tileOrigin(i, j)) === String(gdt.tileOrigin(i, j)) && String(GRID.tileFromKey(gdt.tileKey(i, j))) === String([i, j]), `origin and key of ${x},${y}`);
  }
}

if (fails) { console.log(`aerialphoto_test: ${fails} fout(en)`); process.exit(1); }
console.log('aerialphoto_test: ALLES OK');
