import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const imp = (f) => import(pathToFileURL(path.resolve('game/js', f)).href);
const prev = await imp('cutpreview.js');
const script = JSON.parse(fs.readFileSync('game/storydata/script.json', 'utf8'));
const src = fs.readFileSync('game/js/missionstory.js', 'utf8');
const cat = prev.buildCatalog({ script, npcSource: src });
// observed line starts relative to the first line at 375.1
const obs = [0, 8.0, 10.8, 14.9, 18.9, 22.8];
const res = [];
for (const e of cat) {
  if (!e.scene) continue;
  const st = e.lines.map((l) => l.at);
  for (let i = 0; i + obs.length <= st.length; i++) {
    let err = 0;
    for (let k = 0; k < obs.length; k++) err += Math.abs((st[i + k] - st[i]) - obs[k]);
    res.push([err / obs.length, e.id, e.duration.toFixed(1), i, st.map((x) => x.toFixed(1)).join(',')]);
  }
}
res.sort((a, b) => a[0] - b[0]);
for (const r of res.slice(0, 8)) console.log('err', r[0].toFixed(2), '|', r[1], '| dur', r[2], '| startline', r[3], '|', r[4]);
