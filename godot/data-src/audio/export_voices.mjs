// Writes voice.json and ../../text/voice.nl.json: every recorded line pool of the JavaScript game that is not already
// part of the story or radio data, keyed by the situation that says it. The game code (Audio/Pure/Voice*.cs) holds the rules.
// Run from anywhere: node godot/data-src/audio/export_voices.mjs
import { writeFileSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const root = new URL('../../../', import.meta.url);
const js = (f) => import(new URL('game/js/' + f, root));
const source = (f) => readFileSync(new URL('game/js/' + f, root), 'utf8');

// a table inside a module that node cannot import (it pulls in three.js): cut out of the source and evaluated
function literal(file, marker, from = 0) {
  const text = source(file);
  let i = text.indexOf(marker, from);
  if (i < 0 && marker.startsWith('export ')) i = text.indexOf(marker.slice(7), from);
  if (i < 0) throw new Error(`${file}: ${marker} not found`);
  while (text[i] !== '[' && text[i] !== '{') i++;
  const start = i;
  for (let depth = 0, quote = null; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') quote = c;
    else if (c === '/' && text[i + 1] === '/') i = text.indexOf('\n', i);
    else if (c === '[' || c === '{') depth++;
    else if ((c === ']' || c === '}') && --depth === 0) break;
  }
  const dummy = new Proxy(function () {}, {
    get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : dummy),
    apply: () => dummy,
  });
  const scope = new Proxy(
    {},
    { has: (t, k) => !(k in globalThis), get: (t, k) => (k === Symbol.unscopables ? undefined : dummy) },
  );
  return new Function('scope', `with (scope) { return (${text.slice(start, i + 1)}); }`)(scope);
}

const text = {};
const key = (line) => {
  const id = 'voice.l.' + createHash('sha1').update(line).digest('hex').slice(0, 10);
  text[id] = line;
  return id;
};
const pools = {};
// who: manifest speakers that may say the line ('~m'/'~f' are the bubble voices)
// recorded, but about winter (constitution 3): these stay out
const WINTER = /oud en nieuw|elfstedentocht/i;
const add = (pool, who, lines) => {
  for (const line of [lines].flat()) {
    if (typeof line !== 'string' || line.includes('{') || WINTER.test(line)) continue;
    // biome-ignore lint/suspicious/noAssignInExpressions: bewust in dit exportscript; herschrijven verandert niets aan de uitvoer
    (pools[pool] ??= []).push({ t: key(line), w: [who].flat().join(',') });
  }
};
const HERO = ['Tammo', 'Anita'];
const BUBBLE = ['~m', '~f'];
const ALIAS = {
  T: 'Tammo',
  A: 'Anita',
  V: 'Rikus',
  Tessa: 'Anita',
  J: 'Jelle Terpstra',
  W: 'Schipper Wiebe (megafoon)',
  G: 'Tammo (gids)',
  t: 'Tammo',
};
const who = (w) => ALIAS[w] ?? w;

// --- careers (loopbaanbarks.js): after work, by trade and level ---
const { BARKS } = await js('loopbaanbarks_data.js');
for (const [trade, levels] of Object.entries(BARKS))
  for (const [level, list] of Object.entries(levels)) add(`career.${trade}.${level}`, HERO, list);

// --- side jobs ---
const JOB_LINES = literal('sidejobvoice.js', 'export const JOB_LINES = ');
for (const id of ['bezorger', 'taxi', 'bus', 'rondvaart', 'fietsdepot', 'verhuizing']) {
  const s = source(`sidejob_${id}.js`);
  const boss = s.match(/boss: '([^']+)'/)[1];
  add(`job.${id}.intro`, boss, literal(`sidejob_${id}.js`, 'intro: '));
  for (const [kind, list] of Object.entries(JOB_LINES[id]))
    add(
      `job.${id}.${kind}`,
      boss,
      list.map((l) => l.t),
    );
}
for (const [speaker, kinds] of Object.entries(literal('sidejobvoice.js', 'export const DUO_JOB_LINES = ')))
  for (const [kind, list] of Object.entries(kinds))
    add(
      `jobduo.${kind}`,
      speaker,
      list.map((l) => l.t),
    );
