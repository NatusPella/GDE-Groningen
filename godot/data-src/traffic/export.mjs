// Writes closures.json from game/js/roadclosuresdata.js. Run: node godot/data-src/traffic/export.mjs
import { writeFileSync } from 'node:fs';
import { ROAD_CLOSURES } from '../../../game/js/roadclosuresdata.js';

const rows = ROAD_CLOSURES.map((c) => ({ id: c.id, a: c.a, b: c.b, bars: c.bars }));
writeFileSync(new URL('closures.json', import.meta.url), '[\n' + rows.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n');
