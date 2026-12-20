// Hulpmiddel: een kerk uit game/landmarkkits.json (index) vanuit vier hoeken, voor de eigen beeldcontrole (PNG buiten git).
//   node scripts/hero/kerk_kijk.mjs <index> <uit.png> [niveau=0]
import '../node3d.mjs';
import fs from 'node:fs';
import { renderModel, cameraFromLookAt, groupsFromGeometry } from '../lib/model_render.mjs';
import { encodePng } from '../lib/jpeg_decode_beeld.mjs';
const LK = await import('../../game/js/landmarkkit.js');
const [, , idx, out, lod = '0'] = process.argv;
const item = JSON.parse(fs.readFileSync('game/landmarkkits.json', 'utf8')).items[Number(idx)];
const p = LK.landmarkParams(item), g = LK.landmarkGeometry(p, Number(lod));
const groups = groupsFromGeometry(g.geometry);
const d = Math.max(p.len, p.wid) * 1.6 + 15, W = 320, H = 240, rgb = new Uint8Array(W * 2 * H * 2 * 3);
[0, 90, 180, 270].forEach((az, k) => {
  const a = p.angle + (az * Math.PI) / 180;
  const cam = cameraFromLookAt([p.x + Math.cos(a) * d, 4, p.y + Math.sin(a) * d], [p.x, (p.top || 12) * 0.4, p.y], 50);
  const r = renderModel(groups, { x: p.x, y: p.y, angle: p.angle }, cam, W, H);
  const ox = (k % 2) * W, oy = Math.floor(k / 2) * H;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) rgb[((oy + y) * W * 2 + ox + x) * 3 + c] = r.rgb[(y * W + x) * 3 + c];
});
fs.writeFileSync(out, encodePng(W * 2, H * 2, rgb));
console.log(item.n, p.ctype, p.len.toFixed(1), p.wid.toFixed(1), 'rects', p.rects ? p.rects.map((r) => r.role[0] + ':' + (r.x1 - r.x0).toFixed(0) + 'x' + (r.z1 - r.z0).toFixed(0)).join(' ') : '-', 'ends', JSON.stringify(p.ends));
