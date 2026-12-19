// Test: grondkleur uit de luchtfoto (#1168). De compacte codering (game/js/groundcolor.js), het venster (bakedao.js, kanalen g, b, a),
// en de afleiding in de wereldbouw (scripts/world/groundcolor_bake.mjs) op een kunstmatige tegel en foto: maskers (gebouw, weg,
// water), schaduw en wolk eruit, klasse uit de landbedekking en uit de kleur, zomer, palet, de BLOB in de tegel, determinisme.
// Geen netwerk, geen echte foto, geen opslag.
import * as G from '../game/js/gdt.js';
import { AO_N, AoWindow } from '../game/js/bakedao.js';
import { GC_NAME, GC_NONE, GC_CLASS, GC_MAX_PALETTE, GC_MAX_BYTES, encodeGroundColor, decodeGroundColor, groundColorRgb } from '../game/js/groundcolor.js';
import { deriveGroundColor, quantize, withBlobSection, classFromColor, summerColor, deriveKey, fillPolygon, bgtClass, fenceRows, rebuildBlob } from './world/groundcolor_bake.mjs';

let fails = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fails++; console.log('FAIL ' + m); } };

// 1) codering: heen en terug, grenzen
const pal = [[90, 120, 60, GC_CLASS.grassland], [140, 110, 80, GC_CLASS.arable]];
const cells = new Uint8Array(AO_N * AO_N).fill(GC_NONE);
for (let k = 0; k < cells.length; k += 3) cells[k] = k % 2;
const enc = encodeGroundColor(pal, cells);
ok(enc.length <= GC_MAX_BYTES, `BLOB ${enc.length} B boven de grens ${GC_MAX_BYTES}`);
ok(GC_MAX_BYTES <= 16 * 1024, `de grens per tegel (${GC_MAX_BYTES} B ruw) blijft onder 16 kB`);
const dec = decodeGroundColor(enc);
ok(dec && dec.palette.length === 2 && dec.palette[1][3] === GC_CLASS.arable && dec.cells.every((v, k) => v === cells[k]), 'heen en terug');
ok(decodeGroundColor(new Uint8Array([9, 0])) === null, 'een onbekende versie wordt overgeslagen');
ok(decodeGroundColor(enc.subarray(0, enc.length - 1)) === null, 'een verkeerde lengte wordt overgeslagen');
let threw = false;
try { encodeGroundColor(new Array(GC_MAX_PALETTE + 1).fill([1, 1, 1, 1]), cells); } catch { threw = true; }
ok(threw, 'meer dan GC_MAX_PALETTE kleuren wordt geweigerd');

// 2) kleur voor het venster: nooit zwart waar kleur is, lege cellen groeien vol vanaf de buren, water blijft leeg
const rgb = groundColorRgb(enc);
ok(rgb[0] === 90 && rgb[1] === 120 && rgb[2] === 60, 'cel 0 heeft de paletkleur');
ok(rgb[3] > 0 && rgb[4] > 0, 'een lege cel naast een gekleurde cel krijgt de kleur van zijn buren');
const onlyWater = encodeGroundColor([[30, 40, 50, GC_CLASS.water]], new Uint8Array(AO_N * AO_N).fill(0));
ok(groundColorRgb(onlyWater).every((v) => v === 0), 'water krijgt geen grondkleur');

// 3) het venster: kleur in g, b, a naast het licht in r; erin en eruit
const W = new AoWindow();
const ao = new Uint8Array(AO_N * AO_N).fill(200);
W.add(2, -1, ao); W.addColor(2, -1, rgb);
const [ox, oy] = G.tileOrigin(2, -1);
const c0 = W.colorAt(ox + 4, oy + 4);
ok(c0 && c0[0] === 90 && c0[1] === 120 && c0[2] === 60, 'colorAt geeft de kleur van de cel: ' + c0);
ok(Math.abs(W.sample(ox + 4, oy + 4) - 200 / 255) < 1e-6, 'het licht blijft in kanaal r');
ok(W.colorCount === 1 && W.removeColor(2, -1) && W.colorAt(ox + 4, oy + 4) === null && W.colorCount === 0, 'kleur eruit');
ok(Math.abs(W.sample(ox + 4, oy + 4) - 200 / 255) < 1e-6, 'het licht blijft staan als de kleur weggaat');

// 4) kleur en klasse
ok(classFromColor(90, 125, 60) === GC_CLASS.grassland, 'groen is grasland');
ok(classFromColor(40, 60, 35) === GC_CLASS.forest, 'donkergroen is bos');
ok(classFromColor(200, 180, 140) === GC_CLASS.sand, 'licht geelbruin is zand');
ok(classFromColor(60, 45, 35) === GC_CLASS.peat, 'donkerbruin is veen');
ok(classFromColor(150, 115, 85) === GC_CLASS.arable, 'bruin is akker');
ok(classFromColor(150, 150, 152) === GC_CLASS.paved, 'lichtgrijs is verharding');
ok(summerColor([245, 245, 245], GC_CLASS.grassland) === null, 'bijna wit op grasland is een wolk, geen sneeuw');
const sg = summerColor([120, 110, 90], GC_CLASS.grassland);
ok(sg[1] > sg[0] && sg[1] > sg[2], 'grauw grasland wordt zomers groen: ' + sg.map(Math.round));
ok(summerColor([150, 115, 85], GC_CLASS.arable).join() === '150,115,85', 'een kale akker blijft zoals hij is');

