// Beeldregressie op scene-uitvoer (#1301): scripts/beeld/vergelijk.mjs op synthetische PNG's in een tijdelijke map binnen de repo. Geen Electron.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePng } from './lib/pngdiff.mjs';
import { vergelijkScenes, uitkomst } from './beeld/vergelijk.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = path.join(ROOT, '.beeldregressie', 'vergelijk-test-' + process.pid);
const beeld = (w, h, f) => { const data = Buffer.alloc(w * h * 4); for (let i = 0; i < w * h; i++) { const [r, g, b] = f(i % w, Math.floor(i / w)); data.set([r, g, b, 255], i * 4); } return { w, h, data }; };
const zet = (map, id, img) => { fs.mkdirSync(map, { recursive: true }); fs.writeFileSync(path.join(map, id + '.png'), encodePng(img)); };
const grid = (x, y) => [(x * 3) & 255, (y * 5) & 255, ((x ^ y) * 7) & 255];
try {
  const n = path.join(tmp, 'nieuw'), r = path.join(tmp, 'ref');
  zet(r, 'gelijk', beeld(128, 96, grid)); zet(n, 'gelijk', beeld(128, 96, grid));
  zet(r, 'anders', beeld(128, 96, grid)); zet(n, 'anders', beeld(128, 96, (x, y) => (x < 64 ? [250, 10, 10] : grid(x, y))));
  zet(r, 'maat', beeld(128, 96, grid)); zet(n, 'maat', beeld(64, 48, grid));
  zet(n, 'zonderref', beeld(128, 96, grid)); zet(r, 'zondernieuw', beeld(128, 96, grid));
  fs.writeFileSync(path.join(n, '_smoke1.png'), 'geen png');
  const rijen = vergelijkScenes({ nieuw: n, ref: r, diffMap: path.join(n, 'diff') });
  const st = Object.fromEntries(rijen.map((x) => [x.id, x.status]));
  assert.deepEqual(st, { anders: 'afwijking', gelijk: 'ok', maat: 'ander-formaat', zonderref: 'geen-ref', zondernieuw: 'geen-nieuw' });
  assert.ok(fs.existsSync(path.join(n, 'diff', 'anders.png')), 'een afwijking krijgt een diffbeeld');
  assert.equal(uitkomst(rijen.filter((x) => x.id === 'gelijk')), 0);
  assert.equal(uitkomst(rijen.filter((x) => x.status === 'geen-ref')), 0, 'ontbrekende referentie is alleen met --streng rood');
  assert.equal(uitkomst(rijen.filter((x) => x.status === 'geen-ref'), { streng: true }), 1);
  assert.equal(uitkomst(rijen), 1);
  assert.deepEqual(vergelijkScenes({ nieuw: n, ref: r, scenes: ['gelijk'] }).map((x) => x.status), ['ok'], '--scenes beperkt de vergelijking');
  console.log('beeld_vergelijk_test: ok');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
