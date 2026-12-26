// De pure botmodules die bot.page.js als window.__bot* verwacht, voor de testbank (run.mjs zet ze zelf in zijn pagina).
// Zonder deze modules verloor de bot in de coöp-testbank de fietsrace van M05 en kon hij board- en stuntstappen niet.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PAGE_MODULES = {
  nav: '__botNav',
  board: '__botBoard',
  bikerace: '__botBikeRace',
  race: '__botRace',
  stunt: '__botStunt',
  landroute: '__botLandRoute',
  boat: '__botBoat',
  menu: '__botMenu',
  cheatplan: '__botCheat',
};

export function pageModules() {
  return Object.entries(PAGE_MODULES)
    .map(([file, global]) => {
      const src = fs.readFileSync(path.join(HERE, file + '.mjs'), 'utf8');
      const names = [...src.matchAll(/^export (?:const|function|class) (\w+)/gm)].map((m) => m[1]);
      return `window.${global} = (() => {\n${src.replace(/^export (const|function|class) /gm, '$1 ')}\nreturn { ${names.join(', ')} };\n})();\n`;
    })
    .join('');
}
