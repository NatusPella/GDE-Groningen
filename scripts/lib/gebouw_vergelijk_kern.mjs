// Kern van de goedkope beeldvergelijking: model renderen vanuit de camera van een referentiefoto, metrieken, samenvatting per gebouw.
// Zuiver op beelden en modellen; het ophalen van beelden zit in beeld_bronnen.mjs, het rapport in gebouw_rapport.mjs.
import fs from 'node:fs';
import { decodeJpeg } from './jpeg_decode_beeld.mjs';
import { renderModel, cameraFromImage, cameraFromLookAt } from './model_render.mjs';
import { compareImages, compareFramed, THRESH } from './beeld_metrics.mjs';
const { wgsToWorld } = await import('../../game/js/rdnew.js');

export const WIDTH = 256;

export function loadPhoto(file) {
  const d = decodeJpeg(fs.readFileSync(file), { maxWidth: WIDTH });
  return { w: d.width, h: d.height, rgb: d.rgb };
}
const bboxOf = (groups) => {
  let x0 = Infinity, x1 = -Infinity, y1 = 0, z0 = Infinity, z1 = -Infinity;
  for (const g of groups) for (let i = 0; i < g.p.length; i += 3) { x0 = Math.min(x0, g.p[i]); x1 = Math.max(x1, g.p[i]); y1 = Math.max(y1, g.p[i + 1]); z0 = Math.min(z0, g.p[i + 2]); z1 = Math.max(z1, g.p[i + 2]); }
  return { x0, x1, y1, z0, z1 };
};

// Mapillary-beeld: de camera staat waar de fotograaf stond en kijkt waar hij keek
export function compareMapillary(b, groups, ref, photo, { fovDeg = 65, eyeH = 2 } = {}) {
  const [cx, cy] = wgsToWorld(ref.la, ref.lo);
  const cam = cameraFromImage(cx, cy, ref.hd, { eyeH, fovDeg });
  const r = renderModel(groups, b.fp, cam, photo.w, photo.h);
  const res = compareImages({ img: r, mask: r.mask }, { img: photo });
  res.dekking = r.mask.reduce((s, v) => s + v, 0) / r.mask.length;
  return { res, render: r };
}
// 8 hoofdrichtingen rond het gebouw, de beste telt
export function compareCommons(b, groups, photo, { fovDeg = 50, renderW = 192 } = {}) {
  const bb = bboxOf(groups);
  const size = Math.max(bb.x1 - bb.x0, bb.z1 - bb.z0, bb.y1) ;
  const dist = size / (2 * Math.tan((fovDeg * Math.PI) / 360)) * 1.25;
  let best = null;
  for (let k = 0; k < 8; k++) {
    const az = (k * Math.PI) / 4 + b.fp.angle;
    const eye = [b.fp.x + Math.sin(az) * dist, 2, b.fp.y - Math.cos(az) * dist];
    const cam = cameraFromLookAt(eye, [b.fp.x, bb.y1 * 0.4, b.fp.y], fovDeg);
    const r = renderModel(groups, b.fp, cam, renderW, Math.round(renderW * 0.75));
    const res = compareFramed({ img: r, mask: r.mask }, { img: photo });
    res.kant = k;
    if (!best || res.score > best.res.score) best = { res, render: r };
  }
  return best;
}

// samenvatting van een gebouw uit de beeldresultaten [{ bron, res }]
export function summarize(items) {
  const use = items.filter((i) => !i.res.onbruikbaar);
  if (!use.length) return { status: 'geen beeld gevonden', score: null, suspects: [], n: 0 };
  let sw = 0, s = 0;
  const cat = {};
  for (const i of use) {
    const wt = i.bron === 'mapillary' ? 1 : 0.5;
    sw += wt; s += wt * i.res.score;
    for (const x of i.res.suspects) cat[x] = (cat[x] || 0) + wt;
  }
  const score = s / sw;
  const suspects = Object.keys(cat).filter((k) => cat[k] >= sw / 2).sort();
  const verdacht = score < THRESH.totaal || suspects.length >= 2;
  return { status: verdacht ? 'verdacht' : 'ok', score, suspects, n: use.length };
}
