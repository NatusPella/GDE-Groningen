// Turns the mission definitions of the JavaScript game (game/js/missions_*.js) into Godot stages, for M06
// and every mission of acts 2 to 6 (and the rest of act 1). Dutch text is returned as is; convert.mjs moves it into text/story.nl.json.
import { register } from 'node:module';
register('./stub-hook.mjs', import.meta.url);

const game = new URL('../../../game/js/', import.meta.url);
const load = (name) => import(new URL(name, game).href);
const nieuw = await load('missions_nieuw.js');
const defs = await load('missions_defs.js');
const { wgsToWorld } = await load('rdnew.js');
const { MUSEUM_ROOMS, MUSEUM_CASE } = await load('museumplan.js');

const round = (v) => +v.toFixed(2);
const spot = (x, y) => ({ x: round(x), y: round(y), road: null });
const map = { graph: null, spawnZ: () => 0 };
const list = [
  ...defs.buildDefsVoorMuseum({ map, walk: spot, drive: spot }),
  ...defs.buildDefsNaMuseum({ map, walk: spot, drive: spot }),
  ...nieuw.buildNieuwDefs({ map, walk: spot, drive: spot, models: {} }),
];
nieuw.applyNieuw(list);

const ll = (lat, lon) => wgsToWorld(lat, lon);
// landmarks of the map that the definitions name
const LANDMARKS = {
  'Grote Markt': [168.69, 70.04],
  'Groninger Museum': [83.35, 802.56],
  Martinitoren: ll(53.219, 6.568),
};
const HOLD_RADIUS = 3.5,
  GOTO_RADIUS = 5;

function place(target, fallback) {
  if (!target) return fallback ?? null;
  if (typeof target === 'string') return LANDMARKS[target] ?? null;
  if (target.at) return Array.isArray(target.at) ? target.at : LANDMARKS[target.at];
  if (target.ll) return ll(...target.ll);
  if (target.landmark)
    return [
      LANDMARKS[target.landmark][0] + (target.off?.[0] ?? 0),
      LANDMARKS[target.landmark][1] + (target.off?.[1] ?? 0),
    ];
  if (Number.isFinite(target.x)) return [target.x, target.y];
  return fallback ?? null;
}
const area = (p, radius) => ({ x: round(p[0]), y: round(p[1]), radius });
const slice = (id, from, to) => (from === undefined ? id : `${id}:${from}-${to ?? ''}`);

// uitlegkaarten: the goal, what presses and what goes wrong
const cardOf = (kaart) =>
  kaart?.doel || kaart?.druk || kaart?.afloop
    ? Object.fromEntries(
        [
          ['goal', kaart.doel],
          ['pressure', kaart.druk],
          ['outcome', kaart.afloop],
        ].filter(([, v]) => typeof v === 'string'),
      )
    : null;

/** What the hand-taken missions of act 1 (missions.mjs) lack: say, ticks and cards, matched by stage label. */
export function extras(title) {
  const def = list.find((d) => d.label === title);
  const byLabel = new Map(
    (def?.stages || []).map((s) => [s.label, { say: s.say, ticks: s.ticks, card: cardOf(s.kaart) }]),
  );
  return { card: cardOf(def?.kaart), handBack: def?.handBack?.say, say: def?.say, byLabel };
}

