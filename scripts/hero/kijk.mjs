// Beeldcontrole voor de eigen beoordeling: per gebouw foto | render vanuit dezelfde camera op groter formaat, naar een map buiten git.
//   node scripts/hero/kijk.mjs <slug> <uitmap> [breed=512] [fov=65]
import fs from 'node:fs';
import path from 'node:path';
import { allBuildings } from '../lib/gebouw_bronnen.mjs';
import { decodeJpeg, encodePng } from '../lib/jpeg_decode_beeld.mjs';
import { renderModel, cameraFromImage } from '../lib/model_render.mjs';
import { compareCommons } from '../lib/gebouw_vergelijk_kern.mjs';
import { CACHE } from '../lib/beeld_bronnen.mjs';
const { wgsToWorld } = await import('../../game/js/rdnew.js');
const [, , slug, out, wArg = '512', fovArg = '65'] = process.argv;
const b = (await allBuildings()).find((x) => x.slug === slug);
const dir = path.join(CACHE, slug, 'mapillary');
const meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'));
const groups = b.build(0);
fs.mkdirSync(out, { recursive: true });
for (const r of meta.beelden) {
  const f = path.join(dir, r.id + '.jpg'); if (!fs.existsSync(f)) continue;
  const ph = decodeJpeg(fs.readFileSync(f), { maxWidth: Number(wArg) });
  const [cx, cy] = wgsToWorld(r.la, r.lo);
  const rr = renderModel(groups, b.fp, cameraFromImage(cx, cy, r.hd, { fovDeg: Number(fovArg) }), ph.width, ph.height);
  const w = ph.width * 2, rgb = new Uint8Array(w * ph.height * 3);
  for (let y = 0; y < ph.height; y++) for (let x = 0; x < ph.width; x++) for (let c = 0; c < 3; c++) { rgb[(y * w + x) * 3 + c] = ph.rgb[(y * ph.width + x) * 3 + c]; rgb[(y * w + ph.width + x) * 3 + c] = rr.rgb[(y * ph.width + x) * 3 + c]; }
  fs.writeFileSync(path.join(out, `${slug}_${r.id}.png`), encodePng(w, ph.height, rgb));
  console.log(slug, r.id, 'kant', r.side, 'afstand', r.d);
}

// Commons-foto's: foto | beste render van de acht hoofdkanten
const cdir = path.join(CACHE, slug, 'commons');
if (fs.existsSync(path.join(cdir, 'meta.json'))) {
  const cm = JSON.parse(fs.readFileSync(path.join(cdir, 'meta.json'), 'utf8'));
  for (const r of cm.beelden) {
    const ph = decodeJpeg(fs.readFileSync(path.join(cdir, r.n + '.jpg')), { maxWidth: Number(wArg) });
    const { res, render } = compareCommons(b, groups, { w: ph.width, h: ph.height, rgb: ph.rgb }, { renderW: ph.width });
    const h = Math.max(ph.height, render.h), w = ph.width + render.w, rgb = new Uint8Array(w * h * 3).fill(30);
    for (const [im, ox] of [[{ w: ph.width, h: ph.height, rgb: ph.rgb }, 0], [render, ph.width]]) for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) for (let c = 0; c < 3; c++) rgb[(y * w + ox + x) * 3 + c] = im.rgb[(y * im.w + x) * 3 + c];
    fs.writeFileSync(path.join(out, `${slug}_c${r.n}.png`), encodePng(w, h, rgb));
    console.log(slug, 'commons', r.n, r.titel, 'kant', res.kant, 'score', res.score.toFixed(2));
  }
}
