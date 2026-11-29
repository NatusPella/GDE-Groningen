// De geometrie van de voetbalvelden als platte arrays (geen THREE, geen DOM): maaistrepen, witte lijnen, doelen, hoekvlaggen,
// wisselbanken en afrastering, samengevoegd per laag zodat alle velden samen drie tekencalls kosten (voetbalveld3d.js maakt er meshes van).
// Lagen: turf (strepen en lijnen, op de grond), props (paaltjes, vlaggen, banken, hek; ondoorzichtig) en net (doornetten; doorzichtig).
import { veldIndeling, naarWereld, maaiStrepen, lodVan, LINE_W } from './voetbalveldgeo.js';

const KLEUR = {
  gras: [[0.31, 0.49, 0.21], [0.36, 0.55, 0.25]],       // twee maaistrepen
  kunst: [[0.18, 0.5, 0.27], [0.2, 0.55, 0.3]],
  rand: [0.3, 0.46, 0.2],
  lijn: [0.96, 0.96, 0.93],
  paal: [0.96, 0.95, 0.9],
  vlag: [0.95, 0.75, 0.1],
  bank: [0.25, 0.3, 0.42],
  dak: [0.78, 0.8, 0.82],
  hek: [0.55, 0.57, 0.6],
  net: [1, 1, 1],
};

export function newLayer() { return { pos: [], col: [], idx: [] }; }
function quad(L, p0, p1, p2, p3, c) {
  const b = L.pos.length / 3;
  for (const p of [p0, p1, p2, p3]) { L.pos.push(p[0], p[1], p[2]); L.col.push(c[0] ** 2.2, c[1] ** 2.2, c[2] ** 2.2); } // kleuren in sRGB, de shader rekent lineair
  L.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
}
// Een kist (acht hoekpunten, zes vlakken) in de wereld; de as van de kist volgt de hoek `a` van het veld.
function kist(L, x, y, z0, dx, dy, dz, a, c) {
  const co = Math.cos(a), si = Math.sin(a), hx = dx / 2, hy = dy / 2;
  const P = (u, v, z) => [x + u * co - v * si, z, y + u * si + v * co];
  const o = [P(-hx, -hy, z0), P(hx, -hy, z0), P(hx, hy, z0), P(-hx, hy, z0)], t = [P(-hx, -hy, z0 + dz), P(hx, -hy, z0 + dz), P(hx, hy, z0 + dz), P(-hx, hy, z0 + dz)];
  quad(L, t[0], t[3], t[2], t[1], c);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(L, o[i], o[j], t[j], t[i], c); }
}

// Een lijnstuk (u0,v0)-(u1,v1) op hoogte y als platte strook in de wereld.
function strook(L, veld, s, y, w, c) {
  const [x0, z0] = naarWereld(veld, s[0], s[1]), [x1, z1] = naarWereld(veld, s[2], s[3]);
  const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, nx = (-dz / l) * (w / 2), nz = (dx / l) * (w / 2), ex = (dx / l) * (w / 2), ez = (dz / l) * (w / 2);
  quad(L, [x0 - ex + nx, y, z0 - ez + nz], [x1 + ex + nx, y, z1 + ez + nz], [x1 + ex - nx, y, z1 + ez - nz], [x0 - ex - nx, y, z0 - ez - nz], c);
}

