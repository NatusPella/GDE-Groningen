// Takes the city that reacts, the Beppe arc and the neighbours' quarrels out of game/js:
//   node godot/data-src/town/extract.mjs
// Writes town.json (rules and keys) next to this file and the Dutch text to ../../text/town.nl.json.
// ui.nl.json holds the texts that only the port has.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const js = (name) => import(pathToFileURL(path.join(root, 'game/js', name)).href);

const City = await js('citystate.js');
const Dressing = await js('citydressing.js');
const Boog = await js('beppe_boog_texts.js');
const Visit = await js('beppe_visit_texts.js');
const Events = await js('bezitevents.js');

const text = JSON.parse(fs.readFileSync(path.join(here, 'ui.nl.json'), 'utf8'));
const key = (k, v) => {
  text[k] = v;
  return k;
};

const changes = City.VERANDERINGEN.map((v) => {
  const base = `town.change.${v.id}`;
  const d = v.dressing || {};
  const line = d.zin;
  return {
    id: v.id,
    kind: v.soort,
    channel: v.kanaal,
    // Godot-only: the neighbour's card waits until after the first mission
    trigger: v.id === 'bankje_flatplein' ? { naStap: 'M01' } : v.trigger,
    from: key(`${base}.from`, v.van),
    announce: key(`${base}.announce`, v.aankondiging),
    diary: key(`${base}.diary`, v.dagboek),
    prop: d.prop || d.bevolking || null,
    spot: d.plek || null,
    sign: d.tekst ? key(`${base}.sign`, d.tekst) : null,
    who: line ? key(`${base}.who`, line.wie) : null,
    line: line ? key(`${base}.line`, line.tekst) : null,
    home: d.thuis || 0,
  };
});

const spots = Object.fromEntries(
  Object.entries(Dressing.PLEKKEN).map(([id, p]) => [
    id,
    { lat: p.at[0], lon: p.at[1], name: key(`town.spot.${id}`, p.naam) },
  ]),
);

const who = { beppe: 'beppe', tammo: 'tammo', tessa: 'tessa', anita: 'tessa', '': '' };
const beats = (list, base) =>
  list.map((b, i) =>
    b.choice
      ? {
          who: 'tessa',
          choice: b.choice.map((c, j) => ({
            key: key(`${base}.${i}.c${j}`, c.label),
            reply: beats(c.reply || [], `${base}.${i}.r${j}`),
          })),
        }
      : { who: who[b.who || ''], key: key(`${base}.${i}`, b.text) },
  );
// a list of plain sentences or of { text, ...conditions }
const lines = (list, base) =>
  (Array.isArray(list) ? list : [list]).map((b, i) =>
    typeof b === 'string'
      ? { key: key(`${base}.${i}`, b) }
      : {
          key: key(`${base}.${b.id || i}`, b.text),
          act: b.act || null,
          who: b.who ? who[b.who] : null,
          time: b.time || null,
          rain: b.weather === 'regen',
        },
  );
const greeting = Object.fromEntries(
  Object.entries(Boog.GREETING).map(([k, v]) => [k, lines(v, `beppe.greet.${k}`).map((l) => l.key)]),
);

const beppe = {
  first: beats(Boog.FIRST_VISIT, 'beppe.first'),
  farewell: beats(Boog.FAREWELL_SCENE, 'beppe.farewell'),
  greeting,
  goodbye: lines(Boog.GOODBYE, 'beppe.bye').map((l) => l.key),
  notes: lines(Visit.BEATS, 'beppe.note'),
  tips: lines(Visit.TIPS, 'beppe.tip'),
  memory: lines(Boog.MEMORY, 'beppe.memory'),
  nudges: [Boog.NUDGE.first, Boog.NUDGE.second].map((n, i) => ({
    from: key(`beppe.nudge.${i}.from`, n.from),
    text: key(`beppe.nudge.${i}`, n.text),
  })),
  echoes: Boog.ECHOES.map((e) => ({
    id: e.id,
    step: e.step,
    from: key(`beppe.echo.${e.id}.from`, e.from),
    text: key(`beppe.echo.${e.id}`, e.text),
  })),
  invite: { from: key('beppe.invite.from', Visit.INVITE.from), text: key('beppe.invite', Visit.INVITE.text) },
};

const neighbors = Events.NEIGHBOR_SCENES.map((s) => ({
  id: s.id,
  text: key(`land.neighbor.${s.id}`, s.text),
  choices: s.choices.map((c) => ({
    id: c.id,
    cost: c.cost,
    goodwill: c.goodwill,
    label: key(`land.neighbor.${s.id}.${c.id}`, c.label),
    result: key(`land.neighbor.${s.id}.${c.id}.result`, c.result),
  })),
}));

fs.writeFileSync(path.join(here, 'town.json'), `${JSON.stringify({ changes, spots, beppe, neighbors }, null, 1)}\n`);
const sorted = Object.fromEntries(Object.entries(text).sort(([a], [b]) => a.localeCompare(b)));
fs.writeFileSync(path.join(here, '../../text/town.nl.json'), `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`${changes.length} changes, ${Object.keys(sorted).length} texts`);
