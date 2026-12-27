// Regenerates clubs.json and the club names in text/football.nl.json from the JavaScript game (node, from anywhere).
import { writeFileSync, readFileSync } from 'node:fs';
const here = new URL('.', import.meta.url);
const js = (m) => import(new URL(`../../../game/js/${m}.js`, here));
const [clubs, rules, players, parks, rank, beats, parkData, story] = await Promise.all(
  [
    'voetbalclubs',
    'voetbalrules',
    'voetbalplayers',
    'voetbalparken',
    'footballrank',
    'voetbalbeats',
    'voetbalparkendata',
    'footballstory',
  ].map(js),
);
const fields = JSON.parse(readFileSync(new URL('../../../game/voetbalvelden.json', here), 'utf8')).velden;

// keys added by hand to the text file stay; what is generated below overrides them
const texts = JSON.parse(readFileSync(new URL('../../text/football.nl.json', here), 'utf8'));
for (const [key, value] of Object.entries(JSON.parse(readFileSync(new URL('text.base.nl.json', here), 'utf8'))))
  texts[key] ??= value;
// the lower division is the eight village clubs nearest to the club of the story, each at its own sports park
const index = parks.makeParkIndex(parkData.default);
const local = parks.localDivision(index, story.storyHome(index)).clubs;
rules.zetFormaat('groot');
const pitch = { B: rules.PITCH.B, L: rules.PITCH.L };
const round = (v) => Math.round(v * 100) / 100;
const park = (c) => {
  const at = parks.pitchPlacement(c.park, pitch, fields);
  return { place: c.plaats, x: round(at.x), y: round(at.y), angle: round(at.angle) };
};
// the made-up clubs of before the parks stay known, so an older save still loads
const retired = parks.fallbackIndex().clubs.map((c) => ({ ...c, division: 'talent', park: undefined }));
const all = [
  ...clubs.CLUBS,
  ...local.map((c) => ({ ...c, division: 'talent', park: park(c) })),
  ...clubs.EUROPE_CLUBS,
];
for (const c of [...all, ...retired]) texts[`football.club.${c.id}`] = c.naam;
for (const [id, t] of Object.entries(players.TALENTS)) texts[`football.talent.${id}`] = t.naam;

const formations = {};
for (const [format, size] of [
  ['klein', 5],
  ['groot', 11],
]) {
  rules.zetFormaat(format);
  formations[size] = rules.formationList(format).map((s) => ({ role: s.rol, u: s.u, d: s.d }));
}
// the story beats and the moments of each rank; {wie} is who speaks, the partner of the career player
for (const b of beats.BEATS)
  for (const who of ['anita', 'tammo'])
    texts[`football.beat.${b.id}.${who === 'anita' ? 'tessa' : 'tammo'}`] = `${b[who].wie}: ${b[who].tekst}`;
for (const r of rank.RANK_SCENES)
  r.regels.forEach(([wie, tekst], i) => {
    texts[`football.rank.${r.rang}.${i}`] = `${wie === 'Anita' ? 'Tessa' : wie}: ${tekst}`;
  });
const club = (c) => ({
  id: c.id,
  division: c.division,
  strength: c.sterkte,
  budget: c.budget,
  shirt: c.shirt,
  shorts: c.broek,
  keeper: c.keeper,
  pattern: c.patroon,
  accent: c.accent,
  ...(c.park && { park: c.park }),
});
writeFileSync(
  new URL('clubs.json', here),
  JSON.stringify({
    clubs: all.map(club),
    retired: retired.map(club),
    rankLines: Object.fromEntries(rank.RANK_SCENES.map((r) => [r.rang, r.regels.length])),
    formations,
    firstNames: players.NAME_POOL.first,
    lastNames: players.NAME_POOL.last,
  }) + '\n',
);
writeFileSync(new URL('../../text/football.nl.json', here), JSON.stringify(texts, null, 2) + '\n');
console.log(all.length, 'clubs');
