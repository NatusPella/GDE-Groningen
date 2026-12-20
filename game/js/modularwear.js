// Kledingdelen bovenop de modulaire mensen (ADR 0052, eis coördinator 23-11): wat het Quaternius-pack niet heeft (een politiepet,
// de details van een uniform) bouwen we hier zelf, op kwaliteitsniveau en met een norm in het register, zoals propregister.js dat voor
// props doet. Elk deel hangt aan één bot van het gedeelde skelet (hoofd, bovenarm, borst, heup) en volgt dus elke animatie.
//
// Pure rekenkunde (geen three.js): buildWear(id, ctx) geeft { pos: [x,y,z,...], col: [hex,...] per vertex, bone: [bot-index per
// vertex], idx: [...] } in de rustassen van de rig (meters, mens kijkt langs +x, links is -z). ctx komt uit modularpeople.js:
//   ctx.cap               het kader van de hoofdkruin { cx, cy, zc, rx, ry, rz } (capFrame)
//   ctx.bone(naam)        { i: bot-index, p: [x,y,z] rustpositie }
//   ctx.profile(c, as, n, delen, botten?)  per sector (n rond de as, beginnend bij +x) de straal van het lijf in het vlak door c (m)
//   ctx.surface(punt, richting, delen)  het verste punt van het lijf vanaf `punt` langs `richting` (binnen 4 cm ernaast)
// scripts/modularwear_test.mjs bouwt elk deel op beide rigs en houdt het aan zijn norm. Samen spelen: puur beeld, volgt uit de look.

import { buildVolume, bodySurface, frameOf, spineBone } from './kledingvolume.js';
import { VOLUME_ITEMS } from './volumedefs.js';
import { resolveColor as resolveDetailColor, entriesOfLook, buildQuads, CHEST_Y as DETAIL_CHEST_Y, HEAD_Y as DETAIL_HEAD_Y, NECK_Y as DETAIL_NECK_Y } from './outfitdetail.js';

export const WEAR_REGISTER = {
  politiepet: {
    nl: 'Politiepet', slot: 'hoofd',
    // maat: lengte met klep, hoogte, breedte (m), op de grote hoofden van het pack (kruin ~26 cm breed)
    norm: { tris: [110, 420], kleuren: 4, maat: [0.34, 0.11, 0.29], eisen: ['bol die bovenaan breder uitloopt dan de band', 'donkere band rond het hoofd', 'zwarte klep schuin naar voren', 'embleem voorop de band', 'kinriem boven de klep'] },
  },
  politieuniform: {
    nl: 'Politie-uniform (details)', slot: 'romp',
    norm: { tris: [160, 900], kleuren: 5, eisen: ['reflecterende band om beide bovenarmen', 'koppel om de heup met tasjes en holster', 'epauletten op beide schouders', 'embleem op de linkerborst', 'naamplaatje op de rechterborst'] },
  },
  bril: { nl: 'Bril', slot: 'hoofd', params: true, norm: { tris: [40, 220], kleuren: 1, eisen: ['monturen om beide ogen, voorop het gezicht', 'brug tussen de glazen', 'pootjes naar de oren', 'zonnebril: donkere glazen'] } },
  sjaal: { nl: 'Sjaal', slot: 'romp', params: true, norm: { tris: [30, 330], kleuren: 1, eisen: ['band om de nek op het lijf', 'slip over de borst', 'gestreept in twee kleuren (stadssjaal) met p.stripe'] } },
  rugzak: { nl: 'Rugzak', slot: 'romp', params: true, norm: { tris: [40, 200], kleuren: 2, eisen: ['bak op de rug', 'schouderbanden over beide schouders'] } },
  schoudertas: { nl: 'Schoudertas', slot: 'romp', params: true, norm: { tris: [40, 200], kleuren: 2, eisen: ['tas op de heup', 'band schuin over de borst'] } },
  ketting: { nl: 'Ketting, parels of hanger', slot: 'romp', params: true, norm: { tris: [20, 260], kleuren: 1, eisen: ['band of rij kralen om de nek op het lijf', 'hanger voor op de borst bij kind pendant'] } },
  polsband: { nl: 'Horloge of armband', slot: 'romp', params: true, norm: { tris: [20, 160], kleuren: 1, eisen: ['band om de linkerpols op de stof', 'wijzerplaat bij kind watch'] } },
  handschoen: { nl: 'Handschoenen', slot: 'romp', params: true, norm: { tris: [20, 160], kleuren: 1, eisen: ['manchet om beide polsen', 'blok over elke hand'] } },
  kousen: { nl: 'Kousen en scheenbeschermers', slot: 'benen', params: true, norm: { tris: [20, 320], kleuren: 1, eisen: ['kous om beide onderbenen', 'scheenbeschermer voor op het scheenbeen'] } },
  aanvoerdersband: { nl: 'Aanvoerdersband', slot: 'romp', params: true, norm: { tris: [20, 120], kleuren: 1, eisen: ['band om de linkerbovenarm', 'kleur van de band zichtbaar'] } },
  baard: { nl: 'Baard of snor', slot: 'hoofd', params: true, norm: { tris: [20, 160], kleuren: 1, eisen: ['snor boven de mond', 'baard rond kin en kaken', 'kleur van het haar'] } },
  outfitdetail: {
    nl: 'Kleding met detail (patronen, banden, kragen, zakken, helmranden)', slot: 'romp', params: true,
    norm: { tris: [8, 1100], kleuren: 1, eisen: ['vlakken 4 mm boven de romp, voor en achter, op de hoogte van het stuk', 'reflecterende banden en strepen uit de patroonatlas', 'kleine onderdelen (zak, riem, kam, rand) aan romp en hoofd'] },
  },
  basislaag: {
    nl: 'Basislaag: het lijf in onderkleding (kind: T-shirt en korte broek)', slot: 'romp', params: true,
    norm: { tris: [120, 1200], kleuren: 2, eisen: ['alleen huid en onderkleding: man een boxer, vrouw een onderbroek en een sport-bh', 'een kind draagt een T-shirt en een korte broek, nooit onderkleding', '1,2 cm binnen de doorsneden van het pack, zodat alle kleding erbuiten ligt', 'hangt aan dezelfde botten als het lijf'] },
  },
  kledingvolume: {
    nl: 'Kleding met volume (jassen, broeken, schoenen, hoeden, sjaals, tassen, brillen, handschoenen)', slot: 'romp', params: true,
    norm: { tris: [8, 2600], kleuren: 1, eisen: ['elk stuk is een koker of schil rond het lijf met minstens 1 cm marge', 'mouwen en pijpen hangen aan twee botten bij elleboog en knie', 'kragen, revers, panden, zolen en randen zijn eigen vlakken', 'niveau 0 (menigte) heeft grove vormen, niveau 1 de details'] },
  },
  voetbalshirt: {
    nl: 'Voetbalshirt (patroon, rugnummer, sponsor)', slot: 'romp', params: true,
    norm: { tris: [8, 520], kleuren: 2, eisen: ['strepen, helften en hoepels als vlakken 4 mm boven het shirt, voor en achter', 'rugnummer van zeven-segmentcijfers op de rug', 'naamstrook boven het nummer', 'sponsorpaneel op de borst'] },
  },
};

