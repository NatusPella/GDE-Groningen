// The cards of the end credits and the dedication behind them (game/js/story.js playCredits).
// Usage: node godot/tools/story/ending.mjs. Writes data-src/story/ending.json and text/story.ending.nl.json.
import fs from 'node:fs';

const root = new URL('../../../', import.meta.url);
const load = (name) => import(new URL('game/js/' + name, root).href);
const { THIRD_PARTY_CARDS } = await load('credits.js');
const { REMEMBRANCE: R } = await load('beppe_texts.js');

// the look back is a constant of story.js, which only runs in the game
const source = fs.readFileSync(new URL('game/js/story.js', root), 'utf8');
const literal = source.match(/const TERUGBLIK = (\[[\s\S]*?\n\]);/);
if (!literal) throw new Error('TERUGBLIK is gone from story.js');
const lookBack = new Function('return ' + literal[1])();

const text = {};
const key = (id, value) => {
  text[id] = value;
  return id;
};
const card = (id, big, small, seconds) => ({
  big: key(`credits.end.${id}.big`, big),
  ...(small ? { small: key(`credits.end.${id}.small`, small) } : {}),
  seconds,
});

// what this port is built with replaces the cards about the web game's libraries
const OWN = [
  ['Godot Engine', 'MIT-licentie · godotengine.org'],
  ['Phosphor Icons', 'alle iconen (MIT-licentie) · phosphoricons.com'],
];
const names = THIRD_PARTY_CARDS.filter(([big]) => !/three\.js|Phosphor/.test(big));
names.splice(names.length - 1, 0, ...OWN);

write('data-src/story/ending.json', {
  format: 1,
  title: card('title', 'Wij tweeën vóór Grunn.', 'GDE Groningen – Zomer vol misdaad', 5),
  lookBack: lookBack.map(([big, small], n) => card('back' + n, big, small, 3.2)),
  names: names.map(([big, small], n) => card('name' + n, big, small, 3.2)),
  closing: [
    card('end', 'Einde', 'Grunn is van jou', 4),
    card('memory', R.title, R.body, 4.5),
    card('her', `Zij: “${R.her.fries}”`, R.her.nl, 4.8),
    card('hope', `Ik: “${R.hope}”`, null, 4.6),
    card('certain', `Ik: “${R.certain}”`, null, 4.8),
    card('eat', R.closing.fries, R.closing.nl, 4.5),
  ],
});
write(
  'text/story.ending.nl.json',
  Object.fromEntries(
    Object.entries({
      ...text,
      'story.ui.credits': 'Aftiteling bekijken',
      'credits.end.skip': 'Spatie of klik: verder. Esc: overslaan',
      'credits.end.stat.driven': '{0} km gereden',
      'credits.end.stat.driven.small': 'De rode auto rijdt nauwelijks, zeiden ze',
      'credits.end.stat.sailed': '{0} km gevaren',
      'credits.end.stat.sailed.small': 'Wiebe schreeuwde mee vanaf de wal',
      'credits.end.stat.trains': '{0} treinritten',
      'credits.end.stat.trains.small': 'Op tijd. Meestal',
    }).sort(([a], [b]) => a.localeCompare(b)),
  ),
);
function write(path, data) {
  fs.writeFileSync(new URL('godot/' + path, root), JSON.stringify(data, null, 1) + '\n');
}
console.log(`${lookBack.length} look-back cards, ${names.length} name cards`);
