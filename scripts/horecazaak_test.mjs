// Test van de horecazaken (29-11): het verzonnen naamregister, de zoekfunctie, de geometrie van bord, luifel en terras, en de gevelkeuze van de generator.
// Gedrag, geen bronregex: uitkomsten van de pure modules (horecanamen.js, horecazaken.js, horecazaakmesh.js) en van scripts/world/build_horecazaken.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { NAMEN, SOORTEN, soortVan, kiesNaam, soortUitBron, isVerzonnen, plekHash } from '../game/js/horecanamen.js';
import { zetHorecazaken, zaakBij, horecaNaamBij, horecazakenLijst } from '../game/js/horecazaken.js';
import { bouwHorecaLagen, terrasPlekken, kader, HZ_LOD, ATLAS } from '../game/js/horecazaakmesh.js';
import { ontdubbel, gevelVoor } from './world/build_horecazaken.mjs';
import * as WT from './lib/worldtiles.mjs';
import { VERBODEN } from './world/horecazaken_audit.mjs';

let n = 0;
const t = (naam, f) => { try { f(); n++; } catch (e) { console.error('FAIL', naam); throw e; } };

t('het register: 64 unieke verzonnen namen in vier soorten en geen echt merk', () => {
  assert.equal(NAMEN.length, 64); assert.equal(new Set(NAMEN).size, 64);
  assert.equal(NAMEN.length, ATLAS.kol * ATLAS.rij, 'de plaat met uithangborden heeft een vak per naam');
  for (const nm of NAMEN) assert.ok(!VERBODEN.some((v) => nm.toLowerCase().includes(v)), nm);
  for (const s of SOORTEN) assert.ok(NAMEN.filter((_, i) => soortVan(i) === s).length >= 6, s);
  assert.ok(NAMEN.every((nm) => /^[\p{L}0-9 '&.-]+$/u.test(nm)), 'alleen letters, cijfers en leestekens');
});
t('kiesNaam is deterministisch per plek, blijft in de soort en schuift door als een naam al bezet is', () => {
  for (const s of SOORTEN) { const i = kiesNaam(s, 1234.4, -567.8); assert.equal(soortVan(i), s); assert.equal(i, kiesNaam(s, 1234.4, -567.8)); }
  const eerste = kiesNaam('snack', 10, 20), tweede = kiesNaam('snack', 10, 20, new Set([eerste]));
  assert.notEqual(eerste, tweede); assert.equal(soortVan(tweede), 'snack');
  const allemaal = new Set(Array.from({ length: 14 }, (_, i) => 44 + i));
  assert.equal(soortVan(kiesNaam('snack', 10, 20, allemaal)), 'snack', 'ook als alle namen bezet zijn blijft de soort goed');
  assert.notEqual(plekHash(1, 2), plekHash(2, 1));
});
t('soortUitBron: fastfood is snack, kroeg is café, restaurant is restaurant, horeca kiest naar de plek', () => {
  assert.equal(soortUitBron('fastfood', 0, 0), 'snack'); assert.equal(soortUitBron('snack', 0, 0), 'snack'); assert.equal(soortUitBron('kroeg', 0, 0), 'cafe');
  assert.equal(soortUitBron('restaurant', 0, 0), 'restaurant'); assert.equal(soortUitBron('ice_cream', 0, 0), 'salon');
  const soorten = new Set(Array.from({ length: 200 }, (_, i) => soortUitBron('horeca', i * 13.7, i * 3.1)));
  assert.deepEqual([...soorten].sort(), ['cafe', 'restaurant']);
});
t('isVerzonnen keurt een naam uit de kaartdata af (ook met andere hoofdletters en accenten)', () => {
  assert.equal(isVerzonnen('Café De Lallende Koe', ['Cafe de lallende koe']), false);
  assert.equal(isVerzonnen('Café De Lallende Koe', ['Een Andere Zaak']), true);
});
t('zaakBij en horecaNaamBij vinden de zaak naast een bestelplek; ver weg valt de naam terug op het register', () => {
  zetHorecazaken([[100, 100, 0, 8, 0, 14, 1], [400, 400, 1, 8, 2, 50, 0], ['kapot'], null, [Infinity, 0, 0, 0, 0, 0, 0], [5, 5, 0, 8, 0, 999, 1]]);
  assert.equal(horecazakenLijst().length, 2, 'kapotte rijen en namen buiten het register vallen weg');
  assert.equal(zaakBij(103, 104)[5], 14);
  assert.equal(horecaNaamBij(105, 98), NAMEN[14]);
  assert.equal(zaakBij(150, 100), null);
  assert.ok(NAMEN.includes(horecaNaamBij(5000, 5000)), 'zonder zaak een naam uit het register');
  assert.equal(horecaNaamBij(5000, 5000), horecaNaamBij(5000, 5000));
  zetHorecazaken([]);
});
t('het bord: elke zaak binnen 140 m krijgt een uithangbord met het vak van zijn naam in de plaat, ver weg niets', () => {
  const zaken = [[0, 0, 0, 8, 0, 9, 1], [60, 0, 1.5, 8, 1, 30, 1], [500, 0, 0, 8, 0, 1, 1]];
  const l = bouwHorecaLagen(zaken, () => 0, () => true, { x: 0, y: 0 });
  assert.equal(l.tel.bord, 2);
  assert.equal(l.sign.idx.length / 6, 4, 'twee vlakken (voor en achter) per bord');
  // het eerste bord toont vak 9: kolom 1, rij 1 van de 8 x 8
  const kol = 9 % ATLAS.kol, rij = Math.floor(9 / ATLAS.kol), us = l.sign.uv.filter((_, i) => i % 2 === 0).slice(0, 4);
  assert.ok(Math.min(...us) >= kol / ATLAS.kol - 1e-9 && Math.max(...us) <= (kol + 1) / ATLAS.kol + 1e-9);
  const vs = l.sign.uv.filter((_, i) => i % 2 === 1).slice(0, 4);
  assert.ok(Math.min(...vs) >= 1 - (rij + 1) / ATLAS.rij - 1e-9 && Math.max(...vs) <= 1 - rij / ATLAS.rij + 1e-9);
});
t('het bord hangt voor de gevel, boven de deur, en kijkt naar buiten', () => {
  for (const a of [0, 1, 2.5, -1.2]) {
    const z = [200, -300, a, 9, 0, 4, 1], l = bouwHorecaLagen([z], () => 0, () => true, { x: 200, y: -300 }), f = kader(z);
    const P = l.sign.pos, v = [0, 1, 2, 3].map((i) => [P[i * 3] - z[0], P[i * 3 + 1], P[i * 3 + 2] - z[1]]);
    for (const p of v) { assert.ok(p[0] * f.nx + p[2] * f.ny > 0.05, 'voor de gevel'); assert.ok(p[1] >= 3 && p[1] <= 4.4, 'boven de deur'); }
  }
});
t('het terras: tafels staan alleen op vrije grond, aan de straatkant, en een snackbar heeft geen terras', () => {
  const z = [0, 0, 0, 12, 0, 3, 1];
  const vrij = terrasPlekken(z, () => true);
  assert.equal(vrij.length, 3); assert.ok(vrij.every((p) => p.ov > 1.5));
  assert.equal(terrasPlekken(z, () => false).length, 0, 'op de weg of in een gebouw komt geen tafel');
  assert.equal(terrasPlekken(z, (x, y) => y < -1).length, 1, 'alleen waar de grond vrij is');
  const metTerras = bouwHorecaLagen([z], () => 0, () => true, { x: 0, y: 0 }), zonder = bouwHorecaLagen([z], () => 0, () => false, { x: 0, y: 0 });
  assert.ok(metTerras.props.idx.length > zonder.props.idx.length && metTerras.tel.terras === 3 && zonder.tel.terras === 0);
  const snack = bouwHorecaLagen([[0, 0, 0, 12, 2, 50, 1]], () => 0, () => true, { x: 0, y: 0 });
  assert.equal(snack.tel.terras, 0);
  const ver = bouwHorecaLagen([z], () => 0, () => true, { x: HZ_LOD.terras + 10, y: 0 });
  assert.equal(ver.tel.bord, 1); assert.equal(ver.tel.terras, 0, 'het terras komt pas dichtbij');
});
t('drie lagen voor alle zaken samen, ramen aanwezig en geen NaN in de geometrie', () => {
  const zaken = Array.from({ length: 40 }, (_, i) => [i * 9, (i % 5) * 7, i * 0.3, 7 + (i % 4), i % 3, i % 64, i % 4 ? 1 : 0]);
  const l = bouwHorecaLagen(zaken, (x, y) => 0.1, () => true, { x: 100, y: 10 });
  for (const k of ['props', 'sign', 'glow']) { assert.ok(l[k].idx.length > 0, k); assert.ok(l[k].pos.every(Number.isFinite)); assert.ok(l[k].idx.every((i) => i < l[k].pos.length / 3)); assert.equal(l[k].pos.length, l[k].col.length); }
  assert.equal(l.sign.uv.length / 2, l.sign.pos.length / 3);
});
t('de generator: een deur op de wand die naar de straat kijkt, ook bij een pand in de andere windrichting', () => {
  for (const draai of [0, 0.7, 2, -2.5]) {
    const R = (x, y) => [x * Math.cos(draai) - y * Math.sin(draai), x * Math.sin(draai) + y * Math.cos(draai)];
    const pand = { type: 'house', gid: 1, pts: [R(-10, -5), R(10, -5), R(10, 5), R(-10, 5), R(-10, -5)] }; pand.bounds = [-30, -30, 30, 30];
    const weg = { cat: 'minor', type: 'residential', hw: 3, pts: [R(-40, 14), R(40, 14)], gid: 2, bounds: [-50, -50, 50, 50] };
    const world = { buildings: { near: () => [pand] }, roads: { near: () => [weg] } };
    const plek = { x: R(0, 2)[0], y: R(0, 2)[1] };           // binnen in het pand
    const g = gevelVoor(plek, world, WT);
    assert.ok(g, 'er is een gevel');
    const wandAfstand = WT.distToPoly(g.x, g.y, pand.pts); assert.ok(wandAfstand < 0.05, `de deur ligt op de wand (${wandAfstand})`);
    const naarStraat = [R(0, 14)[0] - g.x, R(0, 14)[1] - g.y], c = (Math.cos(g.a) * naarStraat[0] + Math.sin(g.a) * naarStraat[1]) / Math.hypot(...naarStraat);
    assert.ok(c > 0.9, `de gevel kijkt naar de straat (${c.toFixed(2)})`);
    assert.ok(g.straat && g.w <= 14);
  }
  assert.equal(gevelVoor({ x: 500, y: 500 }, { buildings: { near: () => [] }, roads: { near: () => [] } }, WT), null, 'zonder pand geen gevel (dan een paviljoen)');
});
t('ontdubbel: plekken binnen 18 m zijn één zaak, de eerste bron wint', () => {
  const l = ontdubbel([{ x: 0, y: 0, bron: 'a' }, { x: 10, y: 5, bron: 'b' }, { x: 40, y: 0, bron: 'c' }, { x: 17.9, y: 0, bron: 'd' }]);
  assert.deepEqual(l.map((p) => p.bron), ['a', 'c']);
});
t('game/horecazaken.json: geldige rijen, een naam in het register, een soort die bij de naam past en klein genoeg', () => {
  const d = JSON.parse(fs.readFileSync(new URL('../game/horecazaken.json', import.meta.url), 'utf8'));
  assert.ok(d.zaken.length >= 1300, String(d.zaken.length));
  for (const z of d.zaken) { assert.equal(z.length, 7); assert.ok(Number.isFinite(z[0]) && Number.isFinite(z[1]) && Number.isFinite(z[2])); assert.equal(SOORTEN[z[4]], soortVan(z[5])); assert.ok(z[3] >= 3 && z[3] <= 14); }
  assert.ok(JSON.stringify(d).length < 60000);
});
console.log(`horecazaak_test: ${n} testen OK`);