const VOLUME_SUPPRESS = new Set(['kraag', 'zak', 'knopen', 'naad', 'revers', 'dubbelrij', 'reflect_band', 'reflect_dubbel', 'bretels', 'streep_v']);   // vakken die het volumemodel zelf bouwt (kledingvolume.js)
const NAVY = 0x1d2433, NAVY_LIGHT = 0x2a3448, BAND = 0x101318, BLACK = 0x0b0c0f, GOLD = 0xc9a43a, REFLECT = 0xd9de48, WHITE = 0xe8e6de, LEATHER = 0x16171a;

// --- een kleine bouwer ------------------------------------------------------------------------------
function builder() {
  const pos = [], col = [], bone = [], idx = [];
  const v = (p, c, b) => { pos.push(p[0], p[1], p[2]); col.push(c); bone.push(b); return pos.length / 3 - 1; };
  const tri = (a, b, c) => idx.push(a, b, c);
  const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  const P = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  // een vierhoek met zijn voorkant naar `want` (het materiaal tekent alleen de voorkant)
  const quadDir = (a, b, c, d, want) => { const n = cross(sub(P(b), P(a)), sub(P(c), P(a))); if (dot(n, want) >= 0) quad(a, b, c, d); else quad(a, d, c, b); };
  const orient = (from, want) => {
    for (let t = from; t < idx.length; t += 3) {
      const a = P(idx[t]), b = P(idx[t + 1]), c = P(idx[t + 2]);
      const m = mul(add(add(a, b), c), 1 / 3);
      if (dot(cross(sub(b, a), sub(c, a)), want(m)) < 0) { const x = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = x; }
    }
  };
  return { pos, col, bone, idx, v, tri, quad, quadDir, P, orient };
}
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
// twee assen loodrecht op `as`, de eerste zo dicht mogelijk bij +x (voor), zodat sector 0 aan de voorkant ligt
export function basis(as) {
  const n = norm(as);
  let u = sub([1, 0, 0], mul(n, n[0]));
  if (Math.hypot(...u) < 0.2) u = sub([0, 0, 1], mul(n, n[2]));
  u = norm(u);
  return [u, cross(n, u)];
}
// een kist (doos) met middelpunt c, halve maten h en assen ax (drie eenheidsvectoren)
function box(B, c, h, ax, color, b) {
  const p = [];
  for (let i = 0; i < 8; i++) {
    const s = [(i & 1) ? 1 : -1, (i & 2) ? 1 : -1, (i & 4) ? 1 : -1];
    p.push(B.v(add(c, add(mul(ax[0], s[0] * h[0]), add(mul(ax[1], s[1] * h[1]), mul(ax[2], s[2] * h[2])))), color, b));
  }
  const F = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]];
  for (const f of F) { const m = mul(add(add(B.P(p[f[0]]), B.P(p[f[1]])), add(B.P(p[f[2]]), B.P(p[f[3]]))), 0.25); B.quadDir(p[f[0]], p[f[1]], p[f[2]], p[f[3]], sub(m, c)); }
}
// een band rond een lid of het lijf: n sectoren, per sector de straal uit het profiel plus `lucht`, breedte w langs de as;
// buitenkant en twee randen (een band is dik genoeg om van opzij te zien)
function band(B, c, as, radii, w, lucht, dik, color, b, from = 0, to = radii.length) {
  const n = radii.length, [u, v2] = basis(as), a = norm(as);
  const ring = (off, extra) => {
    const out = [];
    for (let k = from; k <= to; k++) {
      const kk = k % n, t = (kk / n) * Math.PI * 2, r = radii[kk] + lucht + extra;
      out.push(B.v(add(add(c, mul(a, off)), add(mul(u, Math.cos(t) * r), mul(v2, Math.sin(t) * r))), color, b));
    }
    return out;
  };
  const lo = ring(-w / 2, dik), hi = ring(w / 2, dik), loIn = ring(-w / 2, 0), hiIn = ring(w / 2, 0);
  for (let k = 0; k < lo.length - 1; k++) {
    const t = ((from + k + 0.5) / n) * Math.PI * 2, outDir = add(mul(u, Math.cos(t)), mul(v2, Math.sin(t)));
    B.quadDir(lo[k], hi[k], hi[k + 1], lo[k + 1], outDir);
    B.quadDir(loIn[k], lo[k], lo[k + 1], loIn[k + 1], mul(a, -1));
    B.quadDir(hi[k], hiIn[k], hiIn[k + 1], hi[k + 1], a);
  }
}

