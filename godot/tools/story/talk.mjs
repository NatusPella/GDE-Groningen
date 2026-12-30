// Exports the text of the JavaScript game that is not part of the story steps: mission instructions, the diary,
// the talk of Tammo and Tessa on the road and the context lines. Run it after convert.mjs:
//   node godot/tools/story/talk.mjs
// Writes godot/data-src/talk/{briefing,diary,banter,lines}.json and godot/text/{talk,barks}.nl.json.
import fs from 'node:fs';
import { register } from 'node:module';
import { godotOrder, GODOT_OUTROS } from './godot-order.mjs';
register('./stub-hook.mjs', import.meta.url);

const root = new URL('../../../', import.meta.url);
const game = new URL('game/', root);
const load = (name) => import(new URL('js/' + name, game).href);
const readJson = (url) => JSON.parse(fs.readFileSync(url));

const arc = await load('storyarc_nieuw.js');
const nieuw = await load('missions_nieuw.js');
const defs = await load('missions_defs.js');
const storytext = await load('storytext.js');
const script = readJson(new URL('storydata/script.json', game));
storytext.setStoryData(script);
const BANKS = ['story', 'lines', 'banter', 'loopbaan', 'dayroutine', 'jobs'];
const manifests = Object.fromEntries(
  BANKS.map((b) => [b, readJson(new URL(`audio/voicelines/${b}/manifest.json`, game))]),
);

// ---- text tables

const known = readJson(new URL('godot/text/story.nl.json', root));
const talk = {},
  barks = {};
const put = (table, id, value) => {
  if (table[id] !== undefined && table[id] !== value) throw new Error(`text key ${id} used twice`);
  table[id] = value;
  return id;
};
const key = (id, value) => put(talk, id, value);
const slug = (name) =>
  String(name)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const NAMES = { T: 'Tammo', A: 'Tessa', Anita: 'Tessa' };
const speaker = (who) => {
  const name = NAMES[who] ?? who;
  const id = 'speaker.' + slug(name);
  if (known[id] !== undefined) return id;
  // the first spelling of a name counts
  talk[id] ??= name;
  return id;
};

// the recording under "<voice>|<text>", like the JavaScript game finds it
function clip(voice, text, banks = BANKS) {
  for (const bank of banks) {
    const found = manifests[bank][`${voice}|${text}`];
    if (found) return { clip: `audio/voicelines/${bank}/${found.src}`, seconds: +found.dur.toFixed(2) };
  }
  return null;
}
const seconds = (text) => +storytext.readingTime(text).toFixed(2);

// ---- mission instructions

const map = { graph: null, spawnZ: () => 0 },
  spot = (x, y) => ({ x, y });
const list = [
  ...defs.buildDefsVoorMuseum({ map, walk: spot, drive: spot }),
  ...defs.buildDefsNaMuseum({ map, walk: spot, drive: spot }),
  ...nieuw.buildNieuwDefs({ map, walk: spot, drive: spot, models: {} }),
];
nieuw.applyNieuw(list);
const beats = await load('missionbeats.js');

