// Writes agenda.json, streetscenes.json and ../../text/services.nl.json from the JavaScript game.
// Run: node godot/data-src/services/export.mjs
import { writeFileSync } from 'node:fs';
import { AGENDA, KINDS, centreOf } from '../../../game/js/evenementen.js';
import { EVENTEN } from '../../../game/js/evenementtaken.js';
import { EVENT_KINDS, EVENT_LINES } from '../../../game/js/streetevents.js';
import { MELDING_TEKST } from '../../../game/js/meldingsdoel.js';
import {
  QUAKE_BARKS,
  QUAKE_NEWS,
  ALGAE_SIGN,
  ALGAE_NEWS,
  ALGAE_SWIM_MSG,
  GERMAN_LINES,
  GERMAN_HELLO,
} from '../../../game/js/eventrules.js';

const out = (name, data) => writeFileSync(new URL(name, import.meta.url), JSON.stringify(data, null, 1) + '\n');
const round = (v) => Math.round(v * 100) / 100;
const text = {
  'services.siren.on': 'Zwaailicht en sirene aan: opzij, opzij!',
  'services.siren.off': 'Zwaailicht en sirene uit',
  'services.call.fire': 'Melding voor de brandweer',
  'services.call.medical': 'Iemand heeft een ambulance nodig',
  'services.date.now': 'nu',
  'services.date.today': 'vandaag',
  'services.date.tomorrow': 'morgen',
  'services.date.soon': 'binnenkort',
  'services.algae.news': ALGAE_NEWS,
  'services.algae.swim': ALGAE_SWIM_MSG,
  'services.algae.sign.title': ALGAE_SIGN[0],
  'services.algae.sign.body': ALGAE_SIGN[1],
};
for (const [kind, line] of Object.entries(MELDING_TEKST)) text[`services.call.${kind}`] = line;
const list = (prefix, lines) =>
  lines.forEach((l, i) => {
    text[`${prefix}.${i}`] = l;
  });
list('services.quake.bark', QUAKE_BARKS);
list('services.quake.news', QUAKE_NEWS);
list('services.tourist.line', GERMAN_LINES);
list('services.tourist.hello', GERMAN_HELLO);

const kinds = Object.entries(KINDS).map(([id, k]) => {
  text[`services.kind.${id}`] = k.naam;
  return {
    id,
    crowd: k.crowd,
    sound: k.sound,
    reach: k.reach,
    closure: k.closure,
    traffic: k.traffic,
    props: k.props,
    icon: k.icon,
  };
});
const events = AGENDA.map((e) => {
  text[`services.event.${e.id}.name`] = e.naam;
  text[`services.event.${e.id}.body`] = e.tekst;
  text[`services.event.${e.id}.place`] = e.plaats;
  const c = centreOf(e);
  return {
    id: e.id,
    kind: e.kind,
    x: round(c.x),
    y: round(c.y),
    from: e.from,
    to: e.to,
    start: e.hours[0],
    end: e.hours[1],
  };
});
const tasks = EVENTEN.map((e) => {
  text[`services.task.${e.id}.name`] = e.naam;
  text[`services.task.${e.id}.place`] = e.plek;
  for (const [vak, line] of Object.entries(e.taken)) text[`services.task.${e.id}.${vak}`] = line;
  return { id: e.id, from: e.van ?? 0, to: e.tot ?? 0, period: e.periode ?? 0, careers: Object.keys(e.taken) };
});
out('agenda.json', { kinds, events, tasks });

const scenes = Object.entries(EVENT_KINDS).map(([id, k]) => {
  text[`services.scene.${id}.name`] = k.nl;
  for (const [role, lines] of Object.entries(EVENT_LINES[id] || {})) list(`services.scene.${id}.${role}`, lines);
  return {
    id,
    start: k.uren[0],
    end: k.uren[1],
    minSeconds: k.duur[0],
    maxSeconds: k.duur[1],
    weight: k.gewicht,
    spot: k.plek,
    dry: !!k.droog,
    rain: !!k.regen,
    weekend: !!k.weekend,
    centre: !!k.centrum,
    area: k.gebied ?? null,
    dog: !!k.hond,
    roles: k.rollen.map((r) => ({
      role: r.rol,
      dx: r.dx,
      dy: r.dy,
      angle: r.da,
      pose: r.pose,
      chance: r.kans ?? 1,
      lines: (EVENT_LINES[id]?.[r.rol] || []).length,
    })),
    props: k.props.map((p) => ({ id: p.id, dx: p.dx, dy: p.dy, angle: p.da })),
  };
});
out('streetscenes.json', { scenes });
out('../../text/services.nl.json', text);