// 5) afleiding op een kunstmatige tegel: links gras (groen), rechts akker (bruin), een gebouw, een weg, een plas, schaduw, een wolk
const i = 0, j = 0, [tx, ty] = G.tileOrigin(i, j), N = 1000;
const photo = { n: N, res: 1, rgb: new Uint8Array(N * N * 3) };
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const o = (y * N + x) * 3;
  let c = x < 500 ? [80, 130, 60] : [150, 112, 80];
  if (x >= 100 && x < 140 && y >= 100 && y < 140) c = [200, 60, 50];        // rood dak (onder een gebouw)
  if (y >= 600 && y < 606) c = [60, 60, 62];                                // asfalt (onder een weg)
  if ((x * 7 + y * 13) % 10 === 0) c = [15, 15, 15];                        // schaduw
  if (x >= 800 && x < 816 && y >= 200 && y < 216) c = [250, 250, 250];      // wolk of schittering
  if (x >= 900 && y >= 900) c = [255, 255, 255];                            // geen foto (buiten Nederland)
  photo.rgb.set(c, o);
}
const sq = (x0, y0, x1, y1) => [[tx + x0, ty + y0], [tx + x1, ty + y0], [tx + x1, ty + y1], [tx + x0, ty + y1]];
const tile = { i, j, sections: [
  { type: G.SECTION.BUILDINGS, rows: [{ pts: sq(100, 100, 140, 140), h: 9 }] },
  { type: G.SECTION.ROADS, rows: [{ pts: [[tx, ty + 603], [tx + 1000, ty + 603]], width: 5 }] },
  { type: G.SECTION.WATER, rows: [{ pts: sq(300, 300, 340, 340), kind: 'sloot' }] },
  { type: G.SECTION.PARCELS, rows: [{ pts: sq(500, 0, 900, 900), use: 'akker' }] },
] };
const d = deriveGroundColor(tile, photo);
const at = (x, y) => d.cells[Math.floor(y / 8) * AO_N + Math.floor(x / 8)];
const colorOf = (x, y) => d.palette[at(x, y)];
ok(d.palette.length <= GC_MAX_PALETTE, 'palet binnen de grens');
const g1 = colorOf(50, 50), a1 = colorOf(700, 50);
ok(g1 && g1[3] === GC_CLASS.grassland && Math.abs(g1[1] - 130) < 8 && Math.abs(g1[0] - 80) < 8, 'gras links: ' + g1);
ok(a1 && a1[3] === GC_CLASS.arable && Math.abs(a1[0] - 150) < 8, 'akker rechts uit het perceel: ' + a1);
ok(at(120, 120) === GC_NONE, 'onder het gebouw geen kleur (geen rood dak in de grond)');
ok(at(320, 320) === GC_NONE, 'in het water geen kleur');
ok(colorOf(50, 603) && colorOf(50, 603)[1] > 100, 'de weg kleurt de berm niet grijs: ' + colorOf(50, 603));
ok(at(808, 208) === GC_NONE || colorOf(808, 208)[0] < 200, 'een wolk kleurt de grond niet wit');
ok(at(950, 950) === GC_NONE, 'zonder foto geen kleur');
ok(d.stats.noPhoto > 0 && d.stats.colored > 10000, `tellingen: ${JSON.stringify({ c: d.stats.colored, np: d.stats.noPhoto })}`);
const d2 = deriveGroundColor(tile, photo);
ok(encodeGroundColor(d2.palette, d2.cells).join() === encodeGroundColor(d.palette, d.cells).join(), 'deterministisch: dezelfde invoer geeft dezelfde bytes');
ok(deriveKey(tile, new Uint8Array([1, 2])) === deriveKey(tile, new Uint8Array([1, 2])) && deriveKey(tile, new Uint8Array([1, 2])) !== deriveKey(tile, new Uint8Array([1, 3])), 'de cachesleutel volgt de foto');

// 5b) BGT-vlakken (bulkdownload) gaan boven OSM: een stuk bouwland in het grasland links, een trottoir als verhard
const dB = deriveGroundColor(tile, photo, { bgt: { begroeidterreindeel: [{ v: 'bouwland', p: [sq(0, 0, 200, 80)] }], ondersteunendwegdeel: [{ v: 'gesloten verharding', p: [sq(0, 400, 200, 416)] }] } });
const atB = (x, y) => dB.palette[dB.cells[Math.floor(y / 8) * AO_N + Math.floor(x / 8)]];
ok(atB(50, 40)[3] === GC_CLASS.arable && atB(50, 200)[3] === GC_CLASS.grassland, 'BGT-bouwland wint van de kleur, de rest blijft grasland');
ok(atB(50, 408)[3] === GC_CLASS.paved, 'BGT-trottoir is verhard');
ok(bgtClass('begroeidterreindeel', { v: 'loofbos' }) === GC_CLASS.forest && bgtClass('onbegroeidterreindeel', { v: 'zand' }) === GC_CLASS.sand && bgtClass('wegdeel', { v: 'groenvoorziening' }) === GC_CLASS.grassland && bgtClass('waterdeel', { v: null }) === 0, 'bgtClass');
ok(deriveKey(tile, new Uint8Array([1]), new Uint8Array([5])) !== deriveKey(tile, new Uint8Array([1])), 'de cachesleutel volgt de BGT');

