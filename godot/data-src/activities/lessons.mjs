// Regenerates lessons.json (the twenty flight lessons with their measured courses, over flat ground) from the
// JavaScript game. Run with node from anywhere.
import { writeFileSync, readFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const R = await import(new URL('../../../game/js/vliegschoolrules.js', here));
const plekken = JSON.parse(readFileSync(new URL('../../../game/vliegplekken.json', here), 'utf8'));
const DEALER = plekken.eelde;
const sx = DEALER.x + Math.cos(1.2) * 70,
  sy = DEALER.y + Math.sin(1.2) * 70;
const strip = { x: sx, y: sy, heading: 0, length: 520, width: 34, point: (u, v = 0) => ({ x: sx + u, y: sy + v }) };
const env = {
  plekken,
  eelde: DEALER,
  strip,
  pad: { x: 1774.82, y: 9945.78, r: 6, z: 0.12 },
  ground: () => 0,
  roofAt: () => 0,
};

const textFile = new URL('../../text/activities.lessons.nl.json', here);
const texts = {};
const NAMES = {
  soort: 'kind',
  tijd: 'seconds',
  ringen: 'rings',
  voorbij: 'past',
  merk: 'mark',
  baan: 'strip',
  veilig: 'safe',
  molens: 'mills',
  regels: 'limits',
  veld: 'field',
  poorten: 'gates',
  marge: 'margin',
  cirkel: 'circle',
  nodig: 'needed',
  hoogte: 'target',
  koersen: 'bearings',
  houd: 'hold',
  perKoers: 'perBearing',
  grond: 'grounded',
  hoek: 'angle',
  lengte: 'length',
  breed: 'width',
  naam: 'name',
  kant: 'side',
  hoog: 'ceiling',
  breedte: 'width',
};
const english = (v) =>
  Array.isArray(v)
    ? v.map(english)
    : v && typeof v === 'object'
      ? Object.fromEntries(Object.entries(v).map(([k, x]) => [NAMES[k] ?? k, english(x)]))
      : v;
const lessons = R.LESSEN.map((l) => {
  const track = R.bouwBaan(l, env);
  if (!track) throw new Error('no track for ' + l.id);
  texts[`activities.lesson.${l.id}.title`] = l.titel;
  texts[`activities.lesson.${l.id}.goal`] = l.kort;
  if (track.baan) track.baan = { x: sx, y: sy, heading: 0, length: 520, width: 34 };
  return { id: l.id, helicopter: l.kist === 'heli', thresholds: l.grenzen, track: english(track) };
});
writeFileSync(new URL('lessons.json', here), JSON.stringify(lessons) + '\n');
writeFileSync(textFile, JSON.stringify(texts, null, 2) + '\n');
console.log(lessons.length, 'lessons');
