// De testbank geeft de spelbot dezelfde vensterwaarden als run.mjs (#1728): anders speelt hij M05 en de stunts blind.
import fs from 'node:fs';
import vm from 'node:vm';
import { pageModules, PAGE_MODULES } from './bot/pagemodules.mjs';

const lees = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
let n = 0,
  fails = 0;
const ok = (v, what) => {
  n++;
  if (!v) {
    fails++;
    console.log('FAIL ' + what);
  }
};

const window = {};
vm.runInNewContext(pageModules(), { window, console });
const page = lees('scripts/bot/bot.page.js'),
  run = lees('scripts/bot/run.mjs');
for (const global of Object.values(PAGE_MODULES)) {
  ok(window[global] && Object.keys(window[global]).length > 0, global + ' staat in de pagina');
  ok(run.includes(global + ' = (() => {'), 'run.mjs zet ' + global + ' ook');
  // elke naam die de pagina van deze module gebruikt, moet erin zitten
  const alias = [...page.matchAll(new RegExp(`const (\\w+) = window\\.${global}\\b`, 'g'))].map((m) => m[1]);
  for (const a of alias)
    for (const m of page.matchAll(new RegExp(`\\b${a}\\.(\\w+)`, 'g')))
      ok(window[global][m[1]] !== undefined, `${global}.${m[1]} bestaat`);
}
ok(/pageModules\(\)/.test(lees('scripts/coop/testbank.mjs')), 'de testbank zet de modules in de botpagina');

console.log(`${n - fails}/${n} ok`);
process.exit(fails ? 1 : 0);
