// Writes closures.json and fleet.json from the JavaScript game. Run: node godot/data-src/traffic/export.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { KIND_GEWICHT } from '../../../game/js/fleetdata.js';
import { ROAD_CLOSURES } from '../../../game/js/roadclosuresdata.js';

const rows = ROAD_CLOSURES.map((c) => ({ id: c.id, a: c.a, b: c.b, bars: c.bars }));
writeFileSync(
  new URL('closures.json', import.meta.url),
  '[\n' + rows.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n',
);

// fleet.json: which wijk drives what (trafficfleet.js, fleetdata.js)
const fleetSource = readFileSync(new URL('../../../game/js/trafficfleet.js', import.meta.url), 'utf8');
const wijken = Function(`return ${fleetSource.match(/const WIJK_PROFILE = (\{[\s\S]*?\n\});/)[1]}`)();
const stad = JSON.parse(readFileSync(new URL('../../../game/stad.json', import.meta.url)));
const points = stad.meta.neighbourhoodPoints.map((h) => [
  Math.round(h.x),
  Math.round(h.y),
  wijken[h.name] || 'standaard',
]);
writeFileSync(new URL('fleet.json', import.meta.url), JSON.stringify({ profiles: KIND_GEWICHT, points }) + '\n');