const acts = [1, 2, 3, 4, 5, 6].flatMap((n) => readJson(new URL(`godot/data-src/story/act${n}.json`, root)).steps);
const unplaced = [];
const missions = {};
for (const step of arc.STEPS.filter((s) => s.kind === 'mission')) {
  const def = list.find((d) => d.label === step.title);
  const built = acts.find((s) => s.id === step.id);
  if (!def || !built) continue;
  const stages = new Map();
  const at = (index) => stages.get(index) ?? stages.set(index, { stage: index }).get(index);
  const k = `brief.${step.id}`;
  const first = Math.max(
    0,
    built.stages.findIndex((s) => s.kind !== 'scene'),
  );
  const out = {};

  const card = (index, kaart) => {
    if (!kaart) return;
    const s = at(index);
    if (kaart.doel) s.goal = key(`${k}.${index}.goal`, kaart.doel);
    if (kaart.druk) s.pressure = key(`${k}.${index}.pressure`, kaart.druk);
    if (kaart.afloop) s.outcome = key(`${k}.${index}.outcome`, kaart.afloop);
    // the rule rows of the card (regelkaart.js) become lines at their moment; rows that wait for an event (bij) do not
    (kaart.regels || []).forEach((r, i) => {
      const text =
        r.tekst ?? (r.type === 'stappen' && `${r.inv.label}: ${r.inv.stappen.map((x) => x.label).join(', ')}.`);
      if (!text || !Number.isFinite(r.na) || r.bij) return;
      s.beats = [...(s.beats || []), { after: r.na, text: key(`${k}.${index}.rule${i}`, text) }];
    });
  };
  // a mission without stages of its own speaks at the first thing to do
  card(first, def.kaart);

  let previous = first;
  (def.stages || []).forEach((s, n) => {
    let index = built.stages.findIndex((t) => t.label !== undefined && known[t.label] === s.label);
    if (index < 0) {
      // a film has no label: it keeps its place after the stage before it
      index = Math.min(built.stages.length - 1, previous);
      if (s.say || s.kaart || s.ticks || s.beats)
        unplaced.push(`${step.id} js stage ${n} (${s.kind}): put on stage ${index}`);
    }
    previous = index;
    // two JavaScript stages on one Godot stage keep their own keys
    const own = `${k}.${index}${stages.get(index)?.from !== undefined && stages.get(index).from !== n ? `_${n}` : ''}`;
    const t = () => Object.assign(at(index), { from: at(index).from ?? n });
    const one = (field, value) => {
      if (typeof value === 'string' && value && t()[field] === undefined) t()[field] = key(`${own}.${field}`, value);
    };
    one('say', s.say);
    one('sayHijacked', s.sayHijacked);
    one('hint', s.hint);
    one('help', s.help);
    one('farHint', Array.isArray(s.farHint) ? s.farHint.join(' ') : s.farHint);
    one('warn', s.light?.warn);
    one('hit', s.fireworks?.hitText);
    one('close', s.pursuer?.closeText);
    one('lost', s.pursuer?.lostText);
    if (s.kaart) {
      t();
      card(index, s.kaart);
    }
    if (s.ticks) t().ticks = s.ticks.map((x, i) => key(`${own}.tick${i}`, x));
    if (s.beats)
      t().beats = [
        ...(t().beats || []),
        ...s.beats.map((b, i) => ({ after: b.na, text: key(`${own}.beat${i}`, b.tekst) })),
      ];
    // every other sentence of the stage is kept too, under its own name
    const handled = new Set([
      'say',
      'sayHijacked',
      'hint',
      'help',
      'farHint',
      'label',
      'lost',
      'late',
      'kind',
      'lines',
    ]);
    const extra = (name, value) => {
      // biome-ignore lint/suspicious/noAssignInExpressions: bewust in dit exportscript; herschrijven verandert niets aan de uitvoer
      (t().extra ??= {})[name] ??= key(`${own}.x.${name}`, value);
    };
    for (const [field, value] of Object.entries(s)) {
      if (!handled.has(field) && typeof value === 'string' && value.includes(' ')) extra(field, value);
    }
    for (const [group, entries] of [
      ['gates', s.gates],
      ['rounds', s.kind === 'timing' ? s.rounds : null],
    ]) {
      (Array.isArray(entries) ? entries : []).forEach((entry, i) => {
        for (const field of ['say', 'text', 'ok', 'bad'])
          if (typeof entry?.[field] === 'string') extra(`${group}${i}.${field}`, entry[field]);
      });
    }
    for (const [name, value] of Object.entries(s.paneel || {}))
      if (typeof value === 'string' && value.includes(' ')) extra(`paneel.${name}`, value);
  });
  // the words at the start of the mission itself; beside those of the first stage when that has its own
  if (def.say) {
    if (at(first).say === undefined) at(first).say = key(`${k}.say`, def.say);
    else out.say = key(`${k}.say`, def.say);
  }
  if (def.handBack?.say) out.handBack = key(`${k}.handBack`, def.handBack.say);
  // Godot-only: the film of M01 has just said what these cards would say
  if (def.intro && step.id !== 'M01') out.intro = def.intro.map((x, i) => key(`${k}.intro${i}`, x));
  if (typeof def.outro === 'string') out.outro = key(`${k}.outro`, GODOT_OUTROS[step.id] ?? def.outro);
  if (def.nasleep) out.aftermath = def.nasleep.map((x, i) => key(`${k}.aftermath${i}`, x));
  const tail = beats.slotRij(step.title);
  if (tail) out.verdict = { speaker: speaker(tail[0]), text: key(`${k}.verdict`, tail[1]) };
  const moments = beats.tussenBeats(step.title).map((b, i) => ({
    ...(Number.isFinite(b.stage) ? { stage: b.stage } : {}),
    ...(Number.isFinite(b.wp) ? { point: b.wp } : {}),
    ...(Number.isFinite(b.tijd) ? { time: b.tijd } : {}),
    ...(b.na ? { delay: b.na } : {}),
    speaker: speaker(b.wie),
    text: key(`${k}.moment${i}`, b.tekst),
  }));
  if (moments.length) out.moments = moments;
  const rows = [];
  const pairs = (row, tag) => {
    if (Array.isArray(row) && row.length === 2 && row.every((x) => typeof x === 'string'))
      rows.push({ tag, label: key(`${k}.row.${tag}.label`, row[0]), text: key(`${k}.row.${tag}`, row[1]) });
  };
  pairs(def.costRow, 'cost');
  for (const [tag, row] of Object.entries(def.tagRows || {})) pairs(row, tag);
  if (rows.length) out.rows = rows;
  out.stages = [...stages.values()].sort((a, b) => a.stage - b.stage).map(({ from, ...s }) => s);
  missions[step.id] = out;
}

