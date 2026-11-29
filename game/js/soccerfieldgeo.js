// De indeling van een voetbalveld als pure gegevens (geen DOM, geen THREE): lijnen, doelen, hoekvlaggen, wisselbanken en afrastering
// voor elk veld van game/voetbalvelden.json (29-11, wens van de eigenaar: alle voetbalvelden zien eruit als voetbalvelden).
// Het veld staat in een eigen ruimte: u loopt over de lengte (-L/2 .. L/2), v over de breedte (-B/2 .. B/2); `a` draait u naar de wereld
// (x = cx + u cos a - v sin a, y = cy + u sin a + v cos a, y wijst naar het zuiden zoals overal in de wereld).
// De maten zijn die van het volwassen veld (105 x 68) en krimpen mee met de kleinere velden van de jeugd en de minivelden.

export const LINE_W = 0.12;
export const ADULT = { L: 105, B: 68 };

// 'senior' (vanaf 85 m), 'jeugd' (45 tot 85 m), 'mini' (korter)
export const veldSoort = (L) => (L >= 85 ? 'senior' : L >= 45 ? 'jeugd' : 'mini');

// De afmetingen van de onderdelen, geschaald naar het veld.
export function veldMaten(L, B) {
  const s = Math.min(L / ADULT.L, B / ADULT.B);
  const soort = veldSoort(L);
  const strafD = Math.max(4.5, Math.min(16.5 * (L / ADULT.L), L * 0.2));
  const strafB = Math.min(B * 0.78, Math.max(12, 40.3 * (B / ADULT.B)));
  const doelD = Math.max(2, Math.min(5.5 * (L / ADULT.L), strafD * 0.45));
  const doelB = Math.min(strafB * 0.7, Math.max(6, 18.3 * (B / ADULT.B)));
  const doel = soort === 'senior' ? { b: 7.32, h: 2.44 } : soort === 'jeugd' ? { b: 5, h: 2 } : { b: 3, h: 1.3 };
  return { soort, s, strafD, strafB, doelD, doelB, strafstip: Math.max(5, 11 * (L / ADULT.L)), cirkel: Math.max(2.5, Math.min(9.15 * s, B * 0.16)), doel };
}

const seg = (u0, v0, u1, v1) => [u0, v0, u1, v1];
// Een boog (of cirkel) als lijnstukken.
function boog(cu, cv, r, a0, a1, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t0 = a0 + ((a1 - a0) * i) / n, t1 = a0 + ((a1 - a0) * (i + 1)) / n;
    out.push(seg(cu + r * Math.cos(t0), cv + r * Math.sin(t0), cu + r * Math.cos(t1), cv + r * Math.sin(t1)));
  }
  return out;
}

// -> { maten, lijnen: [[u0, v0, u1, v1]], stippen: [[u, v]], doelen: [{ u, richting, b, h, d }], vlaggen: [[u, v]], banken: [{ u, v }], hek: [[u0, v0, u1, v1]] }
export function veldIndeling(L, B, opt = {}) {
  const m = veldMaten(L, B), hl = L / 2, hb = B / 2;
  const lijnen = [seg(-hl, -hb, hl, -hb), seg(hl, -hb, hl, hb), seg(hl, hb, -hl, hb), seg(-hl, hb, -hl, -hb), seg(0, -hb, 0, hb)];
  lijnen.push(...boog(0, 0, m.cirkel, 0, Math.PI * 2, 24));
  const stippen = [[0, 0]];
  for (const z of [-1, 1]) {
    const u0 = z * hl, u1 = z * (hl - m.strafD), u2 = z * (hl - m.doelD);
    lijnen.push(seg(u1, -m.strafB / 2, u1, m.strafB / 2), seg(u0, -m.strafB / 2, u1, -m.strafB / 2), seg(u0, m.strafB / 2, u1, m.strafB / 2));
    lijnen.push(seg(u2, -m.doelB / 2, u2, m.doelB / 2), seg(u0, -m.doelB / 2, u2, -m.doelB / 2), seg(u0, m.doelB / 2, u2, m.doelB / 2));
    const ps = z * (hl - m.strafstip);
    stippen.push([ps, 0]);
    if (m.soort !== 'mini') { // de halve cirkel buiten het strafschopgebied
      const r = m.cirkel, du = m.strafD - m.strafstip, half = Math.acos(Math.min(1, du / r));
      if (r > du + 0.3) lijnen.push(...(z > 0 ? boog(ps, 0, r, Math.PI - half, Math.PI + half, 8).map((q) => q) : boog(ps, 0, r, -half, half, 8)));
    }
  }
  const doelen = [{ u: -hl, richting: -1, b: m.doel.b, h: m.doel.h, d: Math.max(1.2, Math.min(2.1, m.doelD * 0.5)) }, { u: hl, richting: 1, b: m.doel.b, h: m.doel.h, d: Math.max(1.2, Math.min(2.1, m.doelD * 0.5)) }];
  const vlaggen = [[-hl, -hb], [-hl, hb], [hl, -hb], [hl, hb]];
  const banken = m.soort === 'mini' ? [] : [{ u: -4, v: -(hb + 3.2) }, { u: 4, v: -(hb + 3.2) }];
  // afrastering langs de zijlijnen op ruime afstand (kunstgras en sportparken); doelen blijven vrij
  const hek = [];
  if (opt.hek !== false && m.soort !== 'mini') {
    const e = hb + 5.5, w = hl + 5;
    hek.push(seg(-w, -e, w, -e), seg(-w, e, w, e));
  }
  return { maten: m, lijnen, stippen, doelen, vlaggen, banken, hek };
}

// u,v -> wereld
export function naarWereld(veld, u, v) {
  const c = Math.cos(veld.a), s = Math.sin(veld.a);
  return [veld.x + u * c - v * s, veld.y + u * s + v * c];
}

// De vier hoeken van het veld (met een marge) in de wereld: voor de overlap- en ligging-audit.
export function veldHoeken(veld, marge = 0) {
  const hl = veld.L / 2 + marge, hb = veld.B / 2 + marge;
  return [[-hl, -hb], [hl, -hb], [hl, hb], [-hl, hb]].map(([u, v]) => naarWereld(veld, u, v));
}

// Maaistrepen: de breedte van een streep (ca. 5,5 m, een heel getal per veld).
export function maaiStrepen(L) {
  const n = Math.max(4, Math.round(L / 5.5) & ~1); // even aantal: begint en eindigt met dezelfde kleur
  return { n, w: L / n };
}

// Alleen uitkomstloos beslissen wat er bij welke afstand getekend wordt (de tekenaar volgt dit).
export const VELD_LOD = { turf: 450, details: 170 };
export const lodVan = (d) => (d <= VELD_LOD.details ? 'detail' : d <= VELD_LOD.turf ? 'turf' : 'uit');