function stage(id, s, previous) {
  const at = place(s.target, previous);
  const out = {};
  const signal = (name, count = 1, extra = {}) =>
    Object.assign(out, { kind: 'signal', signal: `${name}:${id}`, count }, extra);
  const goto = () => Object.assign(out, { kind: 'goto', at: area(at, s.radius ?? GOTO_RADIUS) });
  switch (s.kind) {
    case 'goto':
      if (s.target?.storyBoat) {
        signal('boarded');
        break;
      }
      goto();
      if (s.limit) Object.assign(out, { timeLimit: s.limit, timeUp: typeof s.late === 'string' ? s.late : 'te laat' });
      break;
    case 'convoy':
      goto();
      break;
    case 'hold':
      if (at) Object.assign(out, { kind: 'hold', at: area(at, s.radius ?? HOLD_RADIUS), seconds: s.time });
      else signal('hold');
      break;
    case 'scene': {
      const sc = s.script;
      if (sc?.ids) Object.assign(out, { kind: 'scene', scenes: sc.ids.map((x) => slice(x, sc.from, sc.to)) });
      else if (s.lines?.length) Object.assign(out, { kind: 'scene', inline: s.lines });
      else return null;
      if (s.scriptIf) out.scenesByTag = s.scriptIf.map((c) => ({ tag: c.tag, scene: c.ids[0] }));
      break;
    }
    case 'timing':
      signal('timing', s.rounds?.length ?? s.rounds ?? 1);
      break;
    case 'fuse':
      signal('panel');
      break;
    case 'board':
    case 'plane':
      signal('boarded');
      break;
    case 'landplane':
      signal('landed');
      break;
    case 'airgates':
      signal('airgate', s.gates.length, { distinct: true });
      break;
    case 'pigeon':
      signal('pigeon', s.targets.length, { distinct: true });
      break;
    case 'bake':
      signal('bake', /drie rondes/.test(s.label) ? 3 : 1);
      break;
    case 'heli':
    case 'chase':
    case 'rit':
    case 'garage':
    case 'boatchase':
    case 'vault':
      signal(s.kind);
      if (s.kind === 'vault') out.cues = s.script.ids.map((x) => slice(x, s.script.from, s.script.to));
      break;
    case 'choice':
      return s.rounds.map((r, i) => ({
        kind: 'choice',
        label: s.label,
        question: r.text,
        ...(s.countTag ? { countTag: s.countTag } : {}),
        options: r.options.map((o) => ({
          label: o.label,
          reply: o.reply,
          ...(o.tag ? { tag: o.tag } : {}),
          ...(o.ok === false ? { wrong: true } : {}),
        })),
        ...(i === 0 && s.talk ? { cues: s.talk.ids } : {}),
      }));
    default:
      throw new Error(`mission ${id}: unknown stage kind ${s.kind}`);
  }
  if (s.label) out.label = s.label;
  if (s.talk?.ids) out.cues = [...(out.cues || []), ...s.talk.ids.map((x) => slice(x, s.talk.from, s.talk.to))];
  if (s.radioScript)
    out.cues = [...s.radioScript.ids.map((x) => slice(x, s.radioScript.from, s.radioScript.to)), ...(out.cues || [])];
  if (s.ifTag) out.ifTag = s.ifTag;
  if (s.unlessTag) out.unlessTag = s.unlessTag;
  if (s.stars) out.stars = s.stars;
  if (s.calm) out.calm = true;
  const fails = [];
  const lost = s.lost || (s.kind === 'chase' && s.flee ? 'de tankwagen is ontsnapt, richting Friesland' : null);
  if (lost) fails.push({ signal: `lost:${id}`, reason: lost });
  if (s.pursuer?.fail) fails.push({ signal: `caught:${id}`, reason: s.pursuer.fail });
  if (s.light?.fail) fails.push({ signal: `light:${id}`, reason: s.light.fail });
  if (s.kind === 'rit') fails.push({ signal: `lost:${id}`, reason: s.late });
  if (fails.length) out.fails = fails;
  if (['goto', 'hold'].includes(s.kind) && s.mode && s.mode !== 'any') out.mode = s.mode;
  if (s.kind === 'convoy') out.mode = 'vehicle';
  if (s.stop) out.stop = s.stop;
  if (s.say) out.say = s.say;
  if (s.ticks && s.kind === 'hold') out.ticks = s.ticks;
  const card = cardOf(s.kaart);
  if (card) out.card = card;
  if (s.clockTo != null) out.clock = s.clockTo;
  if (s.warp?.clock != null) out.clock = s.warp.clock;
  if (s.pursuer)
    out.pursuer = (({ behind, cruise, caught, caughtFor, shake }) => ({ behind, cruise, caught, caughtFor, shake }))(
      s.pursuer,
    );
  if (s.light)
    out.light = (({ x, y, from, to, speed, range, half, rate, crouchRate, decay }) => ({
      x,
      y,
      from,
      to,
      speed,
      range,
      half,
      rate,
      crouchRate,
      decay,
    }))(s.light);
  if (s.fireworks) {
    out.fireworks = {
      everyMin: s.fireworks.every[0],
      everyMax: s.fireworks.every[1],
      hit: s.fireworks.hit,
      cost: s.fireworks.cost,
    };
    out.hitText = s.fireworks.hitText;
  }
  if (s.watch) out.watch = { guards: s.watch.guards ?? 1, cameras: s.watch.cameras ?? 1 };
  // the rooster flight lands the lunch first and then goes after the balloon (heliplan.js): two stages here
  if (s.kind === 'heli' && s.variant === 'rooster') {
    delete out.fails;
    return [
      out,
      {
        kind: 'signal',
        signal: `balloon:${id}`,
        count: 1,
        label: 'Naast de mand: Tammo aan het touw',
        fails: [{ signal: `lost:${id}`, reason: s.lost }],
      },
    ];
  }
  return [out];
}

const VEHICLE_DEFAULT = {
  gone: 'de auto is foetsie',
  wrecked: "de auto is afgeschreven, Kiekdoar heeft al foto's",
  left: 'je liet de auto gewoon achter',
};

const RUNNER_CUES = {
  M12: { heli: ['M12.2', 'M12.3:0-8', 'M12.3:8-'] },
  M16: { route: ['M16.2'] },
};

