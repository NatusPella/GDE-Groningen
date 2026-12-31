// Writes the Phosphor icons that are already in the repository (game/js/phosphordata.js, MIT, ADR 0041) as SVG
// files for Godot, and the table of meanings (game/js/iconmap.js). Nothing is downloaded.
// Usage: node godot/tools/ui/icons.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ICON_MAP } from '../../../game/js/iconmap.js';
import { PHOSPHOR } from '../../data-src/ui/phosphordata.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));
const out = `${root}/src/Gde.Game/Ui/icons`;
mkdirSync(out, { recursive: true });

const names = [...new Set(Object.values(ICON_MAP))].sort();
for (const name of names) {
  const [regular] = PHOSPHOR[name];
  // white, so the engine tints it with the colour of the text
  writeFileSync(
    `${out}/${name}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 256 256" fill="#ffffff">${regular}</svg>\n`,
  );
}
const meanings = Object.fromEntries(Object.entries(ICON_MAP).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(`${root}/data-src/ui/icons.json`, `${JSON.stringify(meanings, null, 1)}\n`);
console.log(`${names.length} iconen, ${Object.keys(meanings).length} betekenissen`);