// --- politiepet ----------------------------------------------------------------------------------------
function politiepet(ctx) {
  const B = builder(), f = ctx.cap, b = ctx.bone('Head').i;
  const S = 16, at = (t, y, k) => [f.cx + f.rx * k * Math.cos(t) + (k > 1.1 ? 0.012 : 0), y, f.zc + f.rz * k * Math.sin(t)];
  const y0 = f.cy - 0.012, y1 = f.cy + 0.03, y2 = f.cy + 0.07;
  const ring = (y, k, c) => Array.from({ length: S }, (_, s) => B.v(at((s / S) * Math.PI * 2, y + (k > 1.1 ? 0.006 * Math.cos((s / S) * Math.PI * 2) : 0), k), c, b));
  // band (donker) en de bol die naar boven uitloopt
  const r0 = ring(y0, 1.04, BAND), r1 = ring(y1, 1.04, BAND), r1b = ring(y1, 1.04, NAVY), r2 = ring(y2, 1.18, NAVY), r2t = ring(y2, 1.18, NAVY_LIGHT);
  const radial = (m) => [m[0] - f.cx, 0, m[2] - f.zc];
  let from = B.idx.length;
  for (let s = 0; s < S; s++) { const s1 = (s + 1) % S; B.quad(r0[s], r1[s], r1[s1], r0[s1]); B.quad(r1b[s], r2[s], r2[s1], r1b[s1]); }
  B.orient(from, radial);
  // de bovenkant, iets bol en naar voren gekanteld
  const top = B.v([f.cx + 0.016, y2 + 0.012, f.zc], NAVY_LIGHT, b);
  from = B.idx.length;
  for (let s = 0; s < S; s++) B.tri(r2t[s], top, r2t[(s + 1) % S]);
  B.orient(from, () => [0, 1, 0]);
  // de klep: een halve ellips voor de band, schuin omlaag, met boven- en onderkant
  const V = 8, vis = [], visU = [];
  for (let k = 0; k <= V; k++) {
    const t = -Math.PI / 2 + (k / V) * Math.PI, e = [f.cx + f.rx * 1.04 * Math.cos(t), y0 + 0.004, f.zc + f.rz * 1.04 * Math.sin(t)];
    const out = [e[0] + 0.07 * Math.cos(t) * Math.cos(t) + 0.012, y0 - 0.02 * Math.cos(t), e[2] + 0.012 * Math.sin(t)];
    vis.push([B.v(e, BLACK, b), B.v(out, BLACK, b)]);
    visU.push([B.v([e[0], e[1] - 0.006, e[2]], BLACK, b), B.v([out[0], out[1] - 0.006, out[2]], BLACK, b)]);
  }
  for (let k = 0; k < V; k++) {
    from = B.idx.length; B.quad(vis[k][0], vis[k][1], vis[k + 1][1], vis[k + 1][0]); B.orient(from, () => [0.25, 1, 0]);
    from = B.idx.length; B.quad(visU[k][0], visU[k + 1][0], visU[k + 1][1], visU[k][1]); B.orient(from, () => [0, -1, 0]);
    from = B.idx.length; B.quad(vis[k][1], visU[k][1], visU[k + 1][1], vis[k + 1][1]); B.orient(from, radial);
  }
  // embleem voorop de band: een klein schild in goud
  const ex = f.cx + f.rx * 1.06 + 0.003, ey = (y0 + y1) / 2 + 0.004, ez = f.zc;
  const e = [[0, 0.016, -0.011], [0, 0.016, 0.011], [0, 0, 0.012], [0, -0.016, 0], [0, 0, -0.012]].map((d) => B.v([ex + 0.004, ey + d[1], ez + d[2]], GOLD, b));
  const ec = B.v([ex + 0.007, ey + 0.002, ez], GOLD, b);
  from = B.idx.length;
  for (let k = 0; k < e.length; k++) B.tri(e[k], e[(k + 1) % e.length], ec);
  B.orient(from, () => [1, 0, 0]);
  // kinriem: een smalle zwarte strook over de voorkant van de band, net boven de klep
  const R = 8, st = [], sb = [];
  for (let k = 0; k <= R; k++) { const t = -0.9 + (k / R) * 1.8; st.push(B.v(at(t, y0 + 0.012, 1.065), BLACK, b)); sb.push(B.v(at(t, y0 + 0.004, 1.065), BLACK, b)); }
  from = B.idx.length;
  for (let k = 0; k < R; k++) B.quad(sb[k], st[k], st[k + 1], sb[k + 1]);
  B.orient(from, radial);
  return B;
}

// --- politie-uniform: reflectiebanden, koppel, epauletten, embleem en naamplaatje ------------------------
function politieuniform(ctx) {
  const B = builder();
  // reflecterende band om elke bovenarm, op 40% van schouder naar elleboog
  for (const sd of ['L', 'R']) {
    const up = ctx.bone('UpperArm' + sd), lo = ctx.bone('LowerArm' + sd);
    const as = sub(lo.p, up.p), c = add(up.p, mul(as, 0.42));
    band(B, c, as, ctx.profile(c, as, 12, ['romp'], ['UpperArm' + sd, 'LowerArm' + sd]), 0.05, 0.004, 0.006, REFLECT, up.i);
  }
  // koppel om de heup: op de hoogte van de broeksband, de straal per sector uit broek en romp
  const hips = ctx.bone('Hips');
  const bc = [hips.p[0], hips.p[1] + 0.055, hips.p[2]], up = [0, 1, 0];
  const radii = ctx.profile(bc, up, 20, ['benen', 'romp'], ['Hips', 'Abdomen', 'Body', 'Root', 'UpperLegL', 'UpperLegR']);
  band(B, bc, up, radii, 0.045, 0.006, 0.008, LEATHER, hips.i);
  // gesp voor, tasjes opzij en achter, holster rechts (aan de heup)
  const rAt = (t) => radii[Math.round(((t / (Math.PI * 2)) * radii.length + radii.length) % radii.length) % radii.length] + 0.014;
  const onBelt = (t, dy = 0) => [bc[0] + Math.cos(t) * rAt(t), bc[1] + dy, bc[2] + Math.sin(t) * rAt(t)];
  const out = (t) => [Math.cos(t), 0, Math.sin(t)], side = (t) => [-Math.sin(t), 0, Math.cos(t)];
  box(B, onBelt(0), [0.008, 0.02, 0.026], [out(0), up, side(0)], GOLD, hips.i);
  for (const t of [-1.25, 1.25 + 0.3, Math.PI - 0.5, Math.PI + 0.5]) box(B, onBelt(t, -0.02), [0.022, 0.035, 0.035], [out(t), up, side(t)], 0x22252b, hips.i);
  box(B, onBelt(1.25, -0.06), [0.025, 0.075, 0.03], [out(1.25), up, side(1.25)], BLACK, hips.i);   // holster rechts, hangt lager
  // epauletten: een plat klepje boven op elke schouder, met een goudkleurige streep
  for (const sd of ['L', 'R']) {
    const sh = ctx.bone('Shoulder' + sd), ua = ctx.bone('UpperArm' + sd), chest = ctx.bone('Chest');
    const mid = add(mul(sh.p, 0.45), mul(ua.p, 0.55));
    const top = ctx.surface([mid[0], mid[1] - 0.05, mid[2]], [0, 1, 0], ['romp']);
    const along = norm([0, 0, ua.p[2] - chest.p[2]]);
    box(B, add(top, [0, 0.004, 0]), [0.03, 0.004, 0.055], [[1, 0, 0], [0, 1, 0], along], NAVY_LIGHT, chest.i);
    box(B, add(top, [0, 0.009, along[2] * 0.035]), [0.031, 0.002, 0.006], [[1, 0, 0], [0, 1, 0], along], GOLD, chest.i);
  }
  // embleem op de linkerborst (een schildje) en een naamplaatje rechts, op de voorkant van de romp
  const ch = ctx.bone('Chest');
  for (const [sd, size, color] of [[-1, [0.004, 0.028, 0.022], GOLD], [1, [0.003, 0.011, 0.034], WHITE]]) {
    const p = ctx.surface([ch.p[0] - 0.05, ch.p[1] + 0.06, ch.p[2] + sd * 0.085], [1, 0, 0], ['romp']);
    box(B, add(p, [size[0] + 0.002, 0, 0]), size, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], color, ch.i);
  }
  return B;
}

