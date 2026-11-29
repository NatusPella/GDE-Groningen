// Test van de voetbalvelden (29-11): de indeling van een veld, de kleinste omhullende rechthoek, de samengevoegde geometrie en de LOD.
// Gedrag, geen bronregex: de uitkomsten van de pure modules (voetbalveldgeo.js, voetbalveldmesh.js) en het aanvullingsbestand game/voetbalvelden.json.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { veldIndeling, veldMaten, veldSoort, naarWereld, veldHoeken, maaiStrepen, lodVan, VELD_LOD } from '../game/js/voetbalveldgeo.js';
import { bouwVeldLagen } from '../game/js/voetbalveldmesh.js';
import { pitchPlacement } from '../game/js/voetbalparken.js';
import { minRect } from './world/build_voetbalvelden.mjs';

let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };

t('een volwassen veld heeft de officiële indeling: 16,5 m strafschopgebied, 5,5 m doelgebied, 9,15 m cirkel, doel 7,32 x 2,44', () => {
  const m = veldMaten(105, 68);
  assert.equal(m.soort, 'senior');
  assert.ok(Math.abs(m.strafD - 16.5) < 1e-9 && Math.abs(m.doelD - 5.5) < 1e-9 && Math.abs(m.cirkel - 9.15) < 1e-9);
  assert.ok(Math.abs(m.strafB - 40.3) < 0.01 && Math.abs(m.doelB - 18.3) < 0.01);
  assert.deepEqual(m.doel, { b: 7.32, h: 2.44 });
});
t('twee doelen op de uiteinden van de lengteas, vier hoekvlaggen, een middenlijn, een middencirkel en twee strafstippen', () => {
  const v = veldIndeling(100, 64);
  assert.deepEqual(v.doelen.map((d) => d.u), [-50, 50]);
  assert.deepEqual(v.doelen.map((d) => d.richting), [-1, 1]);
  assert.equal(v.vlaggen.length, 4);
  assert.ok(v.lijnen.some((s) => s[0] === 0 && s[2] === 0 && s[1] === -32 && s[3] === 32), 'middenlijn');
  assert.equal(v.stippen.length, 3);                               // aftrapstip en twee strafschopstippen
  assert.ok(v.lijnen.length >= 40);
});
t('alle lijnen liggen binnen het veld, voor elke maat van minivelden tot stadionformaat', () => {
  for (const [L, B] of [[18, 10], [25, 15], [40, 25], [60, 40], [75, 50], [90, 55], [100, 64], [105, 68], [120, 80]]) {
    const v = veldIndeling(L, B);
    for (const s of v.lijnen) { assert.ok(Math.abs(s[0]) <= L / 2 + 1e-6 && Math.abs(s[2]) <= L / 2 + 1e-6 && Math.abs(s[1]) <= B / 2 + 1e-6 && Math.abs(s[3]) <= B / 2 + 1e-6, `${L}x${B}`); }
    const m = v.maten;
    assert.ok(m.strafD < L / 2 && m.strafB < B, `${L}x${B}: strafschopgebied past in het veld`);
    assert.ok(m.cirkel * 2 < B, `${L}x${B}: de middencirkel past`);
  }
});
t('kleinere velden krijgen kleinere doelen en geen wisselbanken bij minivelden', () => {
  assert.equal(veldSoort(105), 'senior'); assert.equal(veldSoort(60), 'jeugd'); assert.equal(veldSoort(30), 'mini');
  assert.ok(veldMaten(60, 40).doel.b < veldMaten(105, 68).doel.b);
  assert.equal(veldIndeling(30, 18).banken.length, 0);
  assert.equal(veldIndeling(100, 64).banken.length, 2);
});
t('naarWereld draait de lengteas mee: het doel ligt op de lengteas, op L/2 van het midden', () => {
  const v = { x: 1000, y: -500, L: 100, B: 64, a: 0.7 };
  const [x, y] = naarWereld(v, 50, 0);
  assert.ok(Math.abs(Math.hypot(x - 1000, y + 500) - 50) < 1e-9);
  assert.ok(Math.abs(Math.atan2(y + 500, x - 1000) - 0.7) < 1e-9);
  const h = veldHoeken(v);
  assert.equal(h.length, 4);
  assert.ok(Math.abs(Math.hypot(h[0][0] - h[1][0], h[0][1] - h[1][1]) - 100) < 1e-9);
});
t('maaistrepen: een even aantal van ca. 5,5 m', () => {
  const { n: k, w } = maaiStrepen(105);
  assert.equal(k % 2, 0); assert.ok(w > 4.5 && w < 6.5);
});
t('minRect vindt de lengteas, de lengte en de breedte van een gedraaid veld', () => {
  const a = 0.5, c = Math.cos(a), s = Math.sin(a), P = (u, v) => [200 + u * c - v * s, 300 + u * s + v * c];
  const poly = [P(-48, -31), P(48, -31), P(48, 31), P(-48, 31), P(-48, -31)];
  const r = minRect(poly);
  assert.ok(Math.abs(r.L - 96) < 0.01 && Math.abs(r.B - 62) < 0.01, `${r.L} x ${r.B}`);
  assert.ok(Math.abs(r.a - 0.5) < 0.01, String(r.a));
  assert.ok(Math.hypot(r.x - 200, r.y - 300) < 0.01);
  // een veld dat noord-zuid ligt: de lengteas is dan pi/2, niet 0
  const ns = minRect([[0, 0], [60, 0], [60, 100], [0, 100], [0, 0]]);
  assert.ok(Math.abs(ns.a - Math.PI / 2) < 0.01 && Math.abs(ns.L - 100) < 0.01);
});
t('LOD: details tot 170 m, strepen en lijnen tot 450 m, daarbuiten niets', () => {
  assert.equal(lodVan(10), 'detail'); assert.equal(lodVan(VELD_LOD.details + 1), 'turf'); assert.equal(lodVan(VELD_LOD.turf + 1), 'uit');
  const velden = [{ x: 0, y: 0, L: 100, B: 64, a: 0, k: 0 }, { x: 300, y: 0, L: 100, B: 64, a: 0, k: 1 }, { x: 900, y: 0, L: 100, B: 64, a: 0, k: 0 }];
  const l = bouwVeldLagen(velden, () => 0, { x: 0, y: 0 });
  assert.deepEqual(l.tel, { detail: 1, turf: 1, uit: 1 });
  const alleen = bouwVeldLagen([velden[1]], () => 0, { x: 0, y: 0 });
  assert.ok(alleen.turf.idx.length > 0 && alleen.props.idx.length === 0 && alleen.net.idx.length === 0, 'een veld op afstand heeft geen doelen');
  const dichtbij = bouwVeldLagen([velden[0]], () => 0, { x: 0, y: 0 });
  assert.ok(dichtbij.props.idx.length > 0 && dichtbij.net.idx.length > 0);
});
t('drie lagen voor alle velden samen (geen tekencall per veld) en alle indices wijzen binnen de hoekpunten', () => {
  const velden = Array.from({ length: 12 }, (_, i) => ({ x: i * 20, y: i * 5, L: 60, B: 40, a: i * 0.2, k: i % 2 }));
  const l = bouwVeldLagen(velden, () => 0.2, { x: 100, y: 20 });
  for (const k of ['turf', 'props', 'net']) {
    assert.equal(l[k].pos.length, l[k].col.length);
    assert.ok(l[k].idx.every((i) => i >= 0 && i < l[k].pos.length / 3));
    assert.ok(l[k].pos.every(Number.isFinite), 'geen NaN in de geometrie');
  }
  assert.ok(l.turf.pos.filter((_, i) => i % 3 === 1).every((y) => y > 0.2), 'de strepen liggen boven de grond');
});
t('game/voetbalvelden.json: velden met geldige maten, lengteas en unieke id', () => {
  const d = JSON.parse(fs.readFileSync(new URL('../game/voetbalvelden.json', import.meta.url), 'utf8'));
  assert.ok(d.velden.length >= 450, String(d.velden.length));
  assert.equal(new Set(d.velden.map((v) => v.id)).size, d.velden.length);
  for (const v of d.velden) assert.ok(v.L >= v.B && v.L >= 16 && v.L <= 125 && v.a >= 0 && v.a < Math.PI + 1e-9 && Number.isFinite(v.x) && Number.isFinite(v.y), v.id);
  assert.ok(JSON.stringify(d).length < 60000, 'houd het aanvullingsbestand klein');
});
t('de wedstrijd valt op het getekende veld: pitchPlacement pakt het veld binnen 40 m, anders blijft het park', () => {
  const park = { x: 100, y: 100, r: 0.1, f: 1, a: 6000 };
  const velden = [{ x: 112, y: 95, L: 98, B: 62, a: 1.2 }, { x: 105, y: 100, L: 30, B: 18, a: 0.3 }, { x: 900, y: 0, L: 100, B: 60, a: 0.5 }];
  const p = pitchPlacement(park, undefined, velden);
  assert.deepEqual([p.x, p.y, p.angle], [112, 95, 1.2]);                    // het kleine minineveld telt niet, het ver weg gelegen veld ook niet
  assert.deepEqual([pitchPlacement(park).x, pitchPlacement(park).angle], [100, 0.1]);
  assert.equal(pitchPlacement(park, undefined, []).x, 100);
});
console.log(`voetbalveld_test: ${n} testen OK`);