// ---- the diary

const characters = await load('characters.js');
const dossiers = await load('characterdossiers.js');
const stepIds = new Set(arc.STEPS.map((s) => s.id));

const cast = characters.CHARACTERS.map((c) => {
  const k = `diary.who.${c.id}`;
  const dossier = dossiers.dossierOf(c.id);
  // every fact with the step from which it may be told (visibleFacts, asked once per step)
  const facts = [];
  if (dossier) {
    const froms = [
      'met',
      ...new Set(
        [...Object.values(dossier.reveal || {}), ...dossiers.relationsFor(c.id).map((r) => r.from)].filter((f) =>
          stepIds.has(f),
        ),
      ),
    ];
    const seen = new Set();
    for (const from of froms) {
      for (const f of dossiers.cardFacts(c.id, { met: true, done: new Set(from === 'met' ? [] : [from]) })) {
        const sig = `${f.label}|${f.text}`;
        if (seen.has(sig)) continue;
        seen.add(sig);
        facts.push({
          label: key(`diary.fact.${slug(f.label)}`, f.label),
          text: key(`${k}.fact${facts.length}`, f.text),
          ...(from === 'met' ? {} : { from }),
        });
      }
    }
  }
  return {
    id: c.id,
    name: key(`${k}.name`, c.name),
    speakers: [...new Set(c.speakers.map(speaker))],
    ...(c.role ? { role: key(`${k}.role`, c.role) } : {}),
    ...(c.bio ? { bio: key(`${k}.bio`, c.bio) } : {}),
    ...(c.quote ? { quote: key(`${k}.quote`, c.quote) } : {}),
    ...(c.relation ? { relation: key(`${k}.relation`, c.relation) } : {}),
    grows: (c.relationGrows || []).map((g, i) => ({ after: g.after, text: key(`${k}.grows${i}`, g.text) })),
    ...(c.always ? { always: true } : {}),
    ...(dossier?.firstStep && stepIds.has(dossier.firstStep) ? { firstStep: dossier.firstStep } : {}),
    facts,
  };
});

const clues = arc.CLUES.map((c, i) => ({
  step: c.step,
  kind: c.kind,
  title: key(`diary.clue${i}.title`, c.title),
  text: key(`diary.clue${i}.text`, c.text),
}));
const parts = Object.entries(arc.PARTS).map(([id, p]) => ({
  id,
  title: key(`diary.part.${id}.title`, p.title),
  ...(p.date ? { date: key(`diary.part.${id}.date`, p.date) } : {}),
  ...(arc.WHY[id] ? { why: key(`diary.part.${id}.why`, arc.WHY[id]) } : {}),
  recap: (p.recap || []).map(([, text, after], i) => ({
    text: key(`diary.part.${id}.recap${i}`, text),
    ...(after ? { after } : {}),
  })),
  steps: godotOrder(arc.STEPS)
    .filter((s) => s.part === id)
    .map((s) => s.id),
}));

