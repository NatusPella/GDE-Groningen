// Town profiles (game/js/stadsprofielen.js) and village football clubs (game/js/voetbalparken.js) as data for the
// Godot port: node godot/tools/province/convert.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOWN_PROFILES, townCentre, winkelhart } from '../../../game/js/stadsprofielen.js';
import { makeParkIndex } from '../../../game/js/voetbalparken.js';
import raw from '../../../game/js/voetbalparkendata.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const text = {};
const round = (v) => Math.round(v * 10) / 10;

const towns = TOWN_PROFILES.map((t) => {
  const c = townCentre(t),
    w = winkelhart(t),
    key = `province.town.${t.id}`;
  const lines = {};
  for (const [part, list] of Object.entries(t.sfeer)) {
    lines[part] = list.map((line, i) => {
      text[`${key}.${part}.${i}`] = line;
      return `${key}.${part}.${i}`;
    });
  }
  const shops = t.shops.map((s, i) => {
    text[`${key}.shop.${i}`] = `${s.name}: ${s.line}`;
    return { kind: s.kind, text: `${key}.shop.${i}` };
  });
  return {
    id: t.id,
    x: round(c.x),
    y: round(c.y),
    shopX: round(w.x),
    shopY: round(w.y),
    reach: t.reach,
    props: t.props,
    lines,
    shops,
  };
});
fs.writeFileSync(path.join(root, 'data-src/province/towns.json'), JSON.stringify(towns, null, 1) + '\n');

// per club: its park (and training fields) and the invented name
const clubs = makeParkIndex(raw).clubs.map((c) => {
  text[`province.club.${c.placeId}`] = c.naam;
  const field = (p) => [round(p.x), round(p.y), Math.round((p.r || 0) * 1000) / 1000, Math.round(p.a)];
  return { id: c.placeId, shirt: c.shirt, park: field(c.park), more: c.trainingsvelden.map(field) };
});
fs.writeFileSync(path.join(root, 'data-src/province/parks.json'), JSON.stringify(clubs) + '\n');
fs.writeFileSync(path.join(root, 'text/province.nl.json'), JSON.stringify(text, null, 1) + '\n');
console.log(`${towns.length} towns, ${clubs.length} clubs, ${Object.keys(text).length} texts`);
