// The JSON data of the game: godot/data-src/shared, and game/ for what has not moved there yet (ADR 0123). The C#
// side is Gde.World.SharedData.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** The path of `name` (for example 'storydata/script.json'), relative to the repository, with forward slashes. */
export function sharedData(name, repo = REPO) {
  const moved = `godot/data-src/shared/${name}`;
  return fs.existsSync(path.join(repo, 'godot/data-src/shared')) ? moved : `game/${name}`;
}
