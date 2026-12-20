// Steekproef van echte kerken (provincie): kiest per type een gespreide reeks uit game/landmarkkits.json, haalt Mapillary-beelden (cache buiten git),
// rendert het kitmodel vanuit dezelfde camera en schrijft foto | render naar een map buiten git, plus data/cache/gebouwvergelijk/kerken-steekproef.json.
//   node scripts/hero/kerken_steekproef.mjs [uitmap] [--per=8,8,7,4] [--beelden=2] [--geen-netwerk]
import '../node3d.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { kerkenLijst } from './kerken_lijst.mjs';
import { fetchMapillary, fetchCommonsGeo, CACHE } from '../lib/beeld_bronnen.mjs';
import { decodeJpeg, encodePng } from '../lib/jpeg_decode_beeld.mjs';
import { renderModel, cameraFromImage, groupsFromGeometry } from '../lib/model_render.mjs';
import { compareCommons } from '../lib/gebouw_vergelijk_kern.mjs';
const { wgsToWorld } = await import('../../game/js/rdnew.js');
const LK = await import('../../game/js/landmarkkit.js');
const arg = (n, d) => { const a = process.argv.find((x) => x.startsWith('--' + n + '=')); return a ? a.slice(n.length + 3) : d; };
const outDir = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : null;
const per = arg('per', '8,8,7,4').split(',').map(Number), nImg = Number(arg('beelden', 2)), offline = process.argv.includes('--geen-netwerk');
const TYPES = ['saalkerk', 'gotisch', 'romaans', 'klokkenstoel'];

// volgorde van een gespreide keuze: eerst de meest westelijke, dan steeds de kerk die het verst van de gekozen ligt (deterministisch); met naam eerst
export function spreadOrder(list) {
  const named = list.filter((c) => c.name), s = (named.length >= 6 ? named : list).slice().sort((a, b) => a.x - b.x || a.y - b.y);
  const pick = [s[0]];
  while (pick.length < s.length) {
    let best = null, bd = -1;
    for (const c of s) { if (pick.includes(c)) continue; const d = Math.min(...pick.map((p) => Math.hypot(p.x - c.x, p.y - c.y))); if (d > bd) { bd = d; best = c; } }
    pick.push(best);
  }
  return pick;
}
export const spread = (list, n) => spreadOrder(list).slice(0, n);
export const steekproef = (list = kerkenLijst(), counts = per) => TYPES.flatMap((t, k) => spread(list.filter((c) => c.ctype === t), counts[k]));

if (process.argv[1] && import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  const all = kerkenLijst(), items = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'game', 'landmarkkits.json'), 'utf8')).items;
  const rows = [];
  for (const [k, t] of TYPES.entries()) {
    let got = 0, tried = 0;
    for (const c of spreadOrder(all.filter((q) => q.ctype === t))) {
      if (got >= per[k] || tried >= per[k] * 4) break;
      tried++;
      const slug = 'kerk_' + c.i, item = items[c.i], p = LK.landmarkParams(item);
      const groups = groupsFromGeometry(LK.landmarkGeometry(p, 0).geometry);
      const b = { slug, lat: c.lat, lon: c.lon, big: Math.max(c.len, c.wid) / 2, fp: { x: p.x, y: p.y, angle: p.angle } };
      let refs = [];
      if (!offline) { try { refs = await fetchMapillary(b, { max: nImg, dir: path.join(CACHE, slug), radius: 110, maxOff: 35 }); } catch (e) { console.log(slug, 'fout', String(e.message).slice(0, 80)); } }
      let cg = [];
      if (!offline) { try { cg = await fetchCommonsGeo(b, { max: 2, dir: path.join(CACHE, slug) }); } catch (e) { console.log(slug, 'commons fout', String(e.message).slice(0, 80)); } }
      if (!refs.length && !cg.length && !offline) continue;
      got++;
      rows.push({ ...c, o: undefined, slug, beelden: refs.map((r) => ({ id: r.id, side: r.side, d: r.d, at: r.at })), commons: cg.map((r) => ({ titel: r.titel, licentie: r.licentie, handle: r.handle })) });
      console.log(slug.padEnd(10), c.ctype.padEnd(12), (c.name || '-').slice(0, 28).padEnd(28), `${c.len}x${c.wid}`, c.tower, c.choir, 'beelden', refs.length);
      if (outDir) {
        fs.mkdirSync(outDir, { recursive: true });
        for (const r of cg) {
          const ph = decodeJpeg(fs.readFileSync(r.file), { maxWidth: 420 });
          const { render } = compareCommons(b, groups, { w: ph.width, h: ph.height, rgb: ph.rgb }, { renderW: ph.width });
          const w = ph.width * 2, h = Math.max(ph.height, render.h), rgb = new Uint8Array(w * h * 3).fill(30);
          for (const [im, ox] of [[{ w: ph.width, h: ph.height, rgb: ph.rgb }, 0], [render, ph.width]]) for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) for (let q = 0; q < 3; q++) rgb[(y * w + ox + x) * 3 + q] = im.rgb[(y * im.w + x) * 3 + q];
          fs.writeFileSync(path.join(outDir, `${slug}_c${r.n}.png`), encodePng(w, h, rgb));
        }
        for (const r of refs) {
          const ph = decodeJpeg(fs.readFileSync(r.file), { maxWidth: 420 });
          const [cx, cy] = wgsToWorld(r.la, r.lo);
          const rr = renderModel(groups, { x: p.x, y: p.y, angle: p.angle }, cameraFromImage(cx, cy, r.hd, { fovDeg: 65 }), ph.width, ph.height);
          const w = ph.width * 2, rgb = new Uint8Array(w * ph.height * 3);
          for (let y = 0; y < ph.height; y++) for (let x = 0; x < ph.width; x++) for (let q = 0; q < 3; q++) { rgb[(y * w + x) * 3 + q] = ph.rgb[(y * ph.width + x) * 3 + q]; rgb[(y * w + ph.width + x) * 3 + q] = rr.rgb[(y * ph.width + x) * 3 + q]; }
          fs.writeFileSync(path.join(outDir, `${slug}_${r.id}.png`), encodePng(w, ph.height, rgb));
        }
      }
    }
  }
  fs.writeFileSync(path.join(CACHE, 'kerken-steekproef.json'), JSON.stringify(rows));
}
