// Gegevensbestanden die uit game/ zijn verhuisd (#1919): de wereldbouw mag niets onder game/ nodig hebben. Het JavaScript-spel
// laadt ze nog naast index.html (desktop/build.mjs en web/build.mjs zetten ze daar neer); tests en scripts lezen ze hier.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// naam in de spelmap -> pad in de repo
export const MOVED = {
  'facilities.json': 'godot/data-src/places/facilities.json',
  'shopplaces.json': 'godot/data-src/places/shopplaces.json',
  'marinas.json': 'godot/data-src/places/marinas.json',
  'data/mapillary_borden.json.gz': 'godot/data-src/scenery/mapillary_borden.json.gz',
};

export const gameFile = (name) => path.join(ROOT, MOVED[name] || `game/${name}`);
export const gameUrl = (name) => pathToFileURL(gameFile(name));

// de verhuisde bestanden in een klaargezette spelmap
export function stageMoved(out) {
  for (const name of Object.keys(MOVED)) {
    fs.mkdirSync(path.dirname(path.join(out, name)), { recursive: true });
    fs.copyFileSync(gameFile(name), path.join(out, name));
  }
}
