// Nu, Spelen > Verhaal and the Album sheets (ADR 0096): the small rules behind the new overviews.
//   node scripts/album_views_test.mjs
import assert from 'node:assert/strict';
import { trackRecent } from '../game/js/recentplay.js';
import { lineStops } from '../game/js/storyline.js';
import { nuRows } from '../game/js/nutab.js';
import { stickersHtml } from '../game/js/achievementsoverview.js';
import { areasHtml } from '../game/js/areasoverview.js';
import { dagboekHtml } from '../game/js/verhaaldagboek.js';

// Laatst gespeeld: what grew since the last look comes first; the running game is always first
const data = new Map();
const store = { getItem: (k) => data.get(k) || null, setItem: (k, v) => data.set(k, v) };
assert.deepEqual(
  trackRecent({ voetbal: 2, verhaal: 5, landbouw: 0 }, '', store),
  ['verhaal', 'voetbal'],
  'first look: story first, never played is left out',
);
assert.deepEqual(
  trackRecent({ voetbal: 3, verhaal: 5, landbouw: 1 }, '', store).slice(0, 2).sort(),
  ['landbouw', 'voetbal'],
  'grown marks move to the front',
);
assert.equal(
  trackRecent({ voetbal: 3, verhaal: 5, landbouw: 1 }, 'verhaal', store)[0],
  'verhaal',
  'the running game first',
);

// Nu: at most three rows from what was played; a new player gets what can be done now
const entries = ['a', 'b', 'c', 'd'].map((id) => ({
  id,
  name: id.toUpperCase(),
  known: true,
  sign: 'spel',
  where: 'Stad',
}));
const full = nuRows({ order: ['verhaal', 'a', 'b', 'c', 'd'], entries, story: 'Stap' });
assert.equal(full.title, 'Laatst gespeeld');
assert.equal(full.rows.length, 3, 'at most three');
const fresh = nuRows({
  order: [],
  entries: entries.map((e) => ({ ...e, known: false })),
  story: 'Stap',
  chipGoto: 'verhaal',
});
assert.equal(fresh.title, 'Dichtbij');
assert.ok(
  fresh.rows.length && fresh.rows.every((r) => r.locked && r.label === 'Onbekend'),
  'unknown places keep their name hidden',
);

// Verhaal: two done, the current one, three locked
const steps = Array.from({ length: 9 }, (_, i) => ({ title: 's' + i, done: i < 4, current: i === 4 }));
assert.deepEqual(
  lineStops(steps).map((s) => s.state),
  ['done', 'done', 'now', 'locked', 'locked', 'locked'],
);
assert.deepEqual(lineStops([]), []);

// Prestaties: ten tiles, unlocked first, a locked one keeps its name to itself
const items = Array.from({ length: 14 }, (_, i) => ({
  id: 'p' + i,
  title: 'Geheim' + i,
  unlocked: i === 13,
  hidden: false,
}));
const stickers = stickersHtml(items);
assert.equal((stickers.match(/data-ach-tile=/g) || []).length, 10);
assert.ok(stickers.indexOf('data-ach-tile="p13"') < stickers.indexOf('data-ach-tile="p0"'), 'unlocked first');
assert.ok(stickers.includes('Nog niet') && !stickers.includes('Geheim0'));

// Buurten: without areas there is one way forward, and the deeper pages stay reachable
const empty = areasHtml(null, [], null);
assert.ok(
  empty.includes('data-goto="map"') &&
    empty.includes('data-area-full="gebieden"') &&
    empty.includes('data-area-full="beleid"'),
);

// Dagboek: no more than six tiles at once, older ones behind one button
const many = Array.from({ length: 12 }, (_, i) => ({
  id: 'd' + i,
  title: 'Dag ' + i,
  lead: ['Tessa', 'Zin ' + i + '.'],
  done: i < 9,
  current: i === 9,
}));
const book = dagboekHtml({ steps: many, stand: many });
const tiles = [...book.matchAll(/<li( hidden)?><button type="button" class="db-item"/g)];
assert.equal(tiles.filter((m) => !m[1]).length, 6);
assert.ok(book.includes('data-db-older'));

console.log('album_views_test ok');
