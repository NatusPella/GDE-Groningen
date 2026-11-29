// De geometrie van de horecazaken als platte arrays (geen THREE, geen DOM): uithangbord met de verzonnen naam, luifel, deur, ramen, menubord en terras
// voor elke zaak van game/horecazaken.json (29-11). Samengevoegd in drie lagen, dus alle zaken samen kosten drie tekencalls:
// props (ondoorzichtig, per hoekpunt gekleurd), sign (de uithangborden, één plaat met alle namen: uv per zaak) en glow (de ramen, 's avonds warm verlicht).
// zaak = [x, y, a, w, soort, naam, pand]; a is de hoek van de uitwaartse normaal van de gevel; y wijst naar het zuiden.
import { plekHash } from './horecanamen.js';

export const HZ_LOD = { bord: 140, terras: 70 };
export const ATLAS = { kol: 8, rij: 8 }; // de plaat met namen: 8 x 8 vakken, in de volgorde van NAMEN
const LUIFEL = [[0.55, 0.12, 0.12], [0.16, 0.38, 0.22], [0.9, 0.7, 0.12], [0.88, 0.45, 0.6]]; // cafe, restaurant, snack, salon
const HOUT = [0.32, 0.2, 0.12], MUUR = [0.62, 0.55, 0.45], TAFEL = [0.55, 0.38, 0.22], STOEL = [0.2, 0.25, 0.3], KRIJT = [0.12, 0.14, 0.13], KRIJTLIJN = [0.9, 0.9, 0.85];
const lin = (c) => [c[0] ** 2.2, c[1] ** 2.2, c[2] ** 2.2];

export function newLayer(uv = false) { return { pos: [], col: [], idx: [], uv: uv ? [] : null }; }
function quad(L, p0, p1, p2, p3, c, uvs = null) {
  const b = L.pos.length / 3, k = lin(c);
  for (const p of [p0, p1, p2, p3]) { L.pos.push(p[0], p[1], p[2]); L.col.push(k[0], k[1], k[2]); }
  if (L.uv) for (const q of uvs || [[0, 0], [0, 0], [0, 0], [0, 0]]) L.uv.push(q[0], q[1]);
  L.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
}
// Een kist met een voet in de wereld (x, y) op hoogte z0; u langs de gevel (t), v uit de gevel (n).
function kist(L, fr, ou, ov, z0, du, dv, dz, c) {
  const P = (u, v, z) => [fr.x + (ou + u) * fr.tx + (ov + v) * fr.nx, z, fr.y + (ou + u) * fr.ty + (ov + v) * fr.ny];
  const hu = du / 2, hv = dv / 2, o = [P(-hu, -hv, z0), P(hu, -hv, z0), P(hu, hv, z0), P(-hu, hv, z0)], t = [P(-hu, -hv, z0 + dz), P(hu, -hv, z0 + dz), P(hu, hv, z0 + dz), P(-hu, hv, z0 + dz)];
  quad(L, t[0], t[3], t[2], t[1], c);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(L, o[i], o[j], t[j], t[i], c); }
}
// Een vlak op de gevel (uitgelijnd met u en hoogte), `uit` meter voor de muur.
function vlak(L, fr, ou, uit, z0, du, dz, c, uvs = null, omgekeerd = false) {
  const P = (u, z) => [fr.x + (ou + u) * fr.tx + uit * fr.nx, z, fr.y + (ou + u) * fr.ty + uit * fr.ny];
  const a = P(-du / 2, z0), b = P(du / 2, z0), d = P(du / 2, z0 + dz), e = P(-du / 2, z0 + dz);
  quad(L, ...(omgekeerd ? [b, a, e, d] : [a, b, d, e]), c, uvs);
}

export const kader = (z) => { const c = Math.cos(z[2]), s = Math.sin(z[2]); return { x: z[0], y: z[1], nx: c, ny: s, tx: -s, ty: c }; };

