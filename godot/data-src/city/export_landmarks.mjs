// Writes landmarks.json: the map points that applyMapExtras takes from game modules. Run by hand while the JavaScript
// game exists: node godot/data-src/city/export_landmarks.mjs
import fs from 'node:fs';
import { stedenLandmarks } from '../../../game/js/landmarks/herosteden_markers.js';
import { STAD3_ALL_PLACES } from '../../../game/js/landmarks/stad3places.js';

const out = { herosteden: stedenLandmarks(), stad3: STAD3_ALL_PLACES.map(({ name, x, y, kind }) => ({ name, x, y, kind })) };
fs.writeFileSync(new URL('landmarks.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