function generic(step) {
  const def = list.find((d) => d.label === step.title);
  if (!def) throw new Error(`no definition for ${step.id} ${step.title}`);
  const id = step.id;
  const start = Number.isFinite(def.start?.x)
    ? [def.start.x, def.start.y]
    : [nieuw.AIRSTRIP_SPEC.x, nieuw.AIRSTRIP_SPEC.y];
  const out = { start: area(start, def.triggerRadius ?? GOTO_RADIUS) };
  if (def.timeLimit)
    Object.assign(out, {
      timeLimit: def.timeLimit,
      timeUp: typeof def.timeUp === 'string' ? def.timeUp : 'tijd op. Zelfs de bus was sneller',
    });
  if (def.scratchFine) out.damageFine = def.scratchFine;
  if (def.requires) out.requires = [def.requires].flat();
  if (def.vehicleFail)
    out.fails = Object.entries({ ...VEHICLE_DEFAULT, ...def.vehicleFail }).map(([k, reason]) => ({
      signal: `vehicle:${k}`,
      reason,
    }));

  if (def.eggs?.fail) out.fails = [...(out.fails || []), { signal: `eggs:${id}`, reason: def.eggs.fail }];

  let stages;
  if (def.type === 'fatbike') {
    // getting hit only sends the player back in the JavaScript game, so the walk itself is the mission
    stages = [
      {
        kind: 'goto',
        at: area([def.dest.x, def.dest.y], GOTO_RADIUS),
        mode: 'foot',
        label: def.label,
        ...(def.talk ? { cues: def.talk.ids } : {}),
      },
    ];
  } else if (def.type === 'checkpoint') {
    stages = [
      {
        kind: 'route',
        label: def.label,
        radius: def.triggerRadius ?? 6,
        bonusSeconds: def.checkpointBonus,
        ...(def.onFoot ? { mode: 'foot' } : {}),
        // the street guides are passed automatically in the JavaScript game, so only the real stops count
        points: def.waypoints.filter((w) => !w.via).map((w) => ({ x: round(w.x), y: round(w.y) })),
      },
    ];
  } else {
    let previous = start;
    const first = [];
    stages = def.stages.flatMap((s) => {
      const made = stage(id, s, previous);
      previous = place(s.target, previous);
      first.push(made?.[0]);
      return made ?? [];
    });
    if (def.eggs)
      out.eggs = {
        from: first[def.eggs.from],
        count: def.eggs.count ?? 100,
        failAt: def.eggs.failAt ?? 0,
        roughSpeed: def.eggs.rough?.speed ?? 1000,
        roughPer: def.eggs.rough?.per ?? 0,
      };
    // F3c (#1485): a night mission starts in the dark
    if (def.night != null)
      Object.assign(
        first.find((m) => m?.kind === 'goto'),
        { clock: def.night, clockIfDay: true },
      );
  }
  const story = step.story || {};
  const intro = story.intro || [];
  if (intro.length) {
    if (stages[0].kind === 'scene' && !stages[0].inline) stages[0].scenes = [...intro, ...stages[0].scenes];
    else stages.unshift({ kind: 'scene', scenes: intro });
  }
  // talk that the JavaScript runner plays itself, outside the definition
  for (const [kind, cues] of Object.entries(RUNNER_CUES[id] || {})) {
    const at = stages.find((s) => s.kind === 'route' || s.signal === `${kind}:${id}`);
    at.cues = [...(at.cues || []), ...cues];
  }
  // the stage the eggs ride from, now that the intro scenes are in place
  if (out.eggs) out.eggs.from = stages.indexOf(out.eggs.from);
  // the card of the whole mission opens with its first objective
  const opening = stages.find((t) => t.kind !== 'scene');
  if (opening && !opening.card && cardOf(def.kaart)) opening.card = cardOf(def.kaart);
  if (opening && !opening.say && def.say) opening.say = def.say;
  if (def.handBack?.say) out.handBack = def.handBack.say;
  out.stages = stages;
  out.outro = story.outro || [];
  out.lateJoin = def.timeLimit || stages.some((s) => s.timeLimit) ? 'window' : 'open';
  return out;
}

