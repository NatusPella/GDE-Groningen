// Gebakken licht per tegel (#1319): de bak, het venster in het spel en de bedrading (wereldbouw, tegelstroom, grondshader).
//   node scripts/bakedao_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bakeAoGrid, AoWindow, AO_N, AO_OPEN, AO_MIN, AO_CELL, AO_NAME } from '../game/js/bakedao.js';
import { tileOrigin } from '../game/js/gdt.js';
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };

const [ox, oy] = tileOrigin(3, -2);
const sq = (x, y, w, d, h) => ({ pts: [[x, y], [x + w, y], [x + w, y + d], [x, y + d]], h });
ok(bakeAoGrid([], 3, -2) === null && bakeAoGrid(null, 3, -2) === null, 'geen gebouwen: niets bakken');
const A = bakeAoGrid([sq(ox + 400, oy + 400, 40, 40, 12)], 3, -2);
ok(A && A.length === AO_N * AO_N, 'raster van 125 x 125');
const cell = (g, x, y) => g[Math.floor((y - oy) / AO_CELL) * AO_N + Math.floor((x - ox) / AO_CELL)];
ok(cell(A, ox + 420, oy + 420) === AO_OPEN, 'onder het dak: open (niet te zien)');
ok(cell(A, ox + 395, oy + 420) < 250, 'vlak naast de gevel: donker');
ok(cell(A, ox + 395, oy + 420) >= Math.round(AO_MIN * 255), 'nooit donkerder dan het minimum');
ok(cell(A, ox + 395, oy + 420) < cell(A, ox + 380, oy + 420) && cell(A, ox + 380, oy + 420) <= cell(A, ox + 360, oy + 420), 'verder van de gevel wordt het lichter');
ok(cell(A, ox + 100, oy + 100) === AO_OPEN, 'ver weg: open');
const low = bakeAoGrid([sq(ox + 400, oy + 400, 40, 40, 3)], 3, -2), tall = bakeAoGrid([sq(ox + 400, oy + 400, 40, 40, 30)], 3, -2);
ok(cell(tall, ox + 395, oy + 420) < cell(low, ox + 395, oy + 420), 'een hoger gebouw geeft meer schaduw');
const canyon = bakeAoGrid([sq(ox + 380, oy + 400, 20, 60, 12), sq(ox + 412, oy + 400, 20, 60, 12)], 3, -2);
ok(cell(canyon, ox + 406, oy + 430) < cell(A, ox + 395, oy + 420), 'een nauwe straat tussen twee gevels is donkerder dan naast een');
ok(Buffer.compare(Buffer.from(bakeAoGrid([sq(ox + 400, oy + 400, 40, 40, 12)], 3, -2)), Buffer.from(A)) === 0, 'deterministisch');
// een gebouw net buiten de tegel schaduwt de rand
const edge = bakeAoGrid([sq(ox - 20, oy + 500, 18, 40, 15)], 3, -2);
ok(edge && cell(edge, ox + 3, oy + 520) < 250, 'een buurgebouw schaduwt de tegelrand');
// venster
const W = new AoWindow();
let calls = 0; W.onChange = () => calls++;
ok(W.add(3, -2, A) && calls === 1 && W.count === 1, 'tegel erin');
ok(Math.abs(W.sample(ox + 395.5, oy + 420) - cell(A, ox + 395, oy + 420) / 255) < 0.05, 'het venster geeft dezelfde waarde als de bak');
ok(W.sample(ox + 100, oy + 100) === 1 && W.sample(ox + 5000, oy) === 1, 'open en niet-geladen is 1');
ok(W.remove(3, -2) && W.sample(ox + 395.5, oy + 420) === 1 && W.count === 0 && !W.remove(3, -2), 'tegel eruit: weer open');
ok(!W.add(0, 0, new Uint8Array(5)), 'een kapot raster wordt geweigerd');
// wrap: tegels die 4 tegels uit elkaar liggen delen hun cellen niet tegelijk (venster 4096 m = 4,096 tegels)
const A2 = new Uint8Array(AO_N * AO_N).fill(100);
W.add(0, 0, A2); W.add(1, 0, new Uint8Array(AO_N * AO_N).fill(200));
ok(Math.abs(W.sample(330 + 500, 75 + 500) - 100 / 255) < 1e-6 && Math.abs(W.sample(330 + 1500, 75 + 500) - 200 / 255) < 1e-6, 'naast elkaar blijven ze apart');
W.add(-1, -1, A2); ok(W.sample(330 - 500, 75 - 500) < 0.5, 'negatieve tegels werken');
// bedrading
const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
ok(/AO_NAME/.test(rd('scripts/world/pack_tiles.mjs')) && /GDE_BAKE_AO/.test(rd('scripts/world/pack_tiles.mjs')), 'de wereldbouw bakt achter GDE_BAKE_AO');
const tw = rd('game/js/tileworld.js');
ok(/s\.name === AO_NAME/.test(tw) && /aoWindow\.remove/.test(tw), 'de tegelstroom laadt en laat los');
const tr = rd('game/js/terrain3d.js');
ok(/uAoTex/.test(tr) && /aoWindow/.test(tr), 'de grondshader gebruikt het venster');
ok(AO_NAME === 'ao1', 'naam');
console.log(`bakedao_test: ${n} ok`);