// 6) palet: nooit meer dan de grens, elke cel met kleur krijgt een index
const many = Array.from({ length: 2000 }, (_, k) => [k % 255, (k * 7) % 255, (k * 13) % 255]);
const q = quantize(many, new Uint8Array(2000).fill(GC_CLASS.grassland), 16);
ok(q.palette.length <= 16 && q.cells.every((v) => v < q.palette.length), 'quantize houdt zich aan de grens');

// 7) de BLOB in een echte tegel: andere secties blijven byte-gelijk, vervangen werkt, de lezer ziet hem
const blob = G.encodeBlob({ i: 3, j: -2, flags: 1, sections: [
  { type: G.SECTION.GREEN, rows: [{ gid: 1, pts: [[1, 2], [3, 4], [5, 7]], kind: 'grass' }] },
  { type: G.SECTION.BLOB, name: 'ao1', bytes: new Uint8Array(AO_N * AO_N).fill(250) },
] });
const b1 = withBlobSection(blob, GC_NAME, enc);
const r1 = G.decodeBlob(b1);
const gk = r1.sections.find((s) => s.type === G.SECTION.BLOB && s.name === GC_NAME);
const ao1 = r1.sections.find((s) => s.type === G.SECTION.BLOB && s.name === 'ao1');
ok(gk && gk.bytes.join() === enc.join(), 'de grondkleur staat in de tegel');
ok(ao1 && ao1.bytes.length === AO_N * AO_N && r1.sections.find((s) => s.type === G.SECTION.GREEN).rows[0].kind === 'grass', 'de andere secties zijn er nog');
const b2 = withBlobSection(b1, GC_NAME, onlyWater);
const r2 = G.decodeBlob(b2);
ok(r2.sections.filter((s) => s.name === GC_NAME).length === 1 && r2.sections.find((s) => s.name === GC_NAME).bytes.join() === onlyWater.join(), 'nogmaals: vervangen, niet verdubbeld');
ok(withBlobSection(b1, GC_NAME, null).length < b1.length && !G.decodeBlob(withBlobSection(b1, GC_NAME, null)).sections.some((s) => s.name === GC_NAME), 'weghalen kan');
ok(r1.i === 3 && r1.j === -2 && r1.flags === 1, 'kop van de tegel ongewijzigd');

// 7b) hekken uit de BGT: een nieuwe FURNITURE-sectie komt erbij, alleen 'hek' als lijn, in de tegel van zijn midden, niet dubbel met OSM
const [fx, fy] = G.tileOrigin(3, -2);
const fk = G.tileKey(3, -2), keyOf = (x, y) => G.tileKey(G.tileIndexX(x), G.tileIndexY(y));
const hek = (pts, f = 'hek', g = 'l') => ({ f, g, p: [pts] });
const fr = fenceRows([hek([[fx + 10, fy + 10], [fx + 30, fy + 10]]), hek([[fx + 10, fy + 50], [fx + 12, fy + 50]]), hek([[fx + 10, fy + 60], [fx + 40, fy + 60]], 'muur'),
  hek([[fx - 30, fy + 70], [fx - 10, fy + 70]]), hek([[fx + 10, fy + 90], [fx + 40, fy + 90]])], keyOf, fk, [[[fx, fy + 91], [fx + 50, fy + 91]]]);
ok(fr.length === 1 && fr[0].k === 'fence' && fr[0].bgt === 1 && fr[0].pts[0][1] === fy + 10, 'fenceRows: alleen het lange hek in deze tegel, niet bij een OSM-hek: ' + JSON.stringify(fr));
const b3 = rebuildBlob(blob, { tables: new Map([[G.SECTION.FURNITURE, fr]]) });
const r3 = G.decodeBlob(b3).sections.find((s) => s.type === G.SECTION.FURNITURE);
ok(r3 && r3.rows.length === 1 && r3.rows[0].k === 'fence' && Math.abs(r3.rows[0].pts[1][0] - (fx + 30)) < 0.2, 'een nieuwe tabel komt in de tegel');

// 8) maskers: een polygoon vult precies de cellen waarvan het middelpunt erin ligt
const grid = new Uint8Array(100);
fillPolygon(grid, 10, 10, 1, 0, 0, [[2, 2], [5, 2], [5, 4], [2, 4]], 1);
ok(grid.reduce((a, v) => a + v, 0) === 6, 'fillPolygon: 3 x 2 cellen');

if (fails) { console.log(`groundcolor_test: ${fails} van ${n} fout`); process.exit(1); }
console.log(`groundcolor_test: ${n} ok`);
