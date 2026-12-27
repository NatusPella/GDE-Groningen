// Converts the 39 side missions of the JavaScript game (snackbar, two dozen loose ones and the side arcs per area)
// into Godot story data. Usage: node godot/tools/story/sides.mjs
// Writes data-src/story/{act8,dialogue.act8,world.side,sides}.json and text/story.side.nl.json.
import fs from 'node:fs';

const root = new URL('../../../', import.meta.url);
const load = (name) => import(new URL('game/js/' + name, root).href);
const json = (path) => JSON.parse(fs.readFileSync(new URL('godot/' + path, root)));

const { wgsToWorld } = await load('rdnew.js');
const { buildZijDefs } = await load('missionsdata_zij.js');
const { buildZij2Defs } = await load('missionsdata_zij2.js');
const { buildArcDefs, SIDE_ARCS } = await load('sidearcs.js');
const { buildZijGebied2Defs } = await load('missionsdata_zij_gebied2.js');
const { ZIJDINGEN, ZIJ_SOORTEN } = await load('zijdingen.js');
const storytext = await load('storytext.js');

const round = (v) => +v.toFixed(1);
const walk = (x, y) => ({ x: round(x), y: round(y) });
const ll = ([lat, lon]) => wgsToWorld(lat, lon);
// the landmarks the definitions name, as the JavaScript map has them
const LANDMARKS = {
  'Grote Markt': [168.69, 70.04],
  Martinitoren: ll([53.219, 6.568]),
  Vismarkt: [17, 256],
  'Der Aa-kerk': [-195.07, 364.49],
  Prinsentuin: [261.5, -210.93],
  Euroborg: [1771.6, 1370.5],
  'Hoofdstation Groningen': ll([53.2108, 6.5642]),
};
const map = { meta: { landmarks: Object.entries(LANDMARKS).map(([name, [x, y]]) => ({ name, x, y })) } };

const defs = [
  ...buildZijDefs({ map, walk }),
  ...buildZij2Defs({ map, walk }),
  ...buildArcDefs({ walk }),
  ...buildZijGebied2Defs({ map, walk }),
];

// The JavaScript game snaps a place to the nearest ground a walker can reach (missiontarget.js roadSpot); this
// converter has no map, so the places where that matters are set here (Kardinge: the top of the hill is closed off).
const MOVED = { wkvlieger: [2721, -2419] };
for (const def of defs.filter((d) => MOVED[d.mid])) {
  const [x, y] = MOVED[def.mid];
  def.start = { ...def.start, x, y };
  for (const s of def.stages) if (s.target) s.target = { x, y };
}

const text = {};
const key = (id, value) => {
  if (text[id] !== undefined && text[id] !== value) throw new Error(`text key ${id} used twice`);
  text[id] = value;
  return id;
};
const slug = (name) =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const known = json('text/story.nl.json');
// a speaker the story already names keeps its key; new ones go into the side texts
const speaker = (name) => {
  const id = 'speaker.' + slug(name);
  if (known[id] === name) return id;
  return key(known[id] === undefined ? id : id + '.side', name);
};

const scenes = [];
const scene = (id, lines) => {
  scenes.push({
    id,
    lines: lines.map((line, n) => ({
      speaker: speaker('Verteller'),
      text: key(`sidestory.${id.replace(/:/g, '.')}.${n}`, line),
      channel: 'stem',
      seconds: +storytext.readingTime(line).toFixed(2),
    })),
  });
  return id;
};

function place(target, fallback) {
  if (!target) return fallback;
  if (target.ll) return ll(target.ll);
  if (target.landmark)
    return [
      LANDMARKS[target.landmark][0] + (target.off?.[0] ?? 0),
      LANDMARKS[target.landmark][1] + (target.off?.[1] ?? 0),
    ];
  if (Number.isFinite(target.x)) return [target.x, target.y];
  throw new Error('target without a place: ' + JSON.stringify(target));
}
const area = (p, radius) => ({ x: round(p[0]), y: round(p[1]), radius });