// ---- the talk on the road

const banterJs = await load('banterlines.js');
const film = await load('openingfilm.js');
const exchanges = [
  ...storytext.banterExchanges(),
  ...banterJs.BANTER.filter((ex) => /^(place|wijk|situation):/.test(ex.trigger)),
  ...film.rideExchanges(),
];
const banterLine = (k, l) => {
  const who = l[4] || (l[0] === 'A' ? 'Anita' : l[0] === 'T' ? 'Tammo' : l[0]);
  const found = clip(who, l[1], [l[3] || 'banter']);
  return { speaker: speaker(l[0]), text: key(k, l[1]), ...(found ?? { seconds: seconds(l[1]) }) };
};
const asList = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const offered = new Set();
const talkExchanges = exchanges.map((ex) => {
  // the opening ride talk is offered for more than one step, under one id so it plays once
  const lines = ex.lines.map((l, i) => banterLine(`banter.${ex.id}.${i}`, l));
  offered.add(ex.id);
  return {
    id: ex.id,
    trigger: ex.trigger,
    needs: asList(ex.needs),
    until: asList(ex.until),
    ...(ex.soon ? { soon: true } : {}),
    lines,
  };
});
const reactions = Object.fromEntries(
  Object.entries(banterJs.REACTIONS).map(([kind, pool]) => [
    kind,
    pool.map((l, i) => banterLine(`banter.react.${kind}.${i}`, l)),
  ]),
);
// old story codes in banterlines.js count through their step in the current story
const aliases = { ...arc.STEP_ALIAS };

// ---- context lines: every sentence of the line files, kept in the bank it came from

