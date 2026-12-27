// Exports the living world of the JavaScript game: overheard talk, the fixed residents, the daily events, the
// chance encounters and finds per region, and the lines of the people behind a counter and in a crowd.
//   node godot/tools/life/convert.mjs
// Writes godot/data-src/life/{gebabbel,residents,events,region}.json and godot/text/living.nl.json.
// The lines of the file banks (barks, banter, village and world end talk) come from tools/story/talk.mjs.
import fs from 'node:fs';
import assert from 'node:assert';

const root = new URL('../../../', import.meta.url);
const load = (name) => import(new URL('game/js/' + name, root).href);
const gebabbel = await load('gebabbel.js');
const residents = await load('residents.js');
const bekenden = await load('bekenden.js');
const region = await load('regioleven.js');
const life = await load('worldlifelines.js');
const lifePlaces = (await load('worldlife.js')).LIFE_PLACES;
const { wgsToWorld } = await load('rdnew.js');

const text = {};
const key = (id, value) => {
  if (text[id] !== undefined && text[id] !== value) throw new Error(`text key ${id} used twice`);
  text[id] = value;
  return id;
};
const keys = (prefix, lines) => lines.map((line, i) => key(`${prefix}.${i}`, line));

// there are no minors in this game (owner's decision 19-12): these speakers and sentences are about adults here
const ADULTS = [
  ['Paardenmeisje', 'Amazone'],
  ['Moeder', 'Stalhouder'],
  ['Omdat het dan licht is, schat.', 'Omdat het dan licht is.'],
  ['Een kind vraagt: Waarom?', 'Een toerist vraagt: Waarom?'],
  ['Dat weet ieder kind.', 'Dat weet iedereen.'],
];
const SPEAKERS = { Kind: 'Strandgast' };
const adult = (s) => ADULTS.reduce((t, [from, to]) => t.replace(from, to), s);

// ---- overheard talk: only who speaks first or second matters, the bubble is over their head
const talk = gebabbel.GEBABBEL.map((g) => {
  const speakers = [];
  return {
    id: g.id,
    area: g.area,
    part: g.part,
    wet: g.wet,
    lines: g.lines.map(([who, line], i) => {
      const name = adult(SPEAKERS[who] ?? who);
      if (!speakers.includes(name)) speakers.push(name);
      return { who: Math.min(1, speakers.indexOf(name)), text: key(`living.talk.${g.id}.${i}`, adult(line)) };
    }),
  };
});

// ---- the 72 residents: trade and first name follow from the seed alone, so they can be said in their own words
const FIRST = [
  'Gerrit',
  'Annelies',
  'Wiebe',
  'Hilda',
  'Roelof',
  'Marijke',
  'Jelmer',
  'Fenna',
  'Sietse',
  'Roos',
  'Ate',
  'Lieke',
  'Harm',
  'Tineke',
  'Klaas',
  'Nienke',
  'Auke',
  'Geertje',
  'Bote',
  'Iris',
  'Menno',
  'Ellen',
  'Douwe',
  'Sanne',
  'Rienk',
  'Janna',
  'Jurre',
  'Wilma',
  'Egbert',
  'Hanneke',
  'Siebren',
  'Femke',
  'Tjeerd',
  'Anita',
  'Remco',
  'Yara',
  'Evert',
  'Mirjam',
  'Ruud',
  'Noor',
];
// a pool with one of everything gives the trades and names of the JavaScript roster
const spot = (x) => [{ x, y: 0 }];
const roster = residents.buildRoster({
  huis: spot(0),
  werk: spot(300),
  winkel: spot(200),
  horeca: spot(250),
  park: spot(150),
  school: spot(280),
  station: spot(400),
  uitgaan: spot(350),
});
assert.equal(roster.length, residents.RESIDENT_COUNT);
const archetypes = Object.entries(residents.ARCHETYPES).map(([id, a]) => ({
  id,
  weight: a.weight,
  work: a.work,
  from: a.shift?.[0] ?? null,
  to: a.shift?.[1] ?? null,
  satFrom: a.sat?.[0] ?? null,
  satTo: a.sat?.[1] ?? null,
  park: a.stam === 'park',
  goesOut: a.uit,
}));
const people = roster.map((r) => {
  assert(FIRST.includes(r.name));
  return { id: r.id, archetype: r.arche, text: key(`living.resident.${r.id}`, residents.residentGreeting(r, null)) };
});
const known = key('living.known.familiar', 'Moi! Jij weer.');
const goodFriends = keys('living.known.friend', ['Daar ben je weer!', 'Moi! Lang niet gezien?', 'Alles goed met je?']);
const clerk = {
  regular: keys('living.clerk.regular', bekenden.VAST_LINES),
  friend: keys('living.clerk.friend', bekenden.GOED_LINES),
  wanted: keys('living.clerk.wanted', bekenden.WANTED_LINES),
  shady: keys('living.clerk.shady', bekenden.SHADY_LINES),
};

