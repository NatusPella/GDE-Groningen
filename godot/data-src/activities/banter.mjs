// Regenerates banter.json (lines per activity and moment) and text/activities.banter.nl.json from the
// JavaScript game: node godot/data-src/activities/banter.mjs
import { writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const js = (m) => import(new URL(`../../../game/js/${m}.js`, here));
const [a, b, c, { ACTIVITEIT_SFEER }] = await Promise.all(
  ['minigamelines', 'minigamelines2', 'minigamelines3', 'activiteitensfeer'].map(js),
);

const sets = {
  discgolf: a.DISC_LINES,
  pitchputt: a.PUTT_LINES,
  skate: a.SKATE_LINES,
  race: a.KART_LINES,
  penalty: a.PENALTY_LINES,
  swim: b.POOL_LINES,
  climb: b.CLIMB_LINES,
  ski: b.SKI_LINES,
  carillon: c.CARILLON_LINES,
  pancake: c.PANNENKOEK_LINES,
  fishing: c.HENGEL_LINES,
  walk: c.WANDEL_LINES,
  discext: c.DISCEXT_LINES,
};
const { CARBID_LINES } = await js('funlines');
// two farmers: the speaker is part of the line, the set itself has no name
const carbid = { who: '' };
for (const [who, moments] of Object.entries(CARBID_LINES))
  for (const [moment, list] of Object.entries(moments))
    if (Array.isArray(list)) {
      carbid[moment] ??= [];
      carbid[moment].push(...list.map((t) => `${who}: ${t}`));
    }
sets.carbid = carbid;
const texts = {},
  counts = {};
for (const [set, lines] of Object.entries(sets)) {
  if (lines.who) texts[`activities.banter.${set}.who`] = lines.who;
  counts[set] = {};
  for (const [moment, list] of Object.entries(lines)) {
    if (!Array.isArray(list)) continue;
    counts[set][moment] = list.length;
    list.forEach((t, i) => {
      texts[`activities.banter.${set}.${moment}.${i}`] = t;
    });
  }
}
for (const [id, s] of Object.entries(ACTIVITEIT_SFEER)) {
  texts[`activities.sfeer.${id}`] = s.naam;
  s.toon.forEach((t, i) => {
    texts[`activities.sfeer.${id}.${i}`] = t;
  });
}
writeFileSync(new URL('banter.json', here), JSON.stringify(counts) + '\n');
writeFileSync(new URL('../../text/activities.banter.nl.json', here), JSON.stringify(texts, null, 2) + '\n');
console.log(
  Object.values(counts)
    .flatMap((s) => Object.values(s))
    .reduce((x, y) => x + y, 0),
  'lines,',
  Object.keys(ACTIVITEIT_SFEER).length,
  'moods',
);
