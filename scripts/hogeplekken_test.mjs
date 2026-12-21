// #1641: hoge plekken in het vlakke land vinden met een hoogtevraag (hogeplekken.js). Synthetische hoogte, deterministisch.
//   node scripts/hogeplekken_test.mjs
import assert from 'node:assert/strict';
import { bovenOmgeving, hogePlekSoort, zoekHogePlekken, HOGE_PLEK_ZIN, HOOG_AFSTAND_M, HOOG_MIN_BOVEN } from '../game/js/hogeplekken.js';

let n = 0;
const t = (naam, fn) => { fn(); n++; console.log('ok  ' + naam); };
// vlak land op 0 m met een terp van 4 m op (0,0) en een heuvel van 14 m op (2000, 0), straal 60 m
const kegel = (cx, cy, hoog, r) => (x, y) => Math.max(0, hoog * (1 - Math.hypot(x - cx, y - cy) / r));
const land = (x, y) => kegel(0, 0, 4, 60)(x, y) + kegel(2000, 0, 14, 80)(x, y);

t('vlak land heeft niets', () => {
  assert.equal(bovenOmgeving(() => 0, 10, 10), 0);
  assert.deepEqual(zoekHogePlekken(() => 0, { x0: -500, y0: -500, x1: 500, y1: 500 }), []);
});
t('de top van een terp steekt boven zijn omgeving uit', () => assert.ok(bovenOmgeving(land, 0, 0) >= HOOG_MIN_BOVEN));
t('de speurder vindt beide plekken, de heuvel eerst', () => {
  const r = zoekHogePlekken(land, { x0: -400, y0: -400, x1: 2400, y1: 400 }, { stap: 20 });
  assert.equal(r.length, 2);
  assert.ok(Math.abs(r[0].x - 2000) <= 20 && Math.abs(r[0].y) <= 20);
  assert.equal(r[0].soort, 'heuvel');
  assert.ok(Math.abs(r[1].x) <= 20);
  assert.ok(['terp', 'dijk', 'duin'].includes(r[1].soort));
});
t('twee plekken liggen minstens de afstand uit elkaar en het aantal is begrensd', () => {
  const golf = (x, y) => 5 * Math.max(0, Math.sin(x / 40)) ** 6 * Math.max(0, Math.sin(y / 40)) ** 6;
  const r = zoekHogePlekken(golf, { x0: 0, y0: 0, x1: 1500, y1: 1500 }, { stap: 20, max: 6 });
  assert.ok(r.length <= 6);
  for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) assert.ok(Math.hypot(r[i].x - r[j].x, r[i].y - r[j].y) >= HOOG_AFSTAND_M);
});
t('onzin geeft een lege lijst, een NaN-hoogte wordt overgeslagen', () => {
  assert.deepEqual(zoekHogePlekken(null, {}), []);
  assert.deepEqual(zoekHogePlekken(() => NaN, { x0: 0, y0: 0, x1: 100, y1: 100 }), []);
});
t('elke soort heeft een Nederlandse zin en de soort volgt de hoogte', () => {
  for (const k of ['heuvel', 'duin', 'terp', 'dijk']) assert.match(HOGE_PLEK_ZIN[k], /^[A-Z].*[.]$/);
  assert.deepEqual([2.6, 4, 7, 13].map(hogePlekSoort), ['dijk', 'terp', 'duin', 'heuvel']);
});
console.log(`hogeplekken_test: ${n} ok`);
import { hogePlekHier } from '../game/js/hogeplekken.js';
import { readFileSync as lees1641 } from 'node:fs';
t('op een terp staan meldt één keer, op vlak land niet', () => {
  const gezien = new Set();
  const a = hogePlekHier(land, 0, 0, gezien);
  assert.ok(a && a.zin);
  assert.equal(hogePlekHier(land, 0, 0, gezien), null);
  assert.equal(hogePlekHier(() => 0, 900, 900, gezien), null);
});
t('aangesloten op het verkennen', () => assert.match(lees1641(new URL('../game/js/explorationlive.js', import.meta.url), 'utf8'), /hogePlekHier\(/));
