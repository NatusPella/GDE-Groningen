// Writes what the city build takes from game modules: landmarks.json (the map points of applyMapExtras) and
// interiors.json (the floor plans the GameMap hangs on buildings, and the museum's courts and levels). Run by hand
// while the JavaScript game exists: node godot/data-src/city/export_landmarks.mjs
import fs from 'node:fs';
import { stedenLandmarks } from '../../../game/js/landmarks/herosteden_markers.js';
import { STAD3_ALL_PLACES } from '../../../game/js/landmarks/stad3places.js';
import { INTERIEUREN } from '../../../game/js/interieurplan.js';
import { attachMuseumPlan } from '../../../game/js/museumplan.js';

const out = {
  herosteden: stedenLandmarks(),
  stad3: STAD3_ALL_PLACES.map(({ name, x, y, kind }) => ({ name, x, y, kind })),
};
fs.writeFileSync(new URL('landmarks.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');

// (attachMuseumPlan on a stand-in: openAreas and zones are what reaches a tile, the rooms are worked out again at load)
const museum = attachMuseumPlan([{ landmark: 'Groninger Museum', parts: [] }]);
const plans = { interiors: INTERIEUREN, museum: { openAreas: museum.openAreas, zones: museum.zones } };
fs.writeFileSync(new URL('interiors.json', import.meta.url), JSON.stringify(plans) + '\n');