// --- voetbalshirt: patroon, rugnummer, naamstrook en sponsorpaneel (spec = shirtBands uit clothing.js / footballkit.js) -----------------
// Dunne vlakken 4 mm op het oppervlak van de romp, per rij en kolom van hoogstens 4 cm zodat ze de bocht volgen; zelfde rijen en cijfers
// als het eigen model (models3d_people.js shirtBandGeometry), zodat een club er op beide modellen hetzelfde uitziet.
const KIT_ROWS = [0.97, 1.1, 1.22, 1.34, 1.46], KIT_BONES = ['Hips', 'Abdomen', 'Torso', 'Chest', 'Body', 'Root'];
const KIT_SEG = [[1, 1, 1, 0, 1, 1, 1], [0, 0, 1, 0, 0, 1, 0], [1, 0, 1, 1, 1, 0, 1], [1, 0, 1, 1, 0, 1, 1], [0, 1, 1, 1, 0, 1, 0], [1, 1, 0, 1, 0, 1, 1], [1, 1, 0, 1, 1, 1, 1], [1, 0, 1, 0, 0, 1, 0], [1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 1, 0, 1, 1]];
function voetbalshirt(ctx, spec) {
  const B = builder(), ch = ctx.bone('Chest').i, N = 24, cache = new Map();
  const col = (c, d) => (Number.isFinite(c) ? c : d);
  const radii = (y) => { const k = Math.round(y * 100); if (!cache.has(k)) cache.set(k, ctx.profile([0, y, 0], [0, 1, 0], N, ['romp'], KIT_BONES)); return cache.get(k); };
  const half = (y) => { const r = radii(y); return Math.max(0.1, (r[N / 4] + r[(3 * N) / 4]) / 2) * 0.97; };
  // x van het oppervlak (voor of achter) op hoogte y en zijwaarts z; null buiten de romp
  const surfX = (y, z, back) => {
    const r = radii(y), wz = half(y) / 0.97;
    if (Math.abs(z) > wz * 0.97) return null;
    const th = Math.asin(Math.max(-1, Math.min(1, z / wz))), a = ((back ? Math.PI - th : th) + Math.PI * 2) % (Math.PI * 2), s = Math.round((a / (Math.PI * 2)) * N) % N;
    return (back ? -1 : 1) * (r[s] * Math.cos(th) + 0.004);
  };
  const flat = (y0, y1, z0, z1, color, back) => {
    const nc = Math.max(1, Math.ceil(Math.abs(z1 - z0) / 0.04));
    for (let c = 0; c < nc; c++) {
      const za = z0 + ((z1 - z0) * c) / nc, zb = z0 + ((z1 - z0) * (c + 1)) / nc;
      const xa0 = surfX(y0, za, back), xb0 = surfX(y0, zb, back), xa1 = surfX(y1, za, back), xb1 = surfX(y1, zb, back);
      if ([xa0, xb0, xa1, xb1].some((x) => x === null)) continue;
      // één x voor de hele vierhoek (een vlak loodrecht op x): geen gedraaide vierhoek waarvan de helft de verkeerde kant op wijst
      const xq = back ? Math.min(xa0, xb0, xa1, xb1) : Math.max(xa0, xb0, xa1, xb1);
      B.quadDir(B.v([xq, y0, za], color, ch), B.v([xq, y0, zb], color, ch), B.v([xq, y1, zb], color, ch), B.v([xq, y1, za], color, ch), [back ? -1 : 1, 0, 0]);
    }
  };
  const color = col(spec.color, 0xffffff);
  const cells = [];
  for (let i = 0; i < KIT_ROWS.length - 1; i++) {
    for (const b of spec.bands || []) cells.push([i, b[0], b[1]]);
    for (const c of spec.cells || []) if (c[0] === i) cells.push(c);
  }
  for (const [i, t0, t1] of cells) {
    const y0 = KIT_ROWS[i] + 0.002, y1 = KIT_ROWS[i + 1] - 0.002, w = half((y0 + y1) / 2);
    const za = -w + 2 * w * Math.min(t0, t1), zb = -w + 2 * w * Math.max(t0, t1);
    flat(y0, y1, za, zb, color, false); flat(y0, y1, za, zb, color, true);
  }
  // rugnummer (zevensegmentcijfers), naamstrook en sponsorpaneel
  if (spec.number) {
    const digits = String(spec.number).split('').map(Number), n = digits.length, st = spec.numberStyle;
    const big = st === 'speciaal' ? 1.2 : st === 'hand' ? 0.9 : 1, dh = 0.17 * big, dw = 0.06 * big, th = 0.017 * (st === 'hand' ? 0.8 : 1), yc = spec.nameBar ? 1.22 : 1.24;
    digits.forEach((dg, di) => {
      const zc = (di - (n - 1) / 2) * (dw + 0.02), s7 = KIT_SEG[dg] || KIT_SEG[8];
      const parts = [[0, 0, dh / 2 - th / 2, dw, th], [1, -dw / 2 + th / 2, dh / 4, th, dh / 2 - th], [2, dw / 2 - th / 2, dh / 4, th, dh / 2 - th], [3, 0, 0, dw, th], [4, -dw / 2 + th / 2, -dh / 4, th, dh / 2 - th], [5, dw / 2 - th / 2, -dh / 4, th, dh / 2 - th], [6, 0, -dh / 2 + th / 2, dw, th]];
      for (const [si, dz, dy, sw, sh] of parts) if (s7[si]) flat(yc + dy - sh / 2, yc + dy + sh / 2, zc + dz - sw / 2, zc + dz + sw / 2, color, true);
    });
    if (spec.nameBar) flat(1.362, 1.378, -0.06, 0.06, color, true);
  }
  if (spec.number || spec.sponsor) {   // clubembleem op de linkerborst (een kleine ruit), klein nummer rechts als er een nummer is
    flat(1.36, 1.41, -0.12, -0.075, color, false);
    if (spec.number && !spec.sponsor) flat(1.34, 1.4, 0.07, 0.11, color, false);
  }
  if (spec.sponsor) {
    const big = spec.sponsor.size === 'groot' ? 1.3 : spec.sponsor.size === 'klein' ? 0.8 : 1, sc = col(spec.sponsor.color, 0xdddddd);
    // sponsorpaneel op de borst (een effen blok, hoog op de borst), het clubembleem links erboven en een klein nummer rechts
    flat(1.33 - 0.03 * big, 1.33 + 0.03 * big, -0.085 * big, 0.085 * big, sc, false);
  }
  return B;
}