const LINE_FILES = [
  'loopbaanbarks_data',
  'minigamelines',
  'minigamelines2',
  'minigamelines3',
  'padellines',
  'pg_lines',
  'rondvaartlines',
  'ommelandlines',
  'placelines',
  'ovhintlines',
  'cardlines',
  'streetbarks',
  'flavourlines',
  'funlines',
];
const banks = {};
const CODES = { T: 'Tammo', A: 'Anita', J: 'Ome Jan', G: 'Koe Geertje', D: 'Durk', O: 'Douwe' };
const SKIP_FIELDS = new Set([
  'id',
  'kind',
  'icon',
  'model',
  'key',
  'trigger',
  'color',
  'colour',
  'tag',
  'voice',
  'sound',
  'sfx',
  'anim',
  'mood',
  'name',
  'file',
  'who',
  'speaker',
]);
const isSentence = (s) => typeof s === 'string' && (/\s/.test(s.trim()) || /[.!?…]$/.test(s.trim()));
const taken = new Set();
function line(bank, who, text) {
  if (taken.has(`${bank}|${who}|${text}`)) return;
  taken.add(`${bank}|${who}|${text}`);
  // biome-ignore lint/suspicious/noAssignInExpressions: bewust in dit exportscript; herschrijven verandert niets aan de uitvoer
  const entries = (banks[bank] ??= []);
  const entry = { text: put(barks, `bark.${bank}.${entries.length}`, text) };
  if (who) {
    const name = CODES[who] ?? who;
    entry.speaker = speaker(name);
    Object.assign(entry, clip(name, text) ?? { seconds: seconds(text) });
  } else {
    // said by whoever the player is
    const tammo = clip('Tammo', text),
      tessa = clip('Anita', text);
    if (tammo) entry.clip = tammo.clip;
    if (tessa) entry.clipTessa = tessa.clip;
    entry.seconds = tammo?.seconds ?? tessa?.seconds ?? seconds(text);
  }
  entries.push(entry);
}
const speakerOf = (v) =>
  typeof v === 'string' && (CODES[v] || (/^[A-Z][\w' ]{1,24}$/.test(v) && !/[.!?]/.test(v))) ? v : null;
const PEOPLE = {
  hinderk: 'Hinderk',
  grietje: 'Grietje',
  durk: 'Durk',
  douwe: 'Douwe',
  roelf: 'Roelf',
  hilje: 'Hilje',
  a: 'Anita',
  t: 'Tammo',
};
// the banks keyed by a name with a capital (funlines.js, padellines.js)
const NAMED = Object.fromEntries(['Hinderk', 'Grietje', 'Durk', 'Douwe', 'Roelf', 'Hilje', 'Jan'].map((n) => [n, n]));
function walk(value, path, who) {
  if (typeof value === 'string') {
    if (isSentence(value)) line(path, who, value);
    return;
  }
  if (Array.isArray(value)) {
    // [who, sentence, ...]
    if (
      value.length >= 2 &&
      speakerOf(value[0]) &&
      value[0].length <= 14 &&
      typeof value[1] === 'string' &&
      isSentence(value[1])
    ) {
      line(path, value[0], value[1]);
      return;
    }
    value.forEach((v) => {
      walk(v, path, who);
    });
    return;
  }
  if (!value || typeof value !== 'object') return;
  const own = speakerOf(value.who ?? value.speaker) ?? who;
  for (const [field, v] of Object.entries(value)) {
    if (SKIP_FIELDS.has(field)) continue;
    // lists keep one bank; named parts get their own
    const deeper = /^(text|line|lines|say)$/.test(field) ? path : `${path}.${slug(field) || field}`;
    // a part named after a person is what that person says
    walk(v, deeper, PEOPLE[field] ?? NAMED[field] ?? own);
  }
}
for (const file of LINE_FILES) {
  const module = await load(file + '.js');
  for (const [name, value] of Object.entries(module)) {
    if (typeof value !== 'function') walk(value, `${file.replace(/_data$/, '')}.${slug(name)}`, null);
  }
}
// the side scenes of the snack chain (S71-S75), which no file of the story acts plays
for (const scene of script.scenes.filter((s) => s.kind === 'side' && s.act === 7)) {
  for (const l of scene.lines) line(`side.${slug(scene.id)}`, l.voice || l.speaker, l.text);
}

// ---- write

const write = (path, data) => {
  fs.mkdirSync(new URL('godot/' + path.slice(0, path.lastIndexOf('/') + 1), root), { recursive: true });
  fs.writeFileSync(new URL('godot/' + path, root), JSON.stringify(data, null, 1) + '\n');
};
const sorted = (table) => Object.fromEntries(Object.entries(table).sort(([a], [b]) => a.localeCompare(b)));
write('data-src/talk/briefing.json', { format: 1, missions });
write('data-src/talk/diary.json', { format: 1, parts, clues, characters: cast });
write('data-src/talk/banter.json', { format: 1, exchanges: talkExchanges, reactions, aliases });
write('data-src/talk/lines.json', { format: 1, banks });
write('text/talk.nl.json', sorted(talk));
write('text/barks.nl.json', sorted(barks));

const count = (list, pick) => list.reduce((n, x) => n + pick(x), 0);
const all = Object.values(missions).flatMap((m) => m.stages);
console.log(
  `briefing: ${Object.keys(missions).length} missions, ${count(all, (s) => +!!s.say)} say, ${count(all, (s) => +!!s.goal)} goal, ${count(all, (s) => +!!s.outcome)} outcome, ${count(all, (s) => s.ticks?.length ?? 0)} ticks, ${count(all, (s) => s.beats?.length ?? 0)} beats`,
);
console.log(
  `diary: ${clues.length} clues, ${parts.length} parts, ${cast.length} characters, ${count(cast, (c) => c.facts.length)} facts`,
);
console.log(
  `banter: ${talkExchanges.length} exchanges, ${count(talkExchanges, (e) => e.lines.length)} lines, ${count(talkExchanges, (e) => e.lines.filter((l) => l.clip).length)} with a clip, ${Object.values(reactions).flat().length} reactions`,
);
const entries = Object.values(banks).flat();
console.log(
  `lines: ${Object.keys(banks).length} banks, ${entries.length} lines, ${count(entries, (e) => +!!(e.clip || e.clipTessa))} with a clip`,
);
console.log(`${Object.keys(talk).length + Object.keys(barks).length} texts`);
for (const u of unplaced) console.log('  ' + u);