// ---- the daily events with people; the animals have no figures here yet
const events = Object.entries(life.LIFE_LINES).map(([id, t]) => ({
  id,
  lines: keys(`living.event.${id}`, t.mensen),
  extra: keys(`living.event.${id}.role`, Object.values(t.rol).flat()),
}));
const places = Object.fromEntries(Object.entries(lifePlaces).map(([id, p]) => [id, [p.x, p.y]]));

// ---- per region: chance encounters and things to find
const at = ([lat, lon]) => wgsToWorld(lat, lon).map((v) => +v.toFixed(1));
const streken = region.STREKEN.map((s) => ({ id: s.id, name: key(`living.region.${s.id}`, s.name) }));
const encounters = region.ENCOUNTERS.map((e) => ({
  id: e.id,
  region: e.streek,
  from: e.hours[0],
  to: e.hours[1],
  weight: e.weight,
  reward: e.reward,
  who: key(`living.meet.${e.id}.who`, e.who),
  lines: e.lines.map((l, i) => key(`living.meet.${e.id}.${i}`, adult(l))),
}));
const finds = region.FINDS.map((f) => {
  const [x, y] = at(f.at);
  return {
    id: f.id,
    region: f.streek,
    secret: f.kind === 'geheim',
    x,
    y,
    r: f.r,
    name: key(`living.find.${f.id}.name`, f.name),
    text: key(`living.find.${f.id}.text`, adult(f.text)),
  };
});

// nothing about a minor slips through
for (const [id, value] of Object.entries(text))
  assert(!/\b(kind|kinderen|meisje|jongetje|schoolkind)\b/i.test(value), `${id}: ${value}`);

key('living.region.onderweg', 'Onderweg');
key('living.reason.gift', 'Cadeautje');
key('living.find.done', 'Gevonden');
key('living.find.secret', 'Geheim gevonden');
const write = (path, data) => {
  fs.mkdirSync(new URL('godot/' + path.slice(0, path.lastIndexOf('/') + 1), root), { recursive: true });
  fs.writeFileSync(new URL('godot/' + path, root), JSON.stringify(data, null, 1) + '\n');
};
write('data-src/life/gebabbel.json', { format: 1, talk });
write('data-src/life/residents.json', { format: 1, archetypes, people, known, goodFriends, clerk });
write('data-src/life/events.json', { format: 1, places, events });
write('data-src/life/region.json', { format: 1, regions: streken, encounters, finds });
write('text/living.nl.json', Object.fromEntries(Object.entries(text).sort(([a], [b]) => a.localeCompare(b))));
console.log(
  `talk ${talk.length} conversations, ${talk.reduce((n, t) => n + t.lines.length, 0)} lines; residents ${people.length}, ${archetypes.length} trades`,
);
console.log(
  `events ${events.length}; regions ${streken.length}, encounters ${encounters.length}, finds ${finds.length}; ${Object.keys(text).length} texts`,
);