// --- bril, sjaal, rugzak en schoudertas (kleding die het pack mist; look.glasses, look.scarf, look.bag uit clothing.js outfitToLook) -------
const DARK = 0x16171a, AX3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
// bril: twee monturen om de ogen (vier staafjes elk, of een donker glas bij een zonnebril), een brug en twee pootjes naar de oren
function bril(ctx, p) {
  const B = builder(), f = ctx.face, h = ctx.bone('Head').i, shades = !!(p && p.shades);
  if (!f) return B;
  const t = 0.0035, zm = (f.eyes[0].c[2] + f.eyes[1].c[2]) / 2;
  for (const e of f.eyes) {
    const cx = e.x + 0.006, cy = e.c[1], cz = e.c[2], hw = e.w / 2 + 0.014, hh = e.h / 2 + 0.012;
    if (shades) box(B, [cx, cy, cz], [t, hh, hw], AX3, 0x0d0e10, h);
    else {
      box(B, [cx, cy + hh, cz], [t, t, hw + t], AX3, DARK, h); box(B, [cx, cy - hh, cz], [t, t, hw + t], AX3, DARK, h);
      box(B, [cx, cy, cz + hw], [t, hh, t], AX3, DARK, h); box(B, [cx, cy, cz - hw], [t, hh, t], AX3, DARK, h);
    }
    const sd = cz > zm ? 1 : -1;
    box(B, [cx - 0.07, cy + hh * 0.6, cz + sd * (hw + 0.012)], [0.07, t, t], AX3, DARK, h);   // het pootje langs de slaap
  }
  const my = (f.eyes[0].c[1] + f.eyes[1].c[1]) / 2, gap = Math.abs(f.eyes[0].c[2] - f.eyes[1].c[2]) / 2 - f.eyes[0].w / 2 - 0.014;
  box(B, [f.eyes[0].x + 0.006, my + 0.005, zm], [t, t, Math.max(0.004, gap)], AX3, DARK, h);
  return B;
}
// sjaal: een band om de nek met een slip over de borst; kleur uit p.color. Met p.stripe (tweede kleur) en p.stripes (3 tot 5) is de sjaal
// gestreept (de stadssjaal, fansjaal.js): dezelfde vorm in dwarsstroken, nog steeds een deel van het lijf-mesh (geen extra draw call)
function sjaal(ctx, p) {
  const B = builder(), nk = ctx.bone('Neck'), c = [nk.p[0], nk.p[1] + 0.015, nk.p[2]], color = p && Number.isFinite(p.color) ? p.color : 0x7a2e2e;
  const stripe = p && Number.isFinite(p.stripe) ? p.stripe : null, n = stripe == null ? 1 : Math.max(2, Math.min(5, Math.floor(p.stripes) || 3));
  const radii = ctx.profile(c, [0, 1, 0], 12, ['hoofd', 'romp'], ['Neck', 'Head', 'Chest']).map((r) => Math.min(r, 0.1));
  const w = 0.085, sw = w / (stripe == null ? 1 : 3);   // de band om de nek: drie stroken (kleur, streep, kleur)
  if (stripe == null) band(B, c, [0, 1, 0], radii, w, 0.004, 0.03, color, nk.i);
  else for (let k = 0; k < 3; k++) band(B, [c[0], c[1] + (k - 1) * sw, c[2]], [0, 1, 0], radii, sw, 0.004, 0.03, k === 1 ? stripe : color, nk.i);
  const ch = ctx.bone('Chest'), front = ctx.surface([ch.p[0] - 0.1, ch.p[1] + 0.07, ch.p[2]], [1, 0, 0], ['romp']);
  const len = p && p.long === false ? 0.08 : 0.13;   // de slip: lang over de borst of een kort sjaaltje
  const top = ch.p[1] + len, seg = (len * 2) / n;
  for (let k = 0; k < n; k++) box(B, [front[0] + 0.012, top - seg * (k + 0.5), ch.p[2] + 0.03], [0.012, seg / 2, 0.035], AX3, stripe != null && k % 2 === 1 ? stripe : color, ch.i);
  return B;
}
// rugzak: een bak op de rug met twee schouderbanden; kleur uit p.color
function rugzak(ctx, p) {
  const B = builder(), ch = ctx.bone('Chest'), color = p && Number.isFinite(p.color) ? p.color : 0x2f3b52;
  const back = ctx.surface([ch.p[0] + 0.15, ch.p[1] - 0.02, ch.p[2]], [-1, 0, 0], ['romp']);
  box(B, [back[0] - 0.085, ch.p[1] - 0.03, ch.p[2]], [0.085, 0.17, 0.125], AX3, color, ch.i);
  box(B, [back[0] - 0.09, ch.p[1] - 0.17, ch.p[2]], [0.09, 0.04, 0.12], AX3, color, ch.i);
  const front = ctx.surface([ch.p[0] - 0.15, ch.p[1] + 0.07, ch.p[2]], [1, 0, 0], ['romp']);
  for (const s of [1, -1]) {
    box(B, [back[0] - 0.005, ch.p[1] + 0.14, ch.p[2] + s * 0.1], [0.012, 0.13, 0.017], AX3, 0x1c1c1f, ch.i);
    box(B, [(back[0] + front[0]) / 2, ch.p[1] + 0.2, ch.p[2] + s * 0.1], [Math.abs(front[0] - back[0]) / 2 + 0.01, 0.01, 0.017], AX3, 0x1c1c1f, ch.i);
    box(B, [front[0] + 0.01, ch.p[1] + 0.08, ch.p[2] + s * 0.1], [0.01, 0.13, 0.017], AX3, 0x1c1c1f, ch.i);
  }
  return B;
}
// schoudertas: een tas op de linkerheup met een band schuin over de borst; kleur uit p.color
function schoudertas(ctx, p) {
  const B = builder(), ch = ctx.bone('Chest'), hp = ctx.bone('Hips'), color = p && Number.isFinite(p.color) ? p.color : 0x6b2a24;
  const side = ctx.surface([hp.p[0], hp.p[1] + 0.02, hp.p[2]], [0, 0, -1], ['benen', 'romp']);
  box(B, [hp.p[0] + 0.02, hp.p[1] - 0.02, side[2] - 0.03], [0.13, 0.1, 0.03], AX3, color, hp.i);
  box(B, [hp.p[0] + 0.02, hp.p[1] + 0.05, side[2] - 0.03], [0.135, 0.045, 0.034], AX3, color, hp.i);
  // de band schuin over de borst, van de rechterschouder naar de linkerheup: één doorlopend lint langs het lijf (kwaliteitsronde 0.70,
  // #1483). Eerst waren het twaalf rechte blokjes die als een trap over de borst liepen; nu volgt een strook van vierhoeken de schuine
  // lijn, 2,8 cm breed, met de diepte van de borst iets gladgestreken (de hoogste vertex per punt springt anders heen en weer).
  const n = 10, STRAP = 0x3a3a40, half = 0.014, pts = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), y = ch.p[1] + 0.2 - u * 0.4, z = 0.09 - u * 0.2;
    pts.push([ctx.surface([ch.p[0] - 0.2, y, z], [1, 0, 0], ['romp'])[0], y, z]);
  }
  const xs = pts.map((q, i) => Math.max(q[0], ((pts[i - 1] || q)[0] + q[0] + (pts[i + 1] || q)[0]) / 3) + 0.006);
  const dir = norm([0, pts[n - 1][1] - pts[0][1], pts[n - 1][2] - pts[0][2]]), across = norm(cross([1, 0, 0], dir));
  const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const c = [xs[i], pts[i][1], pts[i][2]];
    L.push(B.v(add(c, mul(across, half)), STRAP, ch.i));
    R.push(B.v(sub(c, mul(across, half)), STRAP, ch.i));
  }
  for (let i = 0; i < n - 1; i++) B.quadDir(L[i], R[i], R[i + 1], L[i + 1], [1, 0, 0]);
  return B;
}

