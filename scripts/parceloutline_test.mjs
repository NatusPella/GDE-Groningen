// De randen van je percelen op de kaarten (game/js/parceloutline.js, perceelmap.js perceelRanden): welke omtrekken, hoeveel lijnstukken in beeld, per zoomniveau,
// het detail dat meeschaalt, kleine percelen die een vierkantje blijven, Samen spelen (eigen kleur, claims gestreept) en tekenen met een neptekenvlak.
//   node scripts/parceloutline_test.mjs     (met een gebouwde wereld ook de echte omtrekken uit bezit-vormen.json)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import './node3d.mjs';
import { findWorld } from './lib/worldlocator.mjs';
const PO = await import('../game/js/parceloutline.js');
const { createParcelIndex } = await import('../game/js/parcelindex.js');
let n = 0, fails = 0;
const t = (name, fn) => { n++; try { fn(); } catch (e) { fails++; console.log('FAIL', name, '\n  ', String(e.stack || e.message).split('\n').slice(0, 4).join('\n  ')); } };

// Een kunstindex: percelen als cirkels (dx, dy in stappen van 5 m) met een bekend aantal hoekpunten.
const ring = (k, rm) => { const out = []; let px = 0, py = 0; for (let i = 0; i < k; i++) { const a = (i / k) * Math.PI * 2, x = Math.round((rm * Math.cos(a)) / 5), y = Math.round((rm * Math.sin(a)) / 5); out.push(x - px, y - py); px = x; py = y; } return out; };
const maakIndex = (lijst) => {
  const idx = createParcelIndex({ v: 1, kinds: ['w', 'a', 'b'], access: ['weg'], rows: lijst.map((p) => [p.id, p.x, p.y, 120, 1, 0, p.x, p.y]) });
  idx.attachShapes({ v: 1, step: 5, rows: lijst.map((p) => [p.id, ring(p.n, p.r)]) });
  return idx;
};
const lijst = [
  { id: 'p000000000001', x: 0, y: 0, n: 80, r: 120 },        // groot: 80 hoekpunten
  { id: 'p000000000002', x: 400, y: 0, n: 40, r: 60 },
  { id: 'p000000000003', x: 3000, y: 3000, n: 24, r: 40 },   // ver weg
  { id: 'p000000000004', x: 200, y: 300, n: 12, r: 8 },      // klein: 16 m breed
];
const index = { parcels: maakIndex(lijst) };
const bezit = { parcels: { p000000000001: { k: 'a', ha: 4, c: [0, 0] }, p000000000002: { k: 'a', ha: 1, c: [400, 0] }, p000000000003: { k: 'a', ha: 1, c: [3000, 3000] }, p000000000004: { k: 'w', ha: 0.1, c: [200, 300] }, 'zonnehoek-akker': { lg: 1, k: 'a', ha: 1.2 } }, buildings: new Set() };