for (const sight of literal('sidejob_rondvaart.js', 'const SIGHTS = ')) add('job.rondvaart.sight', HERO, sight.lines);
const strings = (file, re) => [...source(file).matchAll(re)].map((m) => new Function(`return ${m[1]}`)());
add('customer.taxi.hail', BUBBLE, strings('sidejob_taxi.js', /hail: ('(?:[^'\\]|\\.)*')/g));
add('customer.taxi.done', BUBBLE, strings('sidejob_taxi.js', /done: ('(?:[^'\\]|\\.)*')/g));
add('customer.fietsdepot.protest', BUBBLE, literal('sidejob_fietsdepot.js', 'const PROTEST_LINES = '));
add('customer.fietsdepot.win', BUBBLE, [
  ...literal('sidejob_fietsdepot.js', 'const WIN_LINES = '),
  'En blijf van mijn fiets af, hè!',
]);
add(
  'customer.verhuizing.hello',
  BUBBLE,
  literal('sidejob_verhuizing.js', 'const STUDENTS = ').map((s) => s.hello),
);
add('customer.verhuizing.thanks', BUBBLE, literal('sidejob_verhuizing.js', 'const THANKS = '));
add('customer.verhuizing.broken', BUBBLE, literal('sidejob_verhuizing.js', 'const BROKEN = '));
add('customer.verhuizing.van', BUBBLE, ['Daar is mijn busje! Voorzichtig, hè!', 'Ik fiets er wel achteraan!']);
add('customer.bezorger.cook', BUBBLE, literal('sidejob_bezorger.js', 'const COOK_LINES = '));
add('customer.bezorger.warm', BUBBLE, literal('sidejob_bezorger.js', 'const WARM_LINES = '));
add('customer.bezorger.late', BUBBLE, literal('sidejob_bezorger.js', 'const LUKE_LINES = '));
// biome-ignore lint/suspicious/noAssignInExpressions: bewust in dit exportscript; herschrijven verandert niets aan de uitvoer
for (let at = 0, s = source('sidejob_bus.js'), m = 'say(world, ped, pick('; (at = s.indexOf(m, at) + 1) > 0; ) {
  const list = literal('sidejob_bus.js', m, at - 1);
  add(list.includes('Mijn koffie!') ? 'customer.bus.bump' : 'customer.bus.thanks', BUBBLE, list);
}

// --- walkers and street figures ---
const P = 'pedestrians.js';
add('walker.scream', BUBBLE, literal(P, 'const SCREAMS = '));
add('walker.hurt', BUBBLE, literal(P, 'const HURT_LINES = '));
add('walker.bump', BUBBLE, literal(P, 'const BUMP_LINES = '));
add('walker.carbump', BUBBLE, literal(P, 'const CAR_BUMP_LINES = '));
add('walker.theft', BUBBLE, literal(P, 'const THEFT_LINES = '));
add('walker.biketheft', BUBBLE, literal(P, 'const BIKE_THEFT_LINES = '));
add('walker.film', BUBBLE, literal(P, 'const FILM_LINES = '));
add('walker.call', BUBBLE, Object.values(literal(P, 'const CALL_LINES = ')));
add('walker.police_coming', BUBBLE, ['Ze komen der aan!']);
add('walker.greet', BUBBLE, literal(P, 'const GREET_LINES = '));
const street = await js('streetbarks.js');
add('cop', '~m', street.COP_LINES);
add('mission.drunk', BUBBLE, literal('missionlanes.js', 'const DRUNK_LINES = '));
add('mission.charge', BUBBLE, literal('missionlanes.js', 'const CHARGE_LINES = '));
add('museum.guard', '~m', Object.values(literal('heist.js', 'export const GUARD_LINES = ')).flat());
add('figure.vendor', BUBBLE, literal('cityprops.js', 'const VENDOR_LINES = '));
add('figure.bike', BUBBLE, ['Alweer n fiets uut t Diep, joh!']);
const { LIFE_LINES } = await js('worldlifelines.js');
for (const [id, e] of Object.entries(LIFE_LINES))
  add(`life.${id}`, BUBBLE, [...e.mensen, ...Object.values(e.rol || {}).flat()]);
add('water.greet', BUBBLE, literal('seating3d.js', 'const GREET_LINES = '));
add('water.fast', BUBBLE, literal('seating3d.js', 'const GREET_FAST = '));
add('swim.hello', BUBBLE, literal('swimmers3d.js', 'const HELLO = '));
add('swim.careful', BUBBLE, literal('swimmers3d.js', 'const CAREFUL = '));
for (const [name, marker] of [
  ['ped', 'PED_LINES'],
  ['cop', 'COP_LINES'],
  ['food', 'FOOD_LINES'],
  ['coo', 'COO_LINES'],
])
  add(`pigeon.${name}`, name === 'cop' ? '~m' : BUBBLE, literal('pigeonmode.js', `const ${marker} = `));

// --- flavour of the world ---
const fl = await js('flavourlines.js');
add('flavour.nickname', BUBBLE, Object.values(fl.NICKNAME_BARKS).flat());
add('flavour.almosthome', BUBBLE, fl.BIJNA_THUIS);
add('flavour.kon_minder', BUBBLE, fl.KON_MINDER);
for (const ev of Object.values(fl.EVENT_DAYS)) add('flavour.eventday', BUBBLE, ev.barks);
add('flavour.park', BUBBLE, fl.PLANTSOEN_BARKS);
add('flavour.horse', BUBBLE, fl.PEERD_BARKS);
add('flavour.supporters', BUBBLE, fl.SUPPORTER_CHANTS);
add('flavour.gps_ring', 'Navigatie', fl.RING_ZUID_GPS);
for (const [cow, line] of Object.values(fl.COW_FEED).flat()) add('flavour.cow', 'Koe ' + cow, line);
add('flavour.nightshift', 'Rikus', Object.values(fl.NACHTSTREEK_STORY));
add('pigeon.anita', '~f', literal('pigeonspots.js', 'export const ANITA_NO_PIGEON = '));

// --- districts and landscape (cinematics.js): the narrator ---
for (const [name, lines] of Object.entries(literal('cinematics.js', 'const WIJK_LINES = ')))
  add(`wijk.${name}`, 'Rikus', lines);
add('wijk.*', 'Rikus', literal('cinematics.js', 'const WIJK_GENERIC = '));
add('landscape', 'Rikus', strings('cinematics.js', /lines: \[\{ speaker: '', text: ('(?:[^'\\]|\\.)*')/g));

// --- games ---
const pl = await js('padellines.js');
for (const table of [pl.PADEL_PAIR, pl.PADEL_TWINS])
  for (const sp of Object.values(table))
    for (const [kind, list] of Object.entries(sp))
      if (Array.isArray(list)) add(`padel.${kind}`, sp.female ? '~f' : '~m', list);
const fun = await js('funlines.js');
for (const [game, table, cast] of [
  ['carbid', fun.CARBID_LINES, fun.CARBID_CAST],
  ['kermis', fun.KERMIS_LINES, fun.KERMIS_CAST],
])
  for (const [name, kinds] of Object.entries(table))
    for (const [kind, list] of Object.entries(kinds)) add(`${game}.${kind}`, cast[name].female ? '~f' : '~m', list);
add('kermis.bump', BUBBLE, [...fun.BOTS_BUMPED, ...fun.BOTS_HIT]);
for (const kinds of Object.values(fun.KERMIS_TWINS)) add('kermis.twins', '~m', Object.values(kinds).flat());

// --- after the story: Jelle, the snack wagon, the cow ---
const pg = await js('pg_lines.js');
add('jelle.greet', pg.JELLE, pg.JELLE_LINES.greet);
for (const [id, kinds] of Object.entries(pg.JELLE_LINES))
  if (id !== 'greet') for (const [kind, list] of Object.entries(kinds)) add(`jelle.${kind}`, pg.JELLE, list);
for (const lines of Object.values(pg.INTROS)) for (const [k, line] of lines) add('jelle.intro', who(k), line);
for (const [kind, by] of Object.entries(pg.FJORD_DUO))
  for (const [k, list] of Object.entries(by)) add(`wagon.${kind}`, who(k), list);
for (const [kind, list] of Object.entries(pg.FJORD_BUBBLES)) add(`wagon.customer.${kind}`, BUBBLE, list);
const om = await js('ommelandlines.js');
const omWho = (w) => (w === om.DUO ? HERO : [who(w)]);
for (const end of [...om.WORLD_ENDS, om.WORLD_END_FINAL]) add('worldend', omWho(end.who), end.text);
for (const [village, v] of Object.entries(om.VILLAGES))
  for (const part of [v.special, v.amenity])
    if (part?.who && part.lines) add(`village.${v.name ?? village}`, omWho(part.who), Object.values(part.lines));
for (const [kind, list] of Object.entries(om.KOE_LINES)) {
  if (kind === 'duo') add('koe.duo', HERO, Object.values(list).flat());
  else if (kind === 'greet' || kind === 'thanks') add(`koe.${kind}`, who(om.KOE_WHO.J), list);
  else for (const [k, line] of list) add(`koe.${kind}`, who(om.KOE_WHO[k]), line);
}
for (const l of om.KOE_CALL) add('call.koe', who(l.speaker), l.text);

// --- cards, phone ---
const cards = await js('cardlines.js');
for (const l of cards.CARD_LINES) add('card', HERO, l.say);
const sms = await js('smsvoice.js');
const hintWho = (line) => (/\bTessa\b/.test(line) ? 'Tammo' : /\bTammo\b|mijn Fjord/.test(line) ? 'Anita' : HERO);
for (const line of cards.COMPANION_CARDS) add('card.companion', hintWho(line), sms.cardSpoken(line));
for (const r of (await js('ovhintlines.js')).OV_HINT_LINES) add('hint.transit', HERO, sms.cardSpoken(r.say));
for (const [id, { speaker, lines }] of Object.entries(sms.SMS_SAY)) add(`sms.${id}`, speaker, lines);
add('call.henk', 'Henk', Object.values(literal('garages.js', 'const HENK_CALL = ')));
for (const l of literal('postgame.js', 'const INVITE_CALL = '))
  add('call.invite', typeof l.speaker === 'string' ? l.speaker : pg.JELLE, l.text);
const phone = source('phonefeed.js');
const jelle = phone.indexOf('function jelleTalk');
// biome-ignore lint/suspicious/noAssignInExpressions: bewust in dit exportscript; herschrijven verandert niets aan de uitvoer
for (let at = jelle; (at = phone.indexOf('line: pick(', at) + 1) > 0 && at < phone.indexOf('function mamTalk'); )
  add('call.jelle', 'Jelle Terpstra', literal('phonefeed.js', 'line: pick(', at - 1));

// --- football commentary (templates with a name stay subtitles) ---
const commentary = [
  (await js('voetbalcommentaardata.js')).COMMENTAAR,
  (await js('voetbalcommentarycareer.js')).COMMENTAAR_CARRIER,
  (await js('voetbalcommentaaromroep.js')).COMMENTAAR_OMROEP,
];
for (const table of commentary)
  for (const [kind, pool] of Object.entries(table)) {
    add(`commentary.${kind}`, 'Hilbrand', pool.h || []);
    add(`commentary.${kind}`, 'Roelie', pool.r || []);
  }

// --- the companion reads the goal of a mission stage (missions*.js "say" next to "label") ---
const hints = {};
const quoted = String.raw`('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*")`;
const evaluate = (s) => new Function(`return ${s}`)();
const missionFiles = readdirSync(new URL('game/js/', root))
  .filter((f) => /^missions\w*\.js$/.test(f))
  .sort()
  .map((f) => new URL('game/js/' + f, root));
missionFiles.push(new URL('godot/tools/story/missions.mjs', root), new URL('godot/tools/story/defs.mjs', root));
for (const file of missionFiles) {
  const s = readFileSync(file, 'utf8');
  for (const m of s.matchAll(new RegExp(String.raw`\bsay: ${quoted}`, 'g'))) {
    const before = s.slice(Math.max(0, m.index - 600), m.index);
    const labels = [...before.matchAll(new RegExp(String.raw`\blabel: ${quoted}`, 'g'))];
    if (!labels.length || /\}\s*,\s*\n/.test(before.slice(labels.at(-1).index))) continue;
    const line = evaluate(m[1]);
    const label = evaluate(labels.at(-1)[1]);
    if (hints[label]) continue;
    hints[label] = key(line);
    add('hint.stage', hintWho(line), line);
  }
}

// --- the flat and the neighbourhood (dayroutine.js) ---
const day = await js('dayroutine.js');
const { STEPS } = await js('storyarc_nieuw.js');
const dayLines = (f) => f.regels.map(([w, line]) => ({ w: who(w), t: key(line) }));
const routine = {
  days: day.GEWONE_DAGEN.map((f) => ({ id: f.id, part: f.deel, after: f.na, lines: dayLines(f) })),
  flashbacks: day.FLASHBACKS.map((f) => ({ id: f.id, after: f.na, lines: dayLines(f) })),
  steps: STEPS.map((s) => s.id),
};

// --- banter in the car (banterlines.js) ---
const banter = await js('banterlines.js');
const talk = (lines) => lines.map(([w, line]) => ({ w: who(w), t: key(line) }));
const exchanges = banter.BANTER.filter((x) => !x.lines.some(([, line]) => WINTER.test(line))).map((x) => ({
  id: x.id,
  trigger: x.trigger,
  needs: [x.needs ?? []].flat(),
  until: [x.until ?? []].flat(),
  lines: talk(x.lines),
}));
const reactions = Object.fromEntries(Object.entries(banter.REACTIONS).map(([k, list]) => [k, talk(list)]));

// --- air traffic control (atcdata.js) ---
const atc = await js('atcdata.js');
const radio = Object.fromEntries(
  Object.entries(atc.SETS).map(([k, s]) => [
    k,
    { who: s.speaker, emergency: s.prio === 'emergency', lines: s.lines.map(key) },
  ]),
);

// --- landmarks banter talks about (stad.json) ---
const stad = JSON.parse(readFileSync(new URL('game/stad.json', root), 'utf8'));
const wanted = new Set(banter.BANTER.filter((x) => x.trigger.startsWith('place:')).map((x) => x.trigger.slice(6)));
const places = {};
(function walk(o) {
  if (Array.isArray(o)) o.forEach(walk);
  else if (o && typeof o === 'object') {
    const n = o.name ?? o.naam;
    if (wanted.has(n) && 'x' in o && !places[n]) places[n] = [o.x, o.y];
    Object.values(o).forEach(walk);
  }
})(stad);

// --- where the towers and heli spots are (atc.js stations) ---
const fields = JSON.parse(readFileSync(new URL('game/vliegplekken.json', root), 'utf8'));
const { wgsToWorld } = await js('rdnew.js');
const spot = ([lat, lon]) => wgsToWorld(lat, lon).map((v) => Math.round(v * 10) / 10);
const stations = {
  eelde: [fields.eelde.x, fields.eelde.y],
  lauwersoog: spot([53.4047, 6.2058]),
  eemshaven: spot([53.4395, 6.835]),
  umcg: spot([53.2221, 6.5765]),
};
for (const f of fields.velden) stations[f.naam.toLowerCase()] = [f.x, f.y];

// speaker names on screen
const speakers = new Set([
  ...Object.values(pools).flatMap((p) => p.flatMap((l) => l.w.split(','))),
  ...exchanges.flatMap((x) => x.lines.map((l) => l.w)),
  ...[...routine.days, ...routine.flashbacks].flatMap((f) => f.lines.map((l) => l.w)),
  atc.WESSEL,
  atc.MARIT,
]);
const slug = (name) =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
for (const s of speakers) if (!s.startsWith('~')) text['voice.who.' + slug(s)] = s === 'Anita' ? 'Tessa' : s;

text['voice.who.passerby'] = 'Voorbijganger';
const sorted = (o) =>
  Object.fromEntries(
    Object.keys(o)
      .sort()
      .map((k) => [k, o[k]]),
  );
const out = (path, value) => writeFileSync(new URL(path, import.meta.url), value + '\n');
// one line per entry keeps the diffs readable and the file small
const compact = (o) =>
  '{\n' +
  Object.entries(o)
    .map(([k, v]) => ` ${JSON.stringify(k)}: ${JSON.stringify(v)}`)
    .join(',\n') +
  '\n}';
out(
  'voice.json',
  compact({ pools: sorted(pools), hints, routine, banter: exchanges, reactions, atc: radio, places, stations }),
);
out('../../text/voice.nl.json', JSON.stringify(sorted(text), null, 1));
console.log(
  `${Object.keys(pools).length} pools, ${Object.keys(text).length} texts, ${Object.keys(hints).length} stage hints, ${exchanges.length} exchanges`,
);