// baard, snor of sik (look.facial): dikke blokjes in de haarkleur om kin en kaak, p.kind 'baard' | 'snor' | 'sik'
function baard(ctx, p) {
  const B = builder(), f = ctx.face, h = ctx.bone('Head').i, kind = (p && p.kind) || 'baard', color = p && Number.isFinite(p.color) ? p.color : 0x3b2a1e;
  if (!f) return B;
  const [mx, my, mz] = f.mouth, ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], fx = f.eyes[0].x - 0.012;
  box(B, [fx - 0.001, my + 0.013, mz], [0.006, 0.005, 0.03], ax, color, h);   // snor
  if (kind === 'stoppels') { box(B, [fx - 0.012, my - 0.018, mz], [0.006, 0.026, 0.05], ax, color, h); return B; }   // schaduw van drie dagen op kin en kaak
  if (kind === 'snor') return B;
  box(B, [fx - 0.014, my - 0.03, mz], [0.01, 0.02, kind === 'sik' ? 0.016 : 0.03], ax, color, h);   // kin
  if (kind === 'baard') for (const s of [-1, 1]) box(B, [fx - 0.04, my - 0.012, mz + s * 0.056], [0.032, 0.034, 0.007], ax, color, h);   // kaken
  return B;
}

// sieraden en kleine kleding die het pack mist (#1611): wat je koopt zie je op het figuur. Alles hangt aan een bot, geen extra draw call.
// ketting: p.kind 'chain' | 'pearls' | 'beads' | 'pendant', p.color
function ketting(ctx, p) {
  const B = builder(), nk = ctx.bone('Neck'), kind = (p && p.kind) || 'chain', color = p && Number.isFinite(p.color) ? p.color : 0xd4af37;
  const c = [nk.p[0], nk.p[1] - 0.01, nk.p[2]];
  const radii = ctx.profile(c, [0, 1, 0], 12, ['hoofd', 'romp'], ['Neck', 'Head', 'Chest']).map((r) => Math.min(r, 0.1));
  if (kind === 'pearls' || kind === 'beads') {
    const n = 12, [u, v] = basis([0, 1, 0]), s = kind === 'pearls' ? 0.009 : 0.007;
    for (let k = 0; k < n; k++) { const t = (k / n) * Math.PI * 2, r = radii[k] + 0.014; box(B, add(c, add(mul(u, Math.cos(t) * r), mul(v, Math.sin(t) * r))), [s, s, s], AX3, kind === 'beads' && k % 3 === 1 ? 0xe8e6de : color, nk.i); }
  } else band(B, c, [0, 1, 0], radii, kind === 'chain' ? 0.012 : 0.008, 0.012, 0.004, color, nk.i);
  if (kind === 'pendant') {
    const ch = ctx.bone('Chest'), front = ctx.surface([ch.p[0] - 0.15, ch.p[1] + 0.1, ch.p[2]], [1, 0, 0], ['romp']);
    box(B, [front[0] + 0.012, ch.p[1] + 0.1, ch.p[2]], [0.008, 0.016, 0.014], AX3, color, ch.i);
  }
  return B;
}
// polsband: horloge, armband of polsbandje om de linkerpols; p.kind 'watch' | 'bracelet' | 'band', p.color
function polsband(ctx, p) {
  const B = builder(), lo = ctx.bone('LowerArmL'), wr = ctx.bone('WristL'), kind = (p && p.kind) || 'band', color = p && Number.isFinite(p.color) ? p.color : 0x2a2a2e;
  const as = sub(wr.p, lo.p), c = add(lo.p, mul(as, 0.88));
  const radii = ctx.profile(c, as, 10, ['romp'], ['LowerArmL', 'WristL']).map((r) => Math.min(r, 0.07));
  band(B, c, as, radii, kind === 'band' ? 0.03 : 0.018, 0.003, 0.006, color, lo.i);
  if (kind === 'watch') box(B, [c[0], c[1] + Math.max(...radii) + 0.01, c[2]], [0.014, 0.005, 0.014], AX3, 0xcfd3d8, lo.i);
  return B;
}
// handschoenen: een manchet om elke pols en een blok over de hand; p.kind 'glove' | 'work' | 'garden' | 'keeperglove', p.color
function handschoen(ctx, p) {
  const B = builder(), color = p && Number.isFinite(p.color) ? p.color : 0x2a2a2e, big = p && p.kind === 'keeperglove';
  for (const sd of ['L', 'R']) {
    const lo = ctx.bone('LowerArm' + sd), wr = ctx.bone('Wrist' + sd), as = sub(wr.p, lo.p), a = norm(as), c = add(lo.p, mul(as, 0.93));
    const radii = ctx.profile(c, as, 10, ['romp'], ['LowerArm' + sd, 'Wrist' + sd]).map((r) => Math.min(r, 0.07));
    band(B, c, as, radii, 0.04, 0.004, 0.008, color, lo.i);
    const [u, v] = basis(a), hc = add(wr.p, mul(a, big ? 0.05 : 0.04)), h = big ? [0.05, 0.04, 0.018] : [0.045, 0.034, 0.014];
    box(B, hc, h, [a, u, v], color, wr.i);
  }
  return B;
}
// kousen en scheenbeschermers (voetbal): een kous om elk onderbeen, de beschermer als plaat op het scheenbeen; p.socks, p.guard
function kousen(ctx, p) {
  const B = builder(), socks = p && Number.isFinite(p.socks) ? p.socks : null, guard = p && Number.isFinite(p.guard) ? p.guard : null;
  for (const sd of ['L', 'R']) {
    const kn = ctx.bone('LowerLeg' + sd), ft = ctx.bone('Foot' + sd), as = sub(ft.p, kn.p), c = add(kn.p, mul(as, 0.5));
    if (socks != null) {
      const radii = ctx.profile(c, as, 10, ['benen'], ['LowerLeg' + sd, 'Foot' + sd]).map((r) => Math.min(r, 0.09));
      band(B, c, as, radii, Math.abs(as[1]) * 0.8, 0.003, 0.008, socks, kn.i);
    }
    if (guard != null) {
      const front = ctx.surface([c[0] - 0.15, c[1], c[2]], [1, 0, 0], ['benen']);
      box(B, [front[0] + (socks != null ? 0.012 : 0.004), c[1], c[2]], [0.005, Math.abs(as[1]) * 0.3, 0.032], AX3, guard, kn.i);
    }
  }
  return B;
}
// aanvoerdersband om de linkerbovenarm; p.color
function aanvoerdersband(ctx, p) {
  const B = builder(), up = ctx.bone('UpperArmL'), lo = ctx.bone('LowerArmL'), as = sub(lo.p, up.p), c = add(up.p, mul(as, 0.55)), color = p && Number.isFinite(p.color) ? p.color : 0xe8c32a;
  band(B, c, as, ctx.profile(c, as, 12, ['romp'], ['UpperArmL', 'LowerArmL']), 0.05, 0.004, 0.008, color, up.i);
  return B;
}


