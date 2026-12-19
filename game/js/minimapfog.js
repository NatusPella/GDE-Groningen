// De mist op de minikaart (playtest 19-12): hetzelfde ontdekkingsmasker als de grote kaart (fogmasklive.js), als één klein doek rond
// de speler (een cel per 100 m) dat met één drawImage over het land gaat. Het doek wordt alleen opnieuw gevuld als de speler een
// cel opschuift of het masker groeit; elk beeld kost verder één drawImage. De rand is zacht door de bilineaire opschaling.
// Samen spelen: elk scherm tekent zijn eigen masker (per speler, #429).
import { getFogMask } from './fogmasklive.js';
import { fogShown } from './fogmask.js';
import { getSettings } from './settings.js';
import { dsKleur } from './kaartkleuren.js';

const MINI_FOG_ALPHA = 0.72; // iets lichter dan de grote kaart: de minikaart moet de weg vooruit nog laten zien

// Het venster in cellen rond (x, y) met straal r meter: { i0, j0, n } (n x n cellen), op het raster van het masker. Puur.
function fogWindow(m, x, y, r) {
  const half = Math.ceil(r / m.res) + 2;
  const ci = Math.floor((x - m.x0) / m.res), cj = Math.floor((y - m.y0) / m.res);
  return { i0: ci - half, j0: cj - half, n: half * 2 + 1 };
}

// De dekking (0 tot 255) per cel van het venster, rij voor rij: 0 waar gezien, anders de mist. Puur, voor de test.
function fogWindowAlpha(m, win, out = new Uint8Array(win.n * win.n), alpha = MINI_FOG_ALPHA) {
  const a = Math.round(255 * alpha);
  for (let j = 0; j < win.n; j++) {
    const fj = win.j0 + j;
    for (let i = 0; i < win.n; i++) {
      const fi = win.i0 + i;
      const seen = fj >= 0 && fj < m.h && fi >= 0 && fi < m.w && m.bits[fj * m.w + fi] === 1;
      out[j * win.n + i] = seen ? 0 : a;
    }
  }
  return out;
}

let cache = null; // { canvas, ctx, img, i0, j0, n, stamp }

// Op de minikaart (hud_panel.js, ctx in wereldmeters, noord boven): de mist over het land, onder de pictogrammen.
export function drawMinimapFog(ctx, x, y, r) {
  if (!fogShown(getSettings()) || typeof document === 'undefined') return;
  const m = getFogMask();
  const win = fogWindow(m, x, y, r);
  if (!cache || cache.n !== win.n) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = win.n;
    const g = canvas.getContext('2d');
    if (!g) return;
    cache = { canvas, ctx: g, img: g.createImageData(win.n, win.n), alpha: new Uint8Array(win.n * win.n), i0: NaN, j0: NaN, n: win.n, stamp: -1 };
    const hex = dsKleur('glas').replace('#', '');
    cache.rgb = [0, 2, 4].map((k) => parseInt(hex.slice(k, k + 2), 16));
  }
  if (cache.i0 !== win.i0 || cache.j0 !== win.j0 || cache.stamp !== m.stamp) {
    fogWindowAlpha(m, win, cache.alpha);
    const px = cache.img.data, [r0, g0, b0] = cache.rgb;
    for (let k = 0; k < cache.alpha.length; k++) { const o = k * 4; px[o] = r0; px[o + 1] = g0; px[o + 2] = b0; px[o + 3] = cache.alpha[k]; }
    cache.ctx.putImageData(cache.img, 0, 0);
    cache.i0 = win.i0; cache.j0 = win.j0; cache.stamp = m.stamp;
  }
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(cache.canvas, m.x0 + win.i0 * m.res, m.y0 + win.j0 * m.res, win.n * m.res, win.n * m.res);
  ctx.restore();
}