// velden: [{ x, y, L, B, a, k }]; ground(x, y) -> hoogte; focus { x, y }; -> { turf, props, net, velden: aantal per lod }
export function bouwVeldLagen(velden, ground, focus) {
  const turf = newLayer(), props = newLayer(), net = newLayer(), tel = { detail: 0, turf: 0, uit: 0 };
  for (const v of velden) {
    const lod = lodVan(Math.hypot(v.x - focus.x, v.y - focus.y));
    tel[lod]++;
    if (lod === 'uit') continue;
    const ind = veldIndeling(v.L, v.B, { hek: v.k === 1 || v.L >= 85 });
    // de grond: de hoogste van het midden en de hoeken (de vlakke stroken liggen dan nergens onder het terrein)
    let g = ground(v.x, v.y);
    for (const [u, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [cx, cy] = naarWereld(v, (u * v.L) / 2, (w * v.B) / 2); g = Math.max(g, ground(cx, cy)); }
    const yT = g + 0.05, yL = g + 0.075;
    const pal = v.k === 1 ? KLEUR.kunst : KLEUR.gras;
    // maaistrepen over de lengte, met een rand van 2 m rondom
    const { n, w } = maaiStrepen(v.L + 4), hb = v.B / 2 + 2, hl = v.L / 2 + 2;
    for (let i = 0; i < n; i++) {
      const u0 = -hl + i * w, u1 = u0 + w;
      const P = (u, vv) => { const [x, z] = naarWereld(v, u, vv); return [x, yT, z]; };
      quad(turf, P(u0, -hb), P(u1, -hb), P(u1, hb), P(u0, hb), pal[i % 2]);
    }
    for (const s of ind.lijnen) strook(turf, v, s, yL, LINE_W + 0.04, KLEUR.lijn);
    for (const [u, vv] of ind.stippen) strook(turf, v, [u - 0.18, vv, u + 0.18, vv], yL, 0.36, KLEUR.lijn);
    if (lod !== 'detail') continue;
    // doelen: twee palen, een lat, het net erachter
    for (const d of ind.doelen) {
      const hb2 = d.b / 2, tot = d.u + d.richting * 0.0, diep = d.richting * d.d;
      for (const s of [-1, 1]) { const [px, pz] = naarWereld(v, tot, s * hb2); kist(props, px, pz, g, 0.12, 0.12, d.h, v.a, KLEUR.paal); }
      const [lx, lz] = naarWereld(v, tot, 0);
      kist(props, lx, lz, g + d.h - 0.06, 0.1, d.b + 0.12, 0.12, v.a, KLEUR.paal);
      const A = (u, vv, h) => { const [x, z] = naarWereld(v, u, vv); return [x, g + h, z]; };
      quad(net, A(tot + diep, -hb2, 0), A(tot + diep, hb2, 0), A(tot + diep, hb2, d.h), A(tot + diep, -hb2, d.h), KLEUR.net);
      quad(net, A(tot, -hb2, d.h), A(tot + diep, -hb2, d.h), A(tot + diep, hb2, d.h), A(tot, hb2, d.h), KLEUR.net);
      for (const s of [-1, 1]) quad(net, A(tot, s * hb2, 0), A(tot + diep, s * hb2, 0), A(tot + diep, s * hb2, d.h), A(tot, s * hb2, d.h), KLEUR.net);
    }
    for (const [u, vv] of ind.vlaggen) { const [fx, fz] = naarWereld(v, u, vv); kist(props, fx, fz, g, 0.04, 0.04, 1.5, v.a, KLEUR.paal); kist(props, fx, fz, g + 1.2, 0.34, 0.03, 0.26, v.a, KLEUR.vlag); }
    for (const b of ind.banken) {
      const [bx, bz] = naarWereld(v, b.u, b.v), sgn = Math.sign(b.v);
      kist(props, bx, bz, g + 0.35, 2.6, 0.5, 0.08, v.a, KLEUR.bank);          // zitting
      kist(props, bx, bz, g + 0.45, 2.6, 0.06, 0.5, v.a, KLEUR.bank);          // rug, achter de zitters
      kist(props, bx, bz, g + 2.05, 3, 1.5, 0.08, v.a, KLEUR.dak);             // dak
      for (const dx of [-1.4, 1.4]) { const [px, pz] = naarWereld(v, b.u + dx, b.v + sgn * 0.6); kist(props, px, pz, g, 0.07, 0.07, 2.05, v.a, KLEUR.hek); }
    }
    for (const s of ind.hek) { // twee rails en een paal om de 5 m
      const [x0, z0] = naarWereld(v, s[0], s[1]), [x1, z1] = naarWereld(v, s[2], s[3]), l = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), k = Math.max(1, Math.round(l / 5));
      for (let i = 0; i <= k; i++) kist(props, x0 + ((x1 - x0) * i) / k, z0 + ((z1 - z0) * i) / k, g, 0.07, 0.07, 1.1, a, KLEUR.hek);
      for (const h of [0.55, 1.05]) kist(props, (x0 + x1) / 2, (z0 + z1) / 2, g + h, l, 0.04, 0.04, a, KLEUR.hek);
    }
  }
  return { turf, props, net, tel };
}