// --- kleding met detail (#1151): de patronen, banden, kragen en zakken van outfitdetail.js op de modulaire romp ----------------------------
// p = { detail: [[sleutel, kleur]], level } (clothing.js look.detail; level 0 voor de menigte). De ontwerpen zijn in de maten van het eigen model (torsoshape.js);
// hier worden hoogte en hoofdkader naar deze rig geschaald en de straal komt uit het profiel van de romp (zoals het voetbalshirt), dus op de stof en niet erin.
// De straal van de stof zelf (de torso-lagen, kledingvolume.js) op hoogte y en hoek ang: een horizontale straal vanuit de as tegen de driehoeken van de laag
// (de grootste treffer). Logo's en banden liggen zo op de jas en niet erin: een boxy jas heeft grove vlakken en ligt verder weg dan het lijf.
function clothSurface(ctx, pieces) {
  const tris = [];
  for (const piece of pieces) {
    const g = buildVolume(piece[0], ctx, piece[1] || {}, 1);
    if (!g) continue;
    for (let t = 0; t < g.idx.length; t += 3) {
      const a = g.idx[t] * 3, b = g.idx[t + 1] * 3, c = g.idx[t + 2] * 3;
      tris.push([g.pos[a], g.pos[a + 1], g.pos[a + 2], g.pos[b], g.pos[b + 1], g.pos[b + 2], g.pos[c], g.pos[c + 1], g.pos[c + 2]]);
    }
  }
  const fallback = bodySurface(ctx);
  const f = (y, ang) => {
    const dx = Math.cos(ang), dz = Math.sin(ang);
    let best = 0;
    for (const q of tris) {
      if ((q[1] > y && q[4] > y && q[7] > y) || (q[1] < y && q[4] < y && q[7] < y)) continue;
      // snijlijn van de driehoek met het vlak op hoogte y, dan de straal tegen dat lijnstuk
      const pts = [];
      for (let e = 0; e < 3; e++) {
        const i = e * 3, j = ((e + 1) % 3) * 3, y0 = q[i + 1], y1 = q[j + 1];
        if ((y0 - y) * (y1 - y) > 0 || y0 === y1) continue;
        const u = (y - y0) / (y1 - y0);
        pts.push([q[i] + (q[j] - q[i]) * u, q[i + 2] + (q[j + 2] - q[i + 2]) * u]);
      }
      if (pts.length < 2) continue;
      const p0 = pts[0], p1 = pts[1], ex = p1[0] - p0[0], ez = p1[1] - p0[1], den = dx * ez - dz * ex;
      if (Math.abs(den) < 1e-9) continue;
      const tt = (p0[0] * ez - p0[1] * ex) / den, u = (p0[0] * dz - p0[1] * dx) / den;
      if (tt > best && u >= -1e-9 && u <= 1 + 1e-9) best = tt;
    }
    return best > 0 ? best : fallback(y, ang) + 0.03;
  };
  f.onCloth = true;
  return f;
}

