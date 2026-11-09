// #820: de data en de pure albumregels — de gegenereerde punten komen overeen met landmarkkits.json,
// de telling per soort klopt, en de dichtstbijzijnde/geziene selectie werkt.
//   node scripts/herkenningspunten_test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { HERKENNINGSPUNTEN, HERKENNINGSPUNT_SOORTEN } from '../game/js/herkenningspunten.js';
import { puntBij, albumStand, dichtstbijzijndeOngezien, herkenningsregel, isGezien, puntId, SOORTEN, TOTAAL, ZICHTBAAR_M } from '../game/js/herkenningsalbum.js';

let n = 0;
const t = (naam, f) => { f(); n++; console.log(`ok ${naam}`); };

const SOORT = {
  church: 'kerk', mill: 'molen', castle: 'borg', tower: 'toren', chapel: 'kapel',
  lighthouse: 'vuurtoren', watertower: 'watertoren', museum: 'museum', factory: 'fabriek',
  station: 'station', school: 'school', farm: 'boerderij', silo: 'silo', flat: 'flat',
};
const round = (v) => Math.round(Number(v) * 10) / 10;

t('de gegenereerde punten komen één op één uit landmarkkits.json', () => {
  const raw = JSON.parse(fs.readFileSync(new URL('../game/landmarkkits.json', import.meta.url), 'utf8'));
  const verwacht = [];
  for (const it of raw.items || []) {
    const naam = String(it.n || '').trim();
    if (!naam || !Number.isFinite(it.x) || !Number.isFinite(it.y)) continue;
    verwacht.push([naam, round(it.x), round(it.y), SOORT[it.k] || 'overig']);
  }
  verwacht.sort((a, b) => a[3].localeCompare(b[3], 'nl') || a[0].localeCompare(b[0], 'nl'));
  assert.deepEqual(HERKENNINGSPUNTEN, verwacht, 'draai scripts/gen_herkenningspunten.mjs opnieuw');
  assert.ok(HERKENNINGSPUNTEN.length > 500);
  assert.equal(TOTAAL, HERKENNINGSPUNTEN.length);
});

t('elk punt heeft een bekende soort en de totalen tellen op tot het geheel', () => {
  const ids = new Set(SOORTEN.map((s) => s.id));
  for (const [, , , soort] of HERKENNINGSPUNTEN) assert.ok(ids.has(soort), 'onbekende soort: ' + soort);
  assert.equal(SOORTEN.reduce((som, s) => som + s.totaal, 0), TOTAAL);
  assert.equal(HERKENNINGSPUNT_SOORTEN.reduce((som, s) => som + s.totaal, 0), TOTAAL);
  assert.ok(SOORTEN.every((s) => s.label.length > 2));
});

t('puntBij vindt alleen wat binnen de straal ligt', () => {
  const p = { n: HERKENNINGSPUNTEN[0][0], x: HERKENNINGSPUNTEN[0][1], y: HERKENNINGSPUNTEN[0][2] };
  assert.ok(puntBij(p.x, p.y).some((q) => q.n === p.n));
  assert.ok(puntBij(p.x + 10_000, p.y + 10_000).length === 0);
  assert.deepEqual(puntBij(NaN, 0), []);
  assert.ok(puntBij(p.x, p.y, 0).length === 0 || puntBij(p.x, p.y, 0).every((q) => q.n === p.n));
});

t('de telling per soort en het totaal kloppen met de set', () => {
  const eerste = HERKENNINGSPUNTEN.slice(0, 5);
  const gezien = new Set(eerste.map(([naam, x, y, soort]) => puntId({ n: naam, x, y, soort })));
  const stand = albumStand(gezien);
  assert.equal(stand.gezien, 5);
  assert.equal(stand.totaal, TOTAAL);
  const som = stand.perSoort.reduce((s, q) => s + q.gezien, 0);
  assert.equal(som, 5);
  assert.equal(albumStand([]).gezien, 0);
  assert.equal(albumStand(null).gezien, 0);
});

t('het dichtstbijzijnde open punt slaat geziene punten over', () => {
  const a = { n: HERKENNINGSPUNTEN[0][0], x: HERKENNINGSPUNTEN[0][1], y: HERKENNINGSPUNTEN[0][2], soort: HERKENNINGSPUNTEN[0][3] };
  const eerste = dichtstbijzijndeOngezien(a.x, a.y, []);
  assert.ok(eerste && eerste.n === a.n && eerste.soort === a.soort, 'het dichtstbijzijnde punt is het punt zelf');
  const tweede = dichtstbijzijndeOngezien(a.x, a.y, [puntId(a)]);
  assert.ok(tweede && puntId(tweede) !== puntId(a));
  assert.equal(isGezien([puntId(a)], puntId(a)), true);
  assert.equal(isGezien(new Set(), puntId(a)), false);
  assert.equal(puntId(a), `${a.n}@${a.x},${a.y}`);
});

t('de meldingsregel noemt de stand van de soort', () => {
  const p = puntBij(HERKENNINGSPUNTEN[0][1], HERKENNINGSPUNTEN[0][2], 1)[0];
  const stand = albumStand([puntId(p)]);
  assert.match(herkenningsregel(p, stand), /^Herkenningspunt: .+ · 1\/\d+ /);
  assert.equal(herkenningsregel(null, stand), '');
  assert.equal(ZICHTBAAR_M, 70);
});

console.log(`herkenningspunten_test: ${n}/${n} ok`);