const tasks = {};
const sides = [];
const steps = defs.map((def, order) => {
  const id = def.mid;
  const k = `sidestory.${id}`;
  const start = [def.start.x, def.start.y];
  let at = start,
    radius = 10;
  const stages = [{ kind: 'scene', scenes: [scene(`${id}:intro`, def.intro)] }];
  def.stages.forEach((s, i) => {
    const sk = `${k}.stage${i}`;
    at = place(s.target, at);
    radius = s.radius ?? radius;
    const out = { label: key(`${sk}.label`, s.label) };
    if (s.say) out.cues = [scene(`${id}:say${i}`, [s.say])];
    const index = stages.length;
    switch (s.kind) {
      case 'goto':
        Object.assign(out, { kind: 'goto', at: area(at, radius) });
        break;
      case 'hold':
        Object.assign(out, { kind: 'hold', at: area(at, Math.max(3.5, radius)), seconds: s.time });
        if (s.ticks)
          tasks[`${id}:${index}`] = { type: 'ticks', ticks: s.ticks.map((t, n) => key(`${sk}.tick${n}`, t)) };
        break;
      case 'choice': {
        // one round per side story; the speaker is named in the question
        if (s.rounds.length !== 1) throw new Error(`${id}: ${s.rounds.length} choice rounds`);
        const r = s.rounds[0];
        Object.assign(out, {
          kind: 'choice',
          question: key(`${sk}.question`, `${r.who}: ${r.text}`),
          options: r.options.map((o, n) => ({
            label: key(`${sk}.option${n}`, o.label),
            reply: key(`${sk}.reply${n}`, o.reply),
          })),
        });
        break;
      }
      case 'timing': {
        Object.assign(out, { kind: 'signal', signal: `timing:${id}`, count: s.rounds.length });
        const tagRow = (tag) => (def.tagRows?.[tag] ? key(`${k}.tag.${tag}`, def.tagRows[tag].join(': ')) : null);
        tasks[`${id}:${index}`] = {
          type: 'rounds',
          goodAt: s.goodAt ?? 2,
          good: tagRow(s.tagGood),
          low: tagRow(s.tagLow),
          spots: [{ x: round(at[0]), y: round(at[1]), radius: Math.max(3.5, radius) }],
          rounds: s.rounds.map((r, n) => ({
            speed: r.speed,
            zoneFrom: r.zone[0],
            zoneTo: r.zone[1],
            text: key(`${sk}.round${n}`, r.text),
            ok: key(`${sk}.ok${n}`, r.ok),
            bad: key(`${sk}.bad${n}`, r.bad),
          })),
        };
        break;
      }
      default:
        throw new Error(`${id}: unknown stage kind ${s.kind}`);
    }
    stages.push(out);
  });

  const arc = SIDE_ARCS.find((a) => a.missions.some((m) => m.mid === id));
  const index = arc ? arc.missions.findIndex((m) => m.mid === id) : -1;
  const thing = ZIJDINGEN[id];
  if (!thing) throw new Error(`${id}: no keepsake`);
  sides.push({
    id,
    ...(arc ? { arc: key(`sidestory.arc.${arc.id}`, `${arc.title} (${arc.area})`), arcIndex: index + 1 } : {}),
    cost: key(`${k}.cost`, def.costRow.join(': ')),
    kind: key(`sidestory.kind.${thing.soort}`, ZIJ_SOORTEN[thing.soort]),
    keepsake: key(`${k}.keepsake`, thing.naam),
    note: key(`${k}.note`, thing.regel),
    twist: key(`${k}.twist`, thing.omkering),
    heart: key(`${k}.heart`, thing.hart),
    from: speaker(thing.bericht.van),
    message: key(`${k}.message`, thing.bericht.tekst),
    barks: (arc?.barks?.[id] ?? []).map((b, n) => key(`${k}.bark${n}`, b)),
  });
  const requires = index > 0 ? [`done:${arc.missions[index - 1].mid}`] : [];
  if (index > 0)
    key(
      `story.requires.done.${arc.missions[index - 1].mid}`,
      `Dit is zijverhaal ${index + 1} van ${arc.title} (${arc.area}). Speel eerst "${arc.missions[index - 1].label}".`,
    );
  return {
    id,
    order: 10000 + order,
    kind: 'mission',
    side: true,
    optional: true,
    title: key(`${k}.title`, def.label),
    lead: key(`${k}.lead`, def.say),
    reward: def.reward,
    start: area(start, 12),
    timeLimit: def.timeLimit,
    timeUp: key(`${k}.timeUp`, def.timeUp),
    lateJoin: 'window',
    ...(requires.length ? { requires } : {}),
    stages,
    outro: [scene(`${id}:outro`, [def.outro])],
  };
});

const write = (path, data) => fs.writeFileSync(new URL('godot/' + path, root), JSON.stringify(data, null, 1) + '\n');
write('data-src/story/act8.json', { format: 1, act: 8, steps });
write('data-src/story/dialogue.act8.json', { format: 1, scenes });
write('data-src/story/world.side.json', { format: 1, stages: tasks });
write('data-src/story/sides.json', { format: 1, sides });
write('text/story.side.nl.json', Object.fromEntries(Object.entries(text).sort(([a], [b]) => a.localeCompare(b))));
console.log(
  `${steps.length} side missions, ${scenes.length} scenes, ${Object.keys(tasks).length} tasks, ${Object.keys(text).length} texts`,
);