function outfitdetail(ctx, p) {
  const B = builder();
  // een stuk met een volumemodel (kledingvolume.js) heeft zijn eigen kragen, zakken, knopen en randen: alleen de patronen en banden blijven als vlak, op de stof van het volume (p.lift)
  const entries = (p && p.detail ? entriesOfLook(p.detail) : []).map((e) => (VOLUME_ITEMS[e.key.split('.')[0]] ? { ...e, def: { ...e.def, parts: e.def.parts.filter((q) => q.k === 'decal' && !VOLUME_SUPPRESS.has(q.cell)) } } : e)).filter((e) => e.def.parts.length);
  if (!entries.length) return B;
  const level = p.level === 0 ? 0 : 1;
  const hips = ctx.bone('Hips'), neck = ctx.bone('Neck'), chest = ctx.bone('Chest'), head = ctx.bone('Head');
  const yw = hips.p[1] + 0.04, yt = neck.p[1] - 0.02, N = 24, cache = new Map();
  const mapY = (y) => yw + ((y - 0.83) / (1.485 - 0.83)) * (yt - yw);
  const radii = (ym) => { const k = Math.round(ym * 100); if (!cache.has(k)) cache.set(k, ctx.profile([0, ym, 0], [0, 1, 0], N, ['romp'], KIT_BONES)); return cache.get(k); };
  // met kleding met volume (p.lift): de straal van dezelfde doorsneden als het volume zelf, anders liggen de vlakken door elkaar met het kledingstuk
  const volSurface = p.lift ? (p.pieces && p.pieces.length ? clothSurface(ctx, p.pieces) : bodySurface(ctx)) : null;
  const surface = (y, a) => {
    if (volSurface) return volSurface(mapY(y), -a) + (volSurface.onCloth ? 0.003 : p.lift);
    const r = radii(mapY(y)), s = ((((a / (Math.PI * 2)) * N) % N) + N) % N, i0 = Math.floor(s), f = s - i0;
    return r[i0 % N] * (1 - f) + r[(i0 + 1) % N] * f + (p.lift || 0);
  };
  // elk stuk legt zijn eigen patroon op zijn eigen laag (een rib-patroon van het hemd hoort niet op de jas eroverheen)
  const own = new Map(), surfaceOf = (e) => {
    const id = e.key.split('.')[0], pcs = (p.pieces || []).filter((q) => q[2] === id);
    if (!pcs.length) return surface;
    if (!own.has(id)) { const f = clothSurface(ctx, pcs); own.set(id, (y, a) => f(mapY(y), -a) + 0.003); }
    return own.get(id);
  };
  const g = { chest: [], head: [], arm: [] };
  for (const e of entries) { const q = buildQuads([e], p.lift && p.pieces ? surfaceOf(e) : surface, level); g.chest.push(...q.chest); g.head.push(...q.head); g.arm.push(...q.arm); }
  // de romp: punten van het eigen model (x voor, z naar het links van de figuur) naar deze rig (links is -z)
  // elk punt hangt aan de ruggengraatbotten op zijn hoogte (zoals de stof eronder, kledingvolume.js spineBone): aan alleen de borstbot scheurt een patroon over de hele romp los bij het rennen
  const F = frameOf(ctx); B.bone2 = []; B.w2 = [];
  for (const q of g.chest) {
    const pts = q.q.map((v) => { const y = mapY(v[1] + DETAIL_CHEST_Y), id = B.v([v[0], y, -v[2]], q.c, chest.i), sb = spineBone(F, y); B.bone[id] = sb[0]; B.bone2[id] = sb[1]; B.w2[id] = sb[2]; return id; });
    B.quadDir(pts[0], pts[1], pts[2], pts[3], [q.out[0], q.out[1], -q.out[2]]);
  }
  // het hoofd: het kader van de kruin (capFrame) in plaats van de maten van het eigen hoofd
  const f = ctx.cap;
  if (f) {
    const sx = f.rx / 0.108, sz = f.rz / 0.098, hl = DETAIL_HEAD_Y - DETAIL_NECK_Y;
    for (const q of g.head) {
      const pts = q.q.map((v) => B.v([f.cx + v[0] * sx, f.cy + (v[1] - hl - 0.04), f.zc + v[2] * sz], q.c, head.i));
      B.quadDir(pts[0], pts[1], pts[2], pts[3], q.out);
    }
  }
  // een ring om elke bovenarm (reflectie, boord): zoals de band van het politieuniform, op 42% van schouder naar elleboog
  for (const e of entries) for (const part of e.def.parts) {
    if (part.k !== 'armring' || part.lod > level) continue;
    const color = resolveDetailColor(part.color, e.hex);
    for (const sd of ['L', 'R']) {
      const up = ctx.bone('UpperArm' + sd), lo = ctx.bone('LowerArm' + sd);
      const as = sub(lo.p, up.p), c = add(up.p, mul(as, 0.42));
      band(B, c, as, ctx.profile(c, as, 12, ['romp'], ['UpperArm' + sd, 'LowerArm' + sd]), Math.max(0.025, part.h + 0.01), 0.004, 0.005, color, up.i);
    }
  }
  for (let i = 0; i < B.bone.length; i++) if (B.bone2[i] === undefined) { B.bone2[i] = -1; B.w2[i] = 0; }
  return B;
}

// kleding met volume (#1151): p = { pieces: [[model, params]], level }; de stukken van kledingvolume.js samengevoegd tot één deel
function kledingvolume(ctx, p) {
  const B = builder();
  B.bone2 = []; B.w2 = [];
  for (const piece of (p && p.pieces) || []) {
    const g = buildVolume(piece[0], ctx, piece[1] || {}, p.level < -1 ? -2 : p.level < 0 ? -1 : p.level === 0 ? 0 : 1);
    if (!g) continue;
    const base = B.pos.length / 3;
    for (let i = 0; i < g.pos.length; i++) B.pos.push(g.pos[i]);
    for (let i = 0; i < g.col.length; i++) { B.col.push(g.col[i]); B.bone.push(g.bone[i]); B.bone2.push(g.bone2[i]); B.w2.push(g.w2[i]); }
    for (const ix of g.idx) B.idx.push(base + ix);
  }
  return B;
}

function basislaag(ctx, p) { return kledingvolume(ctx, { pieces: [['basis', p || {}]], level: p && p.level < -1 ? -2 : p && p.level < 0 ? -1 : p && p.level === 0 ? 0 : 1 }); }
const BUILDERS = { basislaag, kledingvolume, outfitdetail, ketting, polsband, handschoen, kousen, aanvoerdersband, baard, politiepet, politieuniform, voetbalshirt, bril, sjaal, rugzak, schoudertas };
export function buildWear(id, ctx, params = null) {
  const f = BUILDERS[id];
  if (!f || !WEAR_REGISTER[id]) return null;
  const B = f(ctx, params);

  return { id, pos: B.pos, col: B.col, bone: B.bone, bone2: B.bone2 || null, w2: B.w2 || null, idx: B.idx, tris: B.idx.length / 3 };
}
export const wearIds = () => Object.keys(WEAR_REGISTER);
