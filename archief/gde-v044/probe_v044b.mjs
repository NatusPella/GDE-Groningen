import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const imp = (f) => import(pathToFileURL(path.resolve('game/js', f)).href);
const prev = await imp('cutpreview.js');
const script = JSON.parse(fs.readFileSync('game/storydata/script.json', 'utf8'));
const src = fs.readFileSync('game/js/missionstory.js', 'utf8');
const cat = prev.buildCatalog({ script, npcSource: src });
// observed: scene length ~28.5 s, line starts (rel) 0.6, 8.6, 11.4, 15.5, 19.5, 23.4
const want = [0.6, 8.6, 11.4, 15.5, 19.5, 23.4];
for (const e of cat) {
  if (!e.scene) continue;
  if (e.duration < 25 || e.duration > 32) continue;
  const starts = e.lines.map((l) => +l.at.toFixed(1));
  let score = 0;
  for (const w of want) if (starts.some((s) => Math.abs(s - w) < 0.8)) score++;
  console.log(String(score) + '/6', e.id.padEnd(22), 'dur', e.duration.toFixed(1), '| starts', starts.join(','));
}
