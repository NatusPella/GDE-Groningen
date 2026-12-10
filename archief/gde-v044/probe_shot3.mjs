import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const imp = (f) => import(pathToFileURL(path.resolve('game/js', f)).href);
const prev = await imp('cutpreview.js');
const script = JSON.parse(fs.readFileSync('game/storydata/script.json', 'utf8'));
const src = fs.readFileSync('game/js/missionstory.js', 'utf8');
const cat = prev.buildCatalog({ script, npcSource: src });
const e = cat.find((x) => x.id === 'M02.outro');
const anchor = { x: 0, y: 0, facing: 0, z: 0 };
console.log('shot 3 (orbit) t=20.49..24.38, the reported black window:');
for (let t = 20.5; t <= 24.3; t += 0.4) {
  const c = e.scene.sample(t, anchor, null).camera;
  const d = Math.hypot(c.lookAt.x - c.position.x, c.lookAt.y - c.position.y, c.lookAt.z - c.position.z);
  console.log('t=' + t.toFixed(1), 'pos', c.position.x.toFixed(2), c.position.y.toFixed(2), c.position.z.toFixed(2),
    '| y', c.position.y.toFixed(2), '| dist-to-look', d.toFixed(2), '| fov', c.fov, '| shot', c.shotIndex);
}
