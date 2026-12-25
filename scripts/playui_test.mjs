// The Spelen sheet (playui.js, ADR 0096): empty, half and full game, no spoilers, one yellow button, the right section per tile.
//   node scripts/playui_test.mjs
import assert from 'node:assert/strict';
import './node3d.mjs';
const { spelenHtml, spelenEntries, openEntry } = await import('../game/js/playui.js');
const { setRevealSource, resetRevealSource } = await import('../game/js/featurereveal.js');

const entry = (id, part, known, level = 1) => ({
  id,
  part,
  name: 'Naam-' + id,
  sign: 'bus',
  known,
  level,
  xp: known ? level * 50 : 0,
  where: 'Plek ' + id,
});
const story = { title: 'Papieren wapens', act: 1, acts: 5, route: true };
const yellow = (h) => (h.match(/class="ds-z-knop"/g) || []).length;
const count = (h, re) => (h.match(re) || []).length;

// empty game: the story and what is to be found, never a name
const empty = spelenHtml(
  { entries: [entry('bus', 'vervoer', false), entry('taxi', 'vervoer', false)], story, games: true },
  'alles',
);
assert.ok(empty.includes('Papieren wapens') && empty.includes('Nog te ontdekken') && !empty.includes('Jouw spellen'));
assert.ok(!empty.includes('Naam-bus'), 'an unknown game keeps its name');
assert.ok(empty.includes('Plek bus'), 'it says where to be');
assert.equal(yellow(empty), 1);

// half and full: at most four known and four unknown on the first sheet, dots and no percent sign
const many = Array.from({ length: 12 }, (_, i) => entry('v' + i, i % 2 ? 'werk' : 'sport', i < 8, 1 + (i % 6)));
const full = spelenHtml({ entries: many, story, games: true }, 'alles');
assert.equal(count(full, /data-sp="play"/g), 8);
assert.ok(full.includes('ds-z-stip') && !full.includes('%'));
assert.equal(yellow(full), 1);

// a group page holds the whole group; sport has the small games
const sport = spelenHtml({ entries: many, story, games: true }, 'sport');
assert.equal(count(sport, /data-sp="play"/g), 6);
assert.ok(sport.includes('data-sp="games"'));
assert.ok(
  spelenHtml({ entries: [], story: null, games: true }, 'werk').includes('Verder in het verhaal'),
  'an empty group has one way forward',
);
assert.ok(
  !spelenHtml({ entries: [], story: { ...story, route: false }, games: true }, 'alles').includes('data-sp="route"'),
);

// what the story did not open is not there at all
setRevealSource({ open: () => false, owns: () => false });
const closed = spelenEntries({ vakken: {} });
assert.ok(!closed.some((e) => e.id === 'voetbal' || e.id === 'hengelen'), 'football and fishing stay hidden');
resetRevealSource();
assert.ok(spelenEntries({ vakken: {} }).some((e) => e.id === 'voetbal'));

// a tile opens the existing section
const calls = [];
const ctx = { open: (s, sub) => calls.push([s, sub]), close: () => {} };
openEntry('voetbal', ctx);
openEntry('landbouw', ctx);
openEntry('bus', ctx);
assert.deepEqual(calls, [
  ['voetbal', undefined],
  ['boerderij', 'boerderij'],
  ['loopbaan', 'bus'],
]);
console.log('playui_test ok');