// Het terras: tafels met stoelen aan de straatkant, waar de grond vrij is (`vrij(x, y)`); 1 tot 3 tafels naar de breedte van de gevel.
export function terrasPlekken(z, vrij) {
  const f = kader(z), uit = [], aantal = Math.max(1, Math.min(3, Math.floor(z[3] / 4)));
  const h = plekHash(z[0], z[1]);
  for (let i = 0; i < aantal; i++) {
    const ou = (i - (aantal - 1) / 2) * 2.4 + ((h >> (i * 3)) % 3 - 1) * 0.15, ov = 2.1 + (i % 2) * 0.3;
    const x = f.x + ou * f.tx + ov * f.nx, y = f.y + ou * f.ty + ov * f.ny;
    if (vrij(x, y) && vrij(x + 0.9 * f.nx, y + 0.9 * f.ny) && vrij(x - 0.9 * f.nx, y - 0.9 * f.ny)) uit.push({ ou, ov });
  }
  return uit;
}

// zaken: lijst van rijen; ground(x, y); vrij(x, y) -> mag er een tafel staan; focus { x, y } -> { props, sign, glow, tel }
export function bouwHorecaLagen(zaken, ground, vrij, focus) {
  const props = newLayer(), sign = newLayer(true), glow = newLayer(), tel = { bord: 0, terras: 0 };
  for (const z of zaken) {
    const d = Math.hypot(z[0] - focus.x, z[1] - focus.y);
    if (d > HZ_LOD.bord) continue;
    const f = kader(z), g = ground(z[0], z[1]), soort = z[4], metPand = z[6] === 1;
    tel.bord++;
    // het uithangbord: een plaat boven de deur, 0,1 m voor de gevel, met het vak van de naam uit de plaat
    const bw = Math.min(4.6, Math.max(2.6, z[3] * 0.7)), bh = bw / 4, hoogte = metPand ? 3.15 : 2.9;
    const kol = z[5] % ATLAS.kol, rij = Math.floor(z[5] / ATLAS.kol), u0 = kol / ATLAS.kol, u1 = (kol + 1) / ATLAS.kol, v1 = 1 - rij / ATLAS.rij, v0 = 1 - (rij + 1) / ATLAS.rij;
    vlak(sign, f, 0, 0.12, g + hoogte, bw, bh, [1, 1, 1], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
    vlak(sign, f, 0, 0.115, g + hoogte, bw, bh, [1, 1, 1], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], true); // ook van achteren leesbaar (een bord hangt aan beide kanten)
    // een vrijstaand paviljoen krijgt een eigen romp
    if (!metPand) { kist(props, f, 0, -1.5, g, z[3], 3, 2.8, MUUR); kist(props, f, 0, -1.5, g + 2.8, z[3] + 0.4, 3.4, 0.18, HOUT); }
    // de luifel en de deur
    kist(props, f, 0, 0.6, g + 2.55, Math.min(5, z[3] * 0.8), 1.2, 0.09, LUIFEL[soort]);
    kist(props, f, 0, 0.04, g, 1.0, 0.08, 2.1, HOUT);
    // twee ramen naast de deur (een gloed 's avonds) en een menubord
    for (const s of [-1, 1]) vlak(glow, f, s * 1.9, 0.06, g + 0.9, 1.5, 1.2, [0.95, 0.8, 0.5]);
    kist(props, f, 1.4, 1.1, g, 0.6, 0.35, 0.95, KRIJT);
    vlak(props, f, 1.4, 1.29, g + 0.25, 0.5, 0.6, KRIJTLIJN);
    if (d > HZ_LOD.terras || soort === 2) continue;
    for (const t of terrasPlekken(z, vrij)) {
      tel.terras++;
      kist(props, f, t.ou, t.ov, g + 0.7, 0.8, 0.8, 0.05, TAFEL);
      kist(props, f, t.ou, t.ov, g, 0.1, 0.1, 0.7, TAFEL);
      for (const sv of [-0.75, 0.75]) { kist(props, f, t.ou, t.ov + sv, g + 0.42, 0.4, 0.4, 0.05, STOEL); kist(props, f, t.ou, t.ov + sv, g, 0.06, 0.06, 0.42, STOEL); }
    }
  }
  return { props, sign, glow, tel };
}
