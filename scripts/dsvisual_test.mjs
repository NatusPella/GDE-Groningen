// Gedragstest voor dsvisual.js (designsysteem versie 2, ADR 0096): stippen, blokjes en tegels zeggen hun waarde ook in woorden.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dots, blocks, tile, waitDot } from '../game/js/dsvisual.js';
const n = (h, c) => h.split(`class="${c}"`).length - 1;
assert.equal(n(dots(3, 6, { next: 1 }), 'is-vol'), 3);
assert.equal(n(dots(3, 6, { next: 1 }), 'is-nu'), 1);
assert.match(dots(3, 6, { label: 'Niveau' }), /aria-label="Niveau: 3 van 6"/);
assert.equal(n(dots(9, 6), 'is-vol'), 6);
assert.equal(n(dots(-1, 6), 'is-vol'), 0);
assert.equal(n(dots(NaN, 4), 'is-vol'), 0);
assert.equal(n(blocks(0), 'is-vol'), 0);
assert.equal(n(blocks(0.01), 'is-vol'), 1);
assert.equal(n(blocks(1), 'is-vol'), 5);
assert.match(blocks(0.1), /ds-z-blok--laag/);
assert.match(tile({ icon: 'trein', label: 'A<b' }), /A&lt;b/);
assert.match(
  tile({ icon: 'trein', label: 'Trein', locked: 'Station' }),
  /aria-disabled="true".*<small>Station<\/small>/,
);
assert.match(tile({ icon: 'trein', label: 'Trein', wait: 3 }), /aria-label="3 wacht">3</);
assert.match(waitDot(), /Er wacht iets/);
const css = fs.readFileSync(new URL('../game/js/ds-components.css', import.meta.url), 'utf8');
for (const c of ['tegel', 'stip', 'blok', 'punt', 'foto', 'toptabs', 'toptab', 'zij', 'zij__rij'])
  assert.ok(new RegExp(`\\.ds-z-${c}[ ,]`).test(css), `.ds-z-${c} staat in ds-components.css`);
for (const h of [dots(1, 3), blocks(0.5), tile({ icon: 'trein', label: 'Trein' })])
  assert.ok(!h.includes('%'), 'geen procentteken');
console.log('dsvisual_test: alles ok');
// het blad (docs/UI-REVIEW-23-12.md): titel, keuzes, raster, feit, ring en foto
const { sheet, choices, grid, fact, ring, hero } = await import('../game/js/dsvisual.js');
const keus = choices(
  [
    { id: 'velden', icon: 'gewas', label: 'Velden' },
    { id: 'team', icon: 'spelers', label: 'Team', wait: true },
  ],
  'team',
  { attr: 'data-bd' },
);
assert.match(keus, /data-bd="velden" aria-pressed="false"/);
assert.match(keus, /data-bd="team" aria-pressed="true".*ds-z-punt/);
const blad = sheet({
  title: 'Boer<',
  tabs: keus,
  body: grid([tile({ icon: 'trein', label: 'A' })], 3),
  detail: fact('trein', '4,4 km'),
});
assert.match(blad, /ds-z-blad--twee/);
assert.match(blad, /Boer&lt;/);
assert.match(blad, /--ds-kol:3/);
assert.match(blad, /<aside.*4,4 km/);
assert.doesNotMatch(sheet({ title: 'A', body: '' }), /<aside|--twee/);
assert.match(ring('trein', 0.5, 'Spoor'), /Spoor: bezig.*--ds-z-w:50%/);
assert.match(ring('trein', 7), /vol.*--ds-z-w:100%/);
assert.match(hero({ picture: "a'b.jpg", title: 'T' }), /ds-z-held/);
for (const c of ['blad', 'blad__naast', 'keuzes', 'keuze', 'raster', 'feit', 'ring', 'held'])
  assert.ok(new RegExp(`\\.ds-z-${c}[ ,{]`).test(css), `.ds-z-${c} staat in ds-components.css`);
console.log('dsvisual_test: blad ok');
