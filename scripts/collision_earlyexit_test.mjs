// Botsing tegen gebouwen (#1758): de vroege uitstap uit de vijf passes geeft dezelfde uitkomst als altijd vijf passes.
// De oude variant wordt uit de bron afgeleid (de regel met de uitstap eruit) en naast de echte gezet.
// Draai: node scripts/collision_earlyexit_test.mjs
import './node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'game', 'js');
const src = fs.readFileSync(path.join(dir, 'collision.js'), 'utf8');
const regel = /^\s*if \(x === x0 && y === y0\) break;.*$/m;
if (!regel.test(src)) { console.error('FAIL: de vroege uitstap staat niet in collision.js'); process.exit(1); }
const oud = path.join(dir, '_collision_oud_test.js');
fs.writeFileSync(oud, src.replace(regel, ''));
let bad = 0, n = 0;
try {
  const nieuw = await import('../game/js/collision.js');
  const ouder = await import('../game/js/_collision_oud_test.js');
  const sq = (x0, y0, x1, y1) => ({ pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], bounds: [x0, y0, x1, y1] });
  // een krappe doorgang tussen twee panden en een los pand
  const bs = [sq(0, 0, 10, 10), sq(10.6, 0, 20, 10), sq(30, 30, 34, 36)];
  const map = { buildingsNear: () => bs, roadsNear: () => [], railsNear: () => [], footwaysNear: () => [], waterNear: () => [], treesNear: () => [] };
  const punten = [[5, 5], [10.3, 5], [10.3, 0.2], [15, 9], [-0.2, -0.2], [32, 33], [31, 29.8], [50, 50], [10.6, 10.1], [9.9, 4]];
  for (const R of [0.3, 0.4, 0.6]) for (const [x, y] of punten) {
    const a = nieuw.resolveBuildingCollisions(x, y, R, map), b = ouder.resolveBuildingCollisions(x, y, R, map);
    n++; if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.error('FAIL', x, y, R, a, b); }
  }
} finally { fs.rmSync(oud, { force: true }); }
console.log(bad ? `${bad} van ${n} fout` : `collision_earlyexit_test: ${n} vergelijkingen OK`);
process.exit(bad ? 1 : 0);
