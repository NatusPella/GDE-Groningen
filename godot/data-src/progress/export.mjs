// Writes achievements.json and ../../text/progress.nl.json from the JavaScript game, which stays the source.
// Run from anywhere: node godot/data-src/progress/export.mjs
// feeds.json (which events feed what) is written by hand and left alone.
import { writeFileSync } from 'node:fs';

const root = new URL('../../../', import.meta.url);
const js = (f) => import(new URL('game/js/' + f, root));
const { ACHIEVEMENTS, CATEGORIES } = await js('achievements.js');
const { MILESTONE_PIECES, ACHIEVEMENT_PIECES } = await js('achievementsmilestones.js');

const text = {
  'progress.toast.one': 'Prestatie ontgrendeld',
  'progress.toast.many': 'Prestaties ontgrendeld',
  'progress.milestone.half': 'De helft van de prestaties van {category} gehaald.',
  'progress.milestone.full': 'Alle prestaties van {category} gehaald.',
};
const categories = CATEGORIES.map(([id, label]) => {
  text['progress.category.' + id] = label;
  const [half, full] = MILESTONE_PIECES[id] ?? [];
  return { id, halfPiece: half, fullPiece: full };
});
const achievements = ACHIEVEMENTS.map((a) => {
  text[`progress.ach.${a.id}.title`] = a.title;
  text[`progress.ach.${a.id}.desc`] = a.desc;
  const source = ['stat', 'set', 'save', 'count'].find((k) => a[k]);
  return {
    id: a.id,
    category: a.cat,
    // the per-playthrough sets of the JavaScript game ('save') are ordinary sets here
    kind: source ? (source === 'save' ? 'set' : source) : 'once',
    key: source ? a[source] : undefined,
    goal: a.goal,
    unit: a.unit,
    piece: ACHIEVEMENT_PIECES[a.id],
    hidden: a.hidden || undefined,
    medal: a.medal || undefined,
    retired: a.retired || undefined,
  };
});

const rows = (list) => '[\n' + list.map((x) => '  ' + JSON.stringify(x)).join(',\n') + '\n ]';
writeFileSync(
  new URL('achievements.json', import.meta.url),
  `{\n "categories": ${rows(categories)},\n "achievements": ${rows(achievements)}\n}\n`,
);
const sorted = Object.fromEntries(Object.entries(text).sort(([a], [b]) => (a < b ? -1 : 1)));
writeFileSync(new URL('../../text/progress.nl.json', import.meta.url), JSON.stringify(sorted, null, 1) + '\n');
console.log(`${achievements.length} achievements, ${Object.keys(text).length} texts`);
process.exit(0);
