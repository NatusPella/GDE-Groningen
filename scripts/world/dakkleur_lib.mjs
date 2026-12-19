// De dakkleur van een pand uit de luchtfoto (#1504, docs/GEBOUWEN-REALISME.md): de dakpixels binnen de voetafdruk, ver van de randen,
// zonder diepe schaduw en schittering, hun mediaan, en die kleur ingedeeld in het compacte dakpalet van buildingprofile.js
// (ROOF_COLOURS: de index is `dk` in de rij). Puur: geen netwerk, geen bestanden (fetch_dakkleur.mjs haalt en schrijft).
import { roofColourIndex } from '../../game/js/buildingprofile.js';

export function hsv([r, g, b]) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d > 0) {
    if (mx === r) h = 60 * (((g - b) / d) % 6);
    else if (mx === g) h = 60 * ((b - r) / d + 2);
    else h = 60 * ((r - g) / d + 4);
  }
  if (h < 0) h += 360;
  return { h, s: mx ? d / mx : 0, v: mx };
}

// De dakklasse (naam uit ROOF_COLOURS) van een mediane dakkleur in een genormaliseerd beeld (normaliseImage). flat: het dak is plat
// (3D BAG of OSM); dan alleen de platte klassen, zonnepanelen en sedum (groen). Donkere pannen weerkaatsen de lucht en zijn daarom
// vaak blauwig: pas sterk verzadigd en donker blauw is een zonnepaneel. De drempels zijn op de luchtfoto van de provincie gekozen en
// grof: het doel is het aandeel per buurt, niet elk pand (zie docs/GEBOUWEN-REALISME.md, "Dakkleur").
export function classifyRoof(rgb, flat = false) {
  const { h, s, v } = hsv(rgb);
  const blue = h >= 190 && h <= 270;
  if (h >= 65 && h <= 170 && s > 0.15 && v > 50) return 'groen';
  if (flat) {
    if (blue && s >= 0.3 && v < 130) return 'zonnepanelen';
    if (h >= 20 && h <= 60 && s > 0.1 && v > 130) return 'grind';
    return v < 110 ? 'plat-donker' : 'plat-grijs';
  }
  if ((h <= 40 || h >= 340) && s >= 0.18) {
    if (v <= 110) return 'pannen-bruin';
    return h >= 18 && v > 140 ? 'pannen-oranje' : 'pannen-rood';
  }
  if (blue && s >= 0.35 && v < 120) return 'zonnepanelen';
  if (blue && s >= 0.2 && v >= 120) return 'blauw-geglazuurd';
  if (h > 28 && h <= 60 && s >= 0.14 && s < 0.4 && v >= 70 && v <= 170) return 'riet';
  return v < 135 ? 'pannen-antraciet' : 'grijs';
}
export const classifyRoofIndex = (rgb, flat) => roofColourIndex(classifyRoof(rgb, flat));

// Afstand van een punt tot de rand van een veelhoek, en of het erin ligt
function inPoly(x, y, P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function edgeDist(x, y, P) {
  let m = Infinity;
  for (let i = 0; i < P.length; i++) {
    const [ax, ay] = P[i], [bx, by] = P[(i + 1) % P.length], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
    m = Math.min(m, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return m;
}

// De mediane dakkleur van een voetafdruk in een beeld. img: { w, h, data (RGBA) }; toPx(x, y) -> [px, py] (wereld naar pixel);
// pts: de voetafdruk (wereld); res: meter per pixel. Pixels binnen de afdruk en minstens `margin` m van de rand (kleine panden: de
// helft), zonder schaduw (v < 28) en schittering (v > 245). -> { rgb, n } of null bij te weinig pixels.
export function roofMedian(img, toPx, pts, res, margin = 1.0) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const Q = pts.map((p) => toPx(p[0], p[1]));
  for (const [x, y] of Q) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  if (x1 < 0 || y1 < 0 || x0 >= img.w || y0 >= img.h) return null;
  if (x0 < 0 || y0 < 0 || x1 >= img.w || y1 >= img.h) return null; // half buiten het beeld: een ander beeld heeft hem heel
  const take = (mpx) => {
    const R = [], G = [], B = [];
    for (let py = Math.floor(y0); py <= Math.ceil(y1); py++) for (let px = Math.floor(x0); px <= Math.ceil(x1); px++) {
      const cx = px + 0.5, cy = py + 0.5;
      if (!inPoly(cx, cy, Q) || edgeDist(cx, cy, Q) < mpx) continue;
      const k = (py * img.w + px) * 4, r = img.data[k], g = img.data[k + 1], b = img.data[k + 2];
      const v = Math.max(r, g, b);
      if (v < 28 || v > 245) continue;
      R.push(r); G.push(g); B.push(b);
    }
    return [R, G, B];
  };
  let [R, G, B] = take(margin / res);
  if (R.length < 6) [R, G, B] = take(margin / res / 2);
  if (R.length < 6) return null;
  const med = (a) => { a.sort((p, q) => p - q); return a[a.length >> 1]; };
  return { rgb: [med(R), med(G), med(B)], n: R.length };
}

// Het beeld genormaliseerd per kanaal (#1504): de luchtfoto heeft een waas (een grijsblauwe sluier over alles) en een voorjaarsbelichting.
// Per kanaal het 1e en het 99e percentiel van het hele vak naar 0 en 255: de waas en de kleurzweem gaan eraf, zodat rode pannen rood
// zijn en antraciet donker ("zomerlicht": een heldere, neutrale middagbelichting). Werkt in place; geeft het beeld terug.
export function normaliseImage(img) {
  const n = img.w * img.h, lo = [0, 0, 0], hi = [255, 255, 255];
  const step = n > 300000 ? 7 : 1; // een steekproef op een groot vak (7: geen ritme met de beeldbreedte)
  for (let c = 0; c < 3; c++) {
    const hist = new Uint32Array(256);
    for (let i = 0; i < n; i += step) hist[img.data[i * 4 + c]]++;
    const tot = Math.ceil(n / step);
    let acc = 0, a = 0, b = 255;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= tot * 0.01) { a = v; break; } }
    acc = 0;
    for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= tot * 0.01) { b = v; break; } }
    lo[c] = a; hi[c] = Math.max(a + 30, b);
  }
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) {
    const k = i * 4 + c, v = ((img.data[k] - lo[c]) * 255) / (hi[c] - lo[c]);
    img.data[k] = v < 0 ? 0 : v > 255 ? 255 : v;
  }
  return img;
}