// M06 keeps its definition inside game/js/missions.js, which only runs in the game; taken over by hand.
function museum(step) {
  const museumAt = (dx, dy) => [LANDMARKS['Groninger Museum'][0] + dx, LANDMARKS['Groninger Museum'][1] + dy];
  const room = (name, a, c) => {
    const r = MUSEUM_ROOMS.find((x) => x.id === name);
    return [r.cx + a * r.ux - c * r.uy, r.cy + a * r.uy + c * r.ux];
  };
  const vault = (() => {
    const r = MUSEUM_ROOMS.find((x) => x.id === 'zaal3');
    return [MUSEUM_CASE.x + 1.05 * r.uy, MUSEUM_CASE.y - 1.05 * r.ux];
  })();
  const goto = (at, radius, label, extra = {}) => ({
    kind: 'goto',
    at: area(at, radius),
    mode: 'foot',
    label,
    ...extra,
  });
  const hold = (at, seconds, label, extra = {}) => ({
    kind: 'hold',
    at: area(at, HOLD_RADIUS),
    seconds,
    label,
    ...extra,
  });
  const plan = [
    ['A', 'Oké, luister. Het museum ligt op een eiland in het Verbindingskanaal.'],
    ['T', 'Dus we moeten zwemmen.'],
    ['A', 'Er zijn bruggen, Tammo. Eerst de stroomkast bij de fietsenstalling.'],
    ['A', "Dan draaien de camera's de hele nacht een filmpje van een leeg museum."],
    ['T', 'En de bewakers?'],
    ['A', 'Die lopen rond met zaklampen. Blijf uit hun licht.'],
    ['A', 'In zaal 3 hangen lasers. Bukken, springen, wachten. Daarachter staat de vitrine.'],
    ['T', 'Met een slot erop. En de code?'],
    ['A', 'Achttien karaat uit 1953. Raad eens.'],
    ['A', 'Naar binnen kan via de achterdeur: slotje openpeuteren en sluipen.'],
    ['T', 'Of we worden schoonmakers. Ik heb twee overalls "geleend". En een emmer.'],
    ['T', 'Jij bent de baas. Jij kiest.'],
  ];
  const sneak = { ifTag: 'sluip' },
    cleaner = { ifTag: 'vermomd' };
  const stages = [
    { kind: 'scene', scenes: [step.homeScene.id, ...step.story.intro] },
    { kind: 'scene', inline: plan },
    {
      kind: 'choice',
      label: 'Het plan',
      question: 'Jij bent de baas. Jij kiest.',
      options: [
        { label: 'Achterdeur', reply: 'Aanpak: sluipen via de achterdeur.', tag: 'sluip' },
        { label: 'Schoonmakers', reply: 'Aanpak: vermomd als schoonmakers. Overall aan, emmer mee.', tag: 'vermomd' },
      ],
    },
    goto(museumAt(-29, -38), 5, 'Sluip naar de stroomkast'),
    hold(museumAt(-29, -38), 3.2, "Camera's op herhaling"),
    goto(room('achterdeur', -9, 0), 1.6, 'Naar de achterdeur', sneak),
    hold(room('achterdeur', -9, 0), 3, 'Peuter het slot open', sneak),
    goto(room('deur1', 0, 0.4), 1.4, 'Sluip door zaal 1', sneak),
    hold(room('atrium', 1, 2.3), 2, 'Rol het pasje van de bewaker', cleaner),
    goto(room('gang', -6, 0), 1.4, 'Door de glazen deur', cleaner),
    goto(room('deur3', 0, 0.5), 1.3, 'Door de Entreehal', { cues: ['M06.2'] }),
    { kind: 'signal', signal: 'heist:lasers', count: 1, label: 'Door de lasers van zaal 3' },
    hold(vault, 4.2, 'Kraak de vitrine'),
    { kind: 'scene', scenes: ['M06.3:0-4'], label: 'De vitrine' },
    goto([37.92, 776.83], 6, 'Alarm! Rennen, naar de boot', {
      mode: 'any',
      stars: 2,
      inlineCue: [
        ['T', 'Instappen! De motor draait al!'],
        ['A', 'Tammo, sinds wanneer kun jij varen?'],
        ['T', 'Sinds nu. Vol gas!'],
      ],
    }),
    goto([-26.96, 855.4], 14, 'Naar de kade bij het Hoofdstation', {
      mode: 'boat',
      noFact: 'wanted',
      cues: ['M06.3:4-9', 'M06.3:9-17'],
    }),
  ];
  const windowFrom = stages.findIndex((s) => s.label === "Camera's op herhaling") + 1;
  return {
    start: area([29.31, 740.73], GOTO_RADIUS),
    lateJoin: 'open',
    requires: ['gear:heist', 'night'],
    stages,
    outro: [],
    // three minutes without cameras, from the fuse box until the case is open; once over time 90 seconds more
    window: {
      from: windowFrom,
      until: stages.findIndex((s) => s.label === 'Kraak de vitrine'),
      seconds: 180,
      extra: 90,
      extend: "De camera's gaan weer aan! Ik zet ze nog één keer op herhaling: anderhalve minuut. Opschieten!",
      reason: "de tijd is om. De camera's staan weer aan",
    },
  };
}

export const fromDefs = (step) => (step.id === 'M06' ? museum(step) : generic(step));
