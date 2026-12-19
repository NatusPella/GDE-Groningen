import { kindMaat } from './leeftijd.js';
// De vorm van de romp (pure ringen en doorsnede), gedeeld met outfitdetail.js: de kleding met detail volgt hetzelfde oppervlak (#1151).
export function torsoRings(L) {
  const f = L.female, heavy = L.build === 'heavy', slim = L.build === 'slim';
  const belly = heavy ? 1.32 : L.age === 'old' && !f ? 1.12 : 1;
  const sh = f ? 0.172 : 0.198;
  const sw = L.age === 'child' ? kindMaat(L.ageT ?? 0.5).schouder : L.age === 'old' ? 0.96 : 1;   // leeftijd.js: een kind heeft smallere schouders (skelet en hoogtes blijven), een bejaarde iets smaller
  return [
    { y: 0.83, d: 0.075, w: 0.09 },
    { y: 0.9, d: 0.1, w: f ? 0.168 : 0.158 },
    { y: 1.09, d: f ? 0.086 : 0.098, w: f ? 0.128 : 0.146, front: belly },
    { y: 1.19, d: f ? 0.094 : 0.106, w: f ? 0.14 : 0.16, front: f ? 1.08 : belly > 1 ? 1 + (belly - 1) * 0.6 : 1 },
    { y: 1.28, d: f ? 0.1 : 0.116, w: f ? 0.158 : 0.182, sq: 0.8, front: f ? 1.2 : 1.04 },
    { y: 1.35, d: f ? 0.094 : 0.108, w: sh, sq: 0.7 },
    { y: 1.41, d: f ? 0.085 : 0.095, w: sh, sq: 0.75 },
    { y: 1.455, d: 0.074, w: sh * 0.8, sq: 0.8 },
    { y: 1.485, d: 0.058, w: 0.064 },
  ].map((rg) => (slim ? { ...rg, w: rg.w * 0.95 } : heavy ? { ...rg, w: rg.w * 1.06, d: rg.d * 1.06 } : rg)).map((rg) => (sw === 1 ? rg : { ...rg, w: rg.w * sw, d: rg.d * (1 + (sw - 1) * 0.5) }));
}


// Het doorsnede-veelhoek van een loft (loftGeometry, zoals loftUp hem bouwt: 10 zijden, fase pi/10) op hoogte y tussen twee ringen: de hoekpunten
// van de twee ringen worden gemengd, precies zoals de driehoeken tussen de ringen lopen.
export function loftPolygon(rings, y, sides = 10) {
  let a = rings[0], b = rings[1];
  for (let i = 0; i < rings.length - 1; i++) if (y >= rings[i].y && y <= rings[i + 1].y) { a = rings[i]; b = rings[i + 1]; break; }
  const t = (y - a.y) / (b.y - a.y || 1);
  const ring = (r) => {
    const out = [];
    for (let i = 0; i < sides; i++) {
      const ang = Math.PI / sides + (i / sides) * Math.PI * 2, c = Math.cos(ang), sn = Math.sin(ang), q = r.sq ?? 1;
      out.push([(r.x || 0) + Math.sign(c) * Math.pow(Math.abs(c), q) * r.d * (c > 0 ? (r.front ?? 1) : 1), Math.sign(sn) * Math.pow(Math.abs(sn), q) * r.w]);
    }
    return out;
  };
  const A = ring(a), B2 = ring(b);
  return A.map((p, i) => [p[0] + (B2[i][0] - p[0]) * t, p[1] + (B2[i][1] - p[1]) * t]);
}

// De straal van zo'n veelhoek vanuit de verticale as in richting ang (0 = voor, x; pi/2 = z).
export function polygonRadius(poly, ang) {
  const dx = Math.cos(ang), dz = Math.sin(ang);
  let best = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const ex = q[0] - p[0], ez = q[1] - p[1], den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-9) continue;
    const t = (p[0] * ez - p[1] * ex) / den, u = (p[0] * dz - p[1] * dx) / den;
    if (t > 0 && u >= -1e-9 && u <= 1 + 1e-9 && t > best) best = t;
  }
  return best;
}