t('alleen eigen percelen met een echte omtrek: geen legacy en geen perceel zonder vorm', () => {
  const r = PO.collectOutlines({ bezit, index, ownColor: '#3fc97a' });
  assert.deepEqual(r.outlines.map((o) => o.id).sort(), ['p000000000001', 'p000000000002', 'p000000000003', 'p000000000004']);
  assert.ok(r.outlines.every((o) => o.state === 'own' && o.pts.length >= 3));
  const zonder = PO.collectOutlines({ bezit, index: { parcels: createParcelIndex(null) } });
  assert.equal(zonder.outlines.length, 0, 'zonder vormen geen rand');
  assert.equal(PO.collectOutlines({ bezit, index: null }).outlines.length, 0);
});
t('aantal lijnstukken in beeld per zoomniveau: dichtbij alle hoekpunten, ver weg minder, nooit buiten beeld', () => {
  const { outlines } = PO.collectOutlines({ bezit, index });
  const view = (r, scale) => ({ x: 0, y: 0, r, scale });
  const dichtbij = PO.outlineSegments(outlines, view(160, 3));      // 3 px per meter: stap van 5 m = 15 px
  assert.equal(dichtbij.parcels, 1, 'alleen het grote perceel: x=400 +/-60 ligt buiten r=160 en het kleine op (200,300) ook');
  const ruim = PO.outlineSegments(outlines, view(600, 1));
  assert.equal(ruim.parcels, 3);
  const ver = PO.outlineSegments(outlines, view(600, 0.2));         // 0,2 px per meter: stap 12,5 m
  assert.ok(ruim.segments > ver.segments, `${ruim.segments} > ${ver.segments}`);
  assert.ok(dichtbij.segments >= 20, String(dichtbij.segments));
  const heel = PO.outlineSegments(outlines, view(5000, 0.02));      // hele kaart: alle vier zichtbaar (de kleine als vierkantje)
  assert.equal(heel.parcels, 4);
  assert.ok(heel.runs.every((r) => r.segs.length >= 12), 'minstens een driehoek per rand');
  for (const sv of [dichtbij, ruim, ver, heel]) assert.equal(sv.segments, sv.runs.reduce((a, r) => a + r.segs.length / 4, 0));
});
t('een perceel dat op de kaart te klein is blijft een vierkantje van MIN_BOX_PX', () => {
  const { outlines } = PO.collectOutlines({ bezit, index });
  const r = PO.outlineSegments(outlines, { x: 200, y: 300, r: 100, scale: 0.25 });   // 16 m * 0,25 = 4 px < 7
  assert.equal(r.runs.length, 1);
  assert.equal(r.runs[0].segs.length, 16);
  const xs = r.runs[0].segs.filter((_, i) => i % 2 === 0);
  assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - PO.MIN_BOX_PX / 0.25) < 1e-6);
});
t('buiten beeld geen lijnstukken; het detail is herhaalbaar; hoogstens MAX_OUTLINES', () => {
  const { outlines } = PO.collectOutlines({ bezit, index });
  assert.equal(PO.outlineSegments(outlines, { x: 9000, y: 9000, r: 100, scale: 1 }).segments, 0);
  const a = PO.outlineSegments(outlines, { x: 0, y: 0, r: 500, scale: 0.5 }), b = PO.outlineSegments(outlines, { x: 0, y: 0, r: 500, scale: 0.5 });
  assert.deepEqual(a.runs.map((r) => r.segs), b.runs.map((r) => r.segs));
  const veel = Array.from({ length: 900 }, (_, i) => ({ id: 'q' + i, state: 'own', color: null, pts: [[i, 0], [i + 5, 0], [i, 5]], x0: i, y0: 0, x1: i + 5, y1: 5, cx: i + 2, cy: 2, lods: new Map() }));
  assert.equal(PO.outlineSegments(veel, { x: 0, y: 0, r: 5000, scale: 1 }).parcels, PO.MAX_OUTLINES);
  assert.equal(PO.outlineSegments(outlines, null).segments, 0);
});
t('Samen spelen: eigen rand in je eigen kleur, claims van anderen gestreept in hun kleur; eigen claim niet dubbel', () => {
  const claims = [{ id: 'p000000000001', name: 'Ik', color: '#ff00aa' }, { id: 'p000000000009', name: 'Tessa', color: '#00aaff' }];
  const idx = { parcels: maakIndex([...lijst, { id: 'p000000000009', x: -300, y: 100, n: 30, r: 50 }]) };
  const r = PO.collectOutlines({ bezit, index: idx, claims, ownColor: '#3fc97a' });
  assert.equal(r.ownColor, '#ff00aa');
  assert.equal(r.outlines.filter((o) => o.id === 'p000000000001').length, 1);
  const anderen = r.outlines.filter((o) => o.state === 'claimed');
  assert.deepEqual(anderen.map((o) => [o.id, o.color, o.name]), [['p000000000009', '#00aaff', 'Tessa']]);
  const tek = PO.outlineSegments(r.outlines, { x: 0, y: 0, r: 700, scale: 1 });
  const stro = [];
  const ctx = { save() {}, restore() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() { stro.push([this.strokeStyle, this.lineWidth, this.dash]); }, setLineDash(d) { this.dash = d; } };
  const nlijn = PO.drawOutlines(ctx, tek, (x, y, o) => { o[0] = x; o[1] = y; }, { width: 2 });
  assert.equal(nlijn, tek.segments);
  const gestreept = stro.filter((s) => s[2] && s[2].length);
  assert.equal(gestreept.length, 1, 'alleen de claim van een ander is gestreept');
  assert.equal(gestreept[0][0], '#00aaff');
  assert.ok(stro.some((s) => s[0] === '#ff00aa' && !(s[2] && s[2].length)));
});
t('tekenen kost niets zonder randen', () => {
  assert.equal(PO.drawOutlines({}, { runs: [] }, () => {}), 0);
  assert.equal(PO.drawOutlines({}, null, () => {}), 0);
});

// Met een echte wereld: de omtrekken uit bezit-vormen.json van echte percelen, over de zoomniveaus
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const wereld = process.env.GDE_WORLD || findWorld(root);
if (wereld && fs.existsSync(path.join(wereld, 'bezit-vormen.json'))) {
  t('echte omtrekken: tot 60 percelen bij elkaar, lijnstukken per zoomniveau, het detail neemt af bij uitzoomen', () => {
    const idx = createParcelIndex(JSON.parse(fs.readFileSync(path.join(wereld, 'bezit-percelen.json'), 'utf8')));
    idx.attachShapes(JSON.parse(fs.readFileSync(path.join(wereld, 'bezit-vormen.json'), 'utf8')));
    assert.ok(idx.hasShapes());
    const eerste = idx.all().find((p) => idx.shapeOf(p.id));
    const buur = idx.inRect(eerste.x - 1500, eerste.y - 1500, eerste.x + 1500, eerste.y + 1500).filter((p) => idx.shapeOf(p.id)).slice(0, 60);
    const bz = { parcels: Object.fromEntries(buur.map((p) => [p.id, { k: p.kind, ha: p.ha, c: [p.x, p.y] }])), buildings: new Set() };
    const { outlines } = PO.collectOutlines({ bezit: bz, index: { parcels: idx } });
    assert.equal(outlines.length, buur.length);
    const per = [4, 2, 1, 0.5, 0.2, 0.05].map((scale) => PO.outlineSegments(outlines, { x: eerste.x, y: eerste.y, r: 3000, scale }));
    console.log('  echte percelen (' + buur.length + '), lijnstukken/randen per zoom 4, 2, 1, 0,5, 0,2, 0,05 px per m:', per.map((p) => `${p.segments}/${p.parcels}`).join('  '));
    assert.ok(per.every((p) => p.parcels > 0));
    assert.ok(per[4].segments < per[0].segments, "ver uitgezoomd minder lijnstukken dan ingezoomd (zelfde beeld)");
  });
} else console.log('  (geen wereld: echte omtrekken overgeslagen)');
console.log(`parceloutline_test: ${n - fails}/${n}`);
if (fails) process.exit(1);
