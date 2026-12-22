// Gedragstest voor dsvisual.js (designsysteem versie 2, ADR 0096): stippen, blokjes en tegels zeggen hun waarde ook in woorden.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dots, blocks, tile, waitDot } from '../game/js/dsvisual.js';
const n = (h, c) => h.split(`class="${c}"`).length - 1;
assert.equal(n(dots(3, 6, { next: 1 }), 'is-vol'), 3); assert.equal(n(dots(3, 6, { next: 1 }), 'is-nu'), 1);
assert.match(dots(3, 6, { label: 'Niveau' }), /aria-label="Niveau: 3 van 6"/);
assert.equal(n(dots(9, 6), 'is-vol'), 6); assert.equal(n(dots(-1, 6), 'is-vol'), 0); assert.equal(n(dots(NaN, 4), 'is-vol'), 0);
assert.equal(n(blocks(0), 'is-vol'), 0); assert.equal(n(blocks(0.01), 'is-vol'), 1); assert.equal(n(blocks(1), 'is-vol'), 5); assert.match(blocks(0.1), /ds-z-blok--laag/);
assert.match(tile({ icon: 'trein', label: 'A<b' }), /A&lt;b/); assert.match(tile({ icon: 'trein', label: 'Trein', locked: 'Station' }), /aria-disabled="true".*<small>Station<\/small>/); assert.match(tile({ icon: 'trein', label: 'Trein', wait: 3 }), /aria-label="3 wacht">3</); assert.match(waitDot(), /Er wacht iets/);
const css = fs.readFileSync(new URL('../game/js/ds-components.css', import.meta.url), 'utf8');
for (const c of ['tegel', 'stip', 'blok', 'punt', 'foto', 'toptabs', 'toptab', 'zij', 'zij__rij']) assert.ok(new RegExp(`\\.ds-z-${c}[ ,]`).test(css), `.ds-z-${c} staat in ds-components.css`);
for (const h of [dots(1, 3), blocks(0.5), tile({ icon: 'trein', label: 'Trein' })]) assert.ok(!h.includes('%'), 'geen procentteken');
console.log('dsvisual_test: alles ok');
