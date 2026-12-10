// voor/na-bladen van de UI-kritiekschermen: per blad 2 schermen, links 22-11, rechts nu
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const VOOR = 'C:/Users/abuis/gde-ui-critic-22-11';
const NA = process.env.NA || 'uikritiek';
const schermen = process.argv.slice(2);
fs.mkdirSync('paren', { recursive: true });
for (let i = 0; i < schermen.length; i += 2) {
  const set = schermen.slice(i, i + 2);
  const files = set.flatMap((s) => [`${VOOR}/${s}_1080p.jpg`, `${NA}/${s}_1080p.jpg`]);
  const r = spawnSync('node', ['blad.mjs', `paren/${set.join('+')}.jpg`, '2', '960', ...files], { encoding: 'utf8' });
  console.log(r.stdout.trim());
}
