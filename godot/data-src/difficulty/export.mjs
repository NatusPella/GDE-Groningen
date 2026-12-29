// Writes options.json and ../../text/difficulty.nl.json from game/js/difficulty.js, which stays the source.
// Run from anywhere: node godot/data-src/difficulty/export.mjs
import { writeFileSync } from 'node:fs';

const root = new URL('../../../', import.meta.url);
const d = await import(new URL('game/js/difficulty.js', root));

const options = d.OPTION_DEFS.map((o) => ({
  key: o.key,
  group: o.groep,
  world: o.scope === 'wereld',
  steps: o.stappen.map((s) => String(s.v)),
  presets: o.presets.map(String),
}));
const text = {};
for (const [id, label] of d.OPTION_GROUPS) text['difficulty.group.' + id] = label;
for (const o of d.OPTION_DEFS) {
  text[`difficulty.${o.key}.label`] = o.label;
  text[`difficulty.${o.key}.help`] = o.uitleg;
  for (const s of o.stappen) text[`difficulty.${o.key}.step.${s.v}`] = s.label;
}
for (const m of d.DIFFICULTY_MODES) {
  text['difficulty.level.' + m] = d.LEVEL_TEXT[m].naam;
  text[`difficulty.level.${m}.help`] = d.LEVEL_TEXT[m].uitleg;
}
writeFileSync(
  new URL('options.json', import.meta.url),
  '[\n' + options.map((o) => ' ' + JSON.stringify(o)).join(',\n') + '\n]\n',
);
const sorted = Object.fromEntries(Object.entries(text).sort(([a], [b]) => (a < b ? -1 : 1)));
writeFileSync(new URL('../../text/difficulty.nl.json', import.meta.url), JSON.stringify(sorted, null, 1) + '\n');
console.log(`${options.length} options, ${Object.keys(text).length} texts`);
process.exit(0);
