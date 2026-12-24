import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { perfOff } from './devflags.js';
import { dsWereld } from './worldpalette.js';
import { HABBO_PALETTE } from './pixelart3d.js';
import { TYPES, VARIANTS, idUnit } from './top5000types.js';
import { WALL_TONES } from './buildingprofile.js';

// De top 5000 herkenbare gebouwen (docs/TOP5000-GEBOUWEN.md): een tier tussen het gewone gebouwprofiel (alle panden) en de
// hero-landmarks (handwerk). Een pand uit de lijst (game/data/top5000.json.gz, scripts/world/top5000_selectie.mjs) houdt zijn echte
// voetafdruk, hoogte en dak (de gewone generator in models3d_buildings.js tekent de schil, met de gemeten goot en nok, het gevelritme
// en de laagindeling van zijn typologie), en krijgt daarbovenop een typologielaag (top5000types.js): plint, kroonlijst met tandlijst,
// lisenen, banden, raamomlijstingen, risaliet met bekroning, entreepartij, toren, dakruiter, lantaarn, schoorstenen, galerijen,
// balkons, erkers, silo's, lamellen of dakkapellen. Elk onderdeel is een gesloten volume. Twee lagen: de basis (het silhouet, in de
// gebouwbatch) en het nabije detail (alleen de dichtstbijzijnde panden, top5000near.js); zie LEVELS hieronder.
// Twee materiaalgroepen (vertexkleur in detailMaterial en glas in glassMaterial): geen nieuwe materialen of shaderprogramma's.
// Samen spelen: wereldmodel; alles volgt uit de lijst en het pand-id, dus elke speler bouwt hetzelfde en er gaat niets over het net.
// ?perfoff=top5000 zet de tier uit: dan tekent het spel het gewone gebouwprofiel (met het gebouwdetailpakket).

export const G_DETAIL = 0, G_GLASS = 1;
// Twee lagen (19-12, na de meting van de dichtste straat: +0,31 M driehoeken en +257 tekenaanroepen met een LOD-mesh per pand):
// - basis: het silhouet (kroning, risaliet, schoorstenen) op afstandsniveau, als gewone kindmesh van het pand: de gebouwbatcher
//   (staticbatch3d.js) voegt hem per cel samen met de rest van het pand en de multidraw-pool (multidraw3d.js) tekent hem in dezelfde
//   aanroep: geen extra tekenaanroep. Het plafond hangt af van de kwaliteitsstand en de grootte van het pand.
// - extra: al het nabije detail (gevelvlak, kroon, plint, entree, dakkapellen, lisenen, banden, omlijsting, speklagen, hoeken, pijpen),
//   alleen voor de dichtstbijzijnde panden binnen de nabije straal, samen in een mesh (top5000near.js): twee tekenaanroepen in totaal.
//   Hoeveel panden dat zijn hangt af van de stand en de belasting (gfxprofile.js cpuLevel en de renderschaal).
// De rest van de lijst houdt het gewone profiel met de typologie (archetype, gevelritme, lagen, kleur, dakvorm): dat kost niets extra.
export const LEVELS = [
  { name: 'extra', min: 1500, max: 6000 },
  { name: 'basis', min: 0, max: 400 },
];
export const BUILD_MS_BUDGET = 1;
// Per kwaliteitsstand (scene3d.js applyQuality): het basisplafond (voor een pand van gemiddelde grootte), hoeveel panden het nabije
// detail krijgen, binnen welke straal en met hoeveel driehoeken samen. Laag heeft geen nabij detail.
export const QUALITY = {
  laag: { basisCap: 64, near: 0, nearDist: 0, nearTris: 0 },
  middel: { basisCap: 140, near: 5, nearDist: 45, nearTris: 16000 },
  hoog: { basisCap: 220, near: 10, nearDist: 60, nearTris: 34000 },
};
let quality = 'hoog';
export function setTop5000Quality(name) { quality = QUALITY[name] ? name : 'hoog'; }
export const top5000Quality = () => QUALITY[quality];
export const top5000QualityName = () => quality;
// kleinere panden krijgen een kleiner basisplafond (de wortel van de oppervlakte tegen een pand van 14 x 14 m)
export const sizeFactor = (w, d) => Math.max(0.5, Math.min(1.6, Math.sqrt(Math.max(1, w * d)) / 14));
// Welke panden het nabije detail krijgen: de dichtstbijzijnde binnen de straal, tot het aantal en het driehoekenbudget van de stand,
// minder bij belasting (cpuLevel 1-3, renderschaal onder 0,85). cands: [{ x, z, tris }] (tris: geschat of gebouwd). Puur.
export function selectNear(cands, x, z, q = QUALITY[quality], load = { cpu: 0, scale: 1 }) {
  const f = [1, 0.7, 0.5, 0.3][Math.max(0, Math.min(3, load.cpu | 0))] * (load.scale < 0.85 ? 0.6 : 1);
  const n = Math.floor(q.near * f), budget = q.nearTris * f, r2 = q.nearDist * q.nearDist;
  if (n <= 0) return [];
  const near = [];
  for (let i = 0; i < cands.length; i++) { const d2 = (cands[i].x - x) ** 2 + (cands[i].z - z) ** 2; if (d2 <= r2) near.push([d2, i]); }
  near.sort((a, b) => a[0] - b[0]);
  const out = [];
  let sum = 0;
  for (const [, i] of near) {
    if (out.length >= n) break;
    if (sum + cands[i].tris > budget) continue;
    sum += cands[i].tris; out.push(i);
  }
  return out;
} // per pand, alle drie de niveaus, gemeten in node (scripts/top5000_test.mjs)

// --- de lijst --------------------------------------------------------------------------------------------------------------------
let INDEX = null;
const CELL = 32;
const cellKey = (i, j) => i * 100003 + j;
// data: { v: 1, types, cols, rows } (scripts/world/top5000_selectie.mjs); null of een andere versie leegt de lijst
export function setTop5000(data) {
  if (!data || data.v !== 1 || !Array.isArray(data.rows) || !Array.isArray(data.cols)) { INDEX = null; return 0; }
  const c = Object.fromEntries(data.cols.map((k, i) => [k, i]));
  const grid = new Map();
  for (const r of data.rows) {
    const type = data.types[r[c.t]];
    if (!VARIANTS[type]) continue;
    const e = { id: r[c.id], x: r[c.x], y: r[c.y], type, v: Math.min(VARIANTS[type].length - 1, r[c.v] | 0), s: r[c.s], f: r[c.f], lv: r[c.lv] || 0, year: r[c.jaar] || 0,
      goot: (r[c.goot] || 0) / 10, nok: (r[c.nok] || 0) / 10, hmax: c.hmax !== undefined ? r[c.hmax] || 0 : 0, kleur: r[c.kleur] || 0 };
    const k = cellKey(Math.floor(e.x / CELL), Math.floor(e.y / CELL));
    (grid.get(k) || grid.set(k, []).get(k)).push(e);
  }
  INDEX = { grid, n: data.rows.length };
  return data.rows.length;
}
export const top5000Count = () => (INDEX ? INDEX.n : 0);
// Wat de steekproef van straatbeelden per type liet zien (game/data/top5000_straatbeeld.json, scripts: docs/TOP5000-GEBOUWEN.md):
// het aandeel witte kozijnen, gepleisterde gevels en speklagen. Per pand deterministisch uit het pand-id; zonder tabel niets.
let STREET = null;
export function setTop5000Street(data) { STREET = data && (data.v === 1 || data.v === 2) && data.types ? data.types : null; return !!STREET; }
export const top5000On = () => !!INDEX && !perfOff('top5000');
// het lijstpand op (x, y): het midden van de omhullende rechthoek van de voetafdruk, binnen r meter
export function top5000At(x, y, r = 4) {
  if (!INDEX || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const ci = Math.floor(x / CELL), cj = Math.floor(y / CELL);
  let best = null, bd = r * r;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    for (const e of INDEX.grid.get(cellKey(ci + i, cj + j)) || []) {
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d <= bd) { bd = d; best = e; }
    }
  }
  return best;
}
// laadt game/data/top5000.json.gz (browser en Electron; dezelfde aanpak als roadgraph.js); een fout laat alles bij het gewone profiel
export async function loadTop5000(base) {
  if (typeof fetch !== 'function' || (typeof location === 'undefined' && !base)) return 0;
  try {
    const root = base || location.href.replace(/\/js\/(?:[^/]+\/)*[^/]+\.m?js(?:[?#].*)?$/, '/');
    // de straatbeeldtabel is klein en los: zonder die tabel tekent de tier gewoon de typologie
    fetch(new URL('data/top5000_straatbeeld.json', root).href).then((r) => (r.ok ? r.json() : null)).then(setTop5000Street, () => {});
    const res = await fetch(new URL('data/top5000.json.gz', root).href);
    if (!res.ok) return 0;
    const buf = new Uint8Array(await res.arrayBuffer());
    let text;
    // een server die het bestand al uitpakt (Content-Encoding) levert gewone JSON
    if (buf[0] === 0x1f && buf[1] === 0x8b && typeof DecompressionStream !== 'undefined') text = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
    else text = new TextDecoder().decode(buf);
    return setTop5000(JSON.parse(text));
  } catch (e) { return 0; }
}

// Wat de gewone generator van het lijstpand overneemt (models3d_buildings.js): de variant, het gevelritme, de laagindeling,
// de wandhoogte uit de gemeten goot of nok, een gevelkleur uit de typologie als de data niets weet, en de dakvorm als de 3D BAG
// er geen heeft. Eens per pand, niet-opsombaar op b bewaard.
// --- het gebouwregister (ADR 0090) ----------------------------------------------------------------------------------------------
// Zo meldt een lijstpand zich straks in gebouwregister.js: soort 'top5000' (voorrang gameplay > hero > kit > top5000 > profiel), sleutel
// het BAG-pand-id (anders de OSM-way), een kleine plek als terugval, de bouwer en de LOD-soort. Puur: alleen uit de lijstregel.
export function top5000Sleutel(id) {
  if (typeof id === 'number' && id > 0) return 'bag:' + String(id).padStart(16, '0');
  const m = /^w(\d+)$/.exec(String(id));
  return m ? 'osm:' + Number(m[1]) : null;
}
export function top5000Bron(e) {
  return { soort: 'top5000', id: 'top5000:' + e.id, sleutel: top5000Sleutel(e.id), plek: { x: e.x, y: e.y, r: 6 }, builder: 'top5000', lod: 'building5000',
    tags: [e.type, VARIANTS[e.type][e.v].key] };
}
// De keuze voor een pand, zonder register (tot gebouwregister.js er is): het lijstpand op zijn plek, tenzij een sterkere bron het pand
// heeft. sterker(sleutels) geeft true als een gameplay-, hero- of kitbron een van zijn sleutels heeft (de test geeft de hero-lijsten
// van de andere takken mee). Puur: dezelfde lijst, hetzelfde pand en dezelfde sterkere bronnen geven altijd hetzelfde antwoord.
export function kiesTop5000(b, cx, cy, sterker = null) {
  const e = top5000At(cx, cy);
  if (!e) return null;
  if (b.bag && typeof e.id === 'number' && Number(b.bag) !== e.id) return null;
  // net zo voor een lijstpand op zijn OSM-way: een tegelpand met een andere way is een ander pand (de kerk van Uithuizen kreeg zo het
  // midden van een oude way als kantoor)
  if (b.osm && typeof e.id === 'string' && e.id[0] === 'w' && e.id !== 'w' + Number(b.osm)) return null;
  if (sterker) {
    const keys = [top5000Sleutel(e.id)];
    if (b.bag) keys.push('bag:' + String(b.bag).replace(/\D/g, '').padStart(16, '0'));
    if (b.osm) keys.push('osm:' + Number(b.osm));
    if (sterker(keys.filter(Boolean), e)) return null;
  }
  return e;
}

export function top5000For(b, cx, cy) {
  if (!top5000On()) return null;
  if (b._top5000 !== undefined) return b._top5000;
  // een tegelpand met een ander BAG-nummer is een buurpand (een ander pand met bijna hetzelfde midden): kiesTop5000
  const e = kiesTop5000(b, cx, cy);
  let out = null;
  if (e) {
    const spec = VARIANTS[e.type][e.v];
    const u = (k) => idUnit(e.id, k);
    const tones = spec.wand && WALL_TONES[spec.wand];
    let wallHex = tones ? tones[Math.floor(u(3) * tones.length) % tones.length] : null, frameHex = null, speklagen = false, dakkapel = !!spec.dakkapel;
    const st = STREET && STREET[e.type];
    if (st) {
      const brick = /^baksteen/.test(spec.wand || ''), old = !e.year || e.year < 1940;
      if (brick && old && u(7) < (st.gepleisterd || 0)) { const P = WALL_TONES[u(8) < 0.5 ? 'pleister-wit' : 'pleister-creme']; wallHex = P[Math.floor(u(11) * P.length) % P.length]; }
      if (u(9) < ((old ? st.kozijnWit : st.kozijnWitNieuw) || 0)) frameHex = FRAME_WHITE; // een licht kozijn ook in nieuwbouw (straatbeelden 19-12)
      if (dakkapel && st.dakkapel !== undefined) dakkapel = u(12) < st.dakkapel; // niet elk schuin dak van zo'n variant heeft ze
      speklagen = brick && old && wallHex !== null && !WALL_TONES['pleister-wit'].includes(wallHex) && !WALL_TONES['pleister-creme'].includes(wallHex) && u(10) < (st.speklagen || 0);
    }
    out = { ...e, spec, u, wallHex, frameHex, speklagen, dakkapel,
      rhythm: { bay: spec.rhythm.bay * (0.94 + u(4) * 0.12), w: spec.rhythm.w * (0.94 + u(5) * 0.12), hRatio: spec.rhythm.hRatio } };
  }
  Object.defineProperty(b, '_top5000', { value: out, enumerable: false, writable: true, configurable: true });
  return out;
}

// de wandhoogte (m) die het lijstpand krijgt: de gemeten goot onder een schuin dak, anders de nok (plat dak); null = geen gegeven
export function top5000Depth(t, pitchedRoof) {
  if (!t) return null;
  const v = pitchedRoof ? (t.goot > 2 ? t.goot : null) : (t.nok > 2 ? t.nok : t.goot > 2 ? t.goot : null);
  return v && v < 200 ? v : null;
}

// --- kleuren -------------------------------------------------------------------------------------------------------------------
const shade = (hex, f) => {
  const r = Math.min(255, Math.round(((hex >> 16) & 255) * f)), g = Math.min(255, Math.round(((hex >> 8) & 255) * f)), b = Math.min(255, Math.round((hex & 255) * f));
  return (r << 16) | (g << 8) | b;
};
export const FRAME_WHITE = HABBO_PALETTE.frameWhite; // het witte kozijn van de stad (pixelart3d.js)
const STONE = 0xcdc8bd, HARD = 0x5a5d60, DARK = 0x3a3c3e, METAL = 0x8c9196, CONCRETE = 0x9a978f, LIGHT = 0xe3ddd0, LEAD = 0x5f6a70, COPPER = 0x5f8a7a, SLATE = 0x3e4449, GLASS = 0x7f8f99;
const isBrick = (hex) => { const r = (hex >> 16) & 255, g = (hex >> 8) & 255, b = hex & 255; return r > g + 25 && r > b + 35; };
function toneOf(name, c) {
  switch (name) {
    case 'steen': return STONE; case 'donker': return HARD; case 'licht': return LIGHT; case 'metaal': return METAL; case 'beton': return CONCRETE;
    case 'baksteen': return 0x8f4634; case 'wand': return c.wallFlat;
    default: return STONE;
  }
}

// --- een snelle bouwer ---------------------------------------------------------------------------------------------------------
// Hetzelfde uitvoerformaat als GeoBuilder (pixelart3d.js: positie, genormaliseerde int8-normaal, uint8-vertexkleur in de wereldkleur
// van dsWereld, een groep per materiaal), maar rechtstreeks in getypeerde rijen en al om het midden van het pand gelegd (ox, oz): de
// bouwtijd van een pand blijft zo onder 1 ms (GeoBuilder met gewone rijen haalde 1,5 tot 2 ms voor de drie niveaus). De UV is nul:
// detailMaterial leest geen UV en glassMaterial (interiorglass.js) leest alleen uv.y < -10 als ruitcode; nul is gewoon glas.
const _rgb = new Map();
function rgbBytes(hex) {
  let c = _rgb.get(hex);
  if (!c) {
    const col = new THREE.Color(dsWereld(hex));
    c = [Math.round(col.r * 255), Math.round(col.g * 255), Math.round(col.b * 255)];
    _rgb.set(hex, c);
  }
  return c;
}
// een bouwer per niveau, hergebruikt (het bouwen is synchroon): alleen build() maakt nieuwe rijen
let SCRATCH = null;
const scratch = (lvl, ox, oz) => { if (!SCRATCH) SCRATCH = [0, 1, 2].map(() => new FastGeo(2, 4096)); return SCRATCH[lvl].reset(ox, oz); };
class FastGeo {
  constructor(groups = 2, cap = 1024) {
    this.groups = [];
    for (let i = 0; i < groups; i++) this.groups.push({ p: new Float32Array(cap * 9), c: new Uint8Array(cap * 9), nr: new Int8Array(cap * 9), n: 0 });
    this.triangleCount = 0;
  }
  reset(ox = 0, oz = 0) { for (const G of this.groups) G.n = 0; this.triangleCount = 0; this.ox = ox; this.oz = oz; return this; }
  _tri(gi, a, b, c, rgb) {
    const G = this.groups[gi];
    if ((G.n + 1) * 9 > G.p.length) {
      const grow = (arr, k) => { const o = new arr.constructor(arr.length * 2); o.set(arr); return o; };
      G.p = grow(G.p); G.c = grow(G.c); G.nr = grow(G.nr);
    }
    const o = G.n * 9, P = G.p, C = G.c;
    P[o] = a[0]; P[o + 1] = a[1]; P[o + 2] = a[2]; P[o + 3] = b[0]; P[o + 4] = b[1]; P[o + 5] = b[2]; P[o + 6] = c[0]; P[o + 7] = c[1]; P[o + 8] = c[2];
    for (let k = 0; k < 9; k += 3) { C[o + k] = rgb[0]; C[o + k + 1] = rgb[1]; C[o + k + 2] = rgb[2]; }
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, N = G.nr;
    const ix = Math.round((nx / nl) * 127), iy = Math.round((ny / nl) * 127), iz = Math.round((nz / nl) * 127);
    N[o] = N[o + 3] = N[o + 6] = ix; N[o + 1] = N[o + 4] = N[o + 7] = iy; N[o + 2] = N[o + 5] = N[o + 8] = iz;
    if (this.ox || this.oz) { P[o] -= this.ox; P[o + 3] -= this.ox; P[o + 6] -= this.ox; P[o + 2] -= this.oz; P[o + 5] -= this.oz; P[o + 8] -= this.oz; }
    G.n++; this.triangleCount++;
  }
  triOut(a, b, c, out, color, group = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const d = (uy * vz - uz * vy) * out[0] + (uz * vx - ux * vz) * out[1] + (ux * vy - uy * vx) * out[2];
    const rgb = rgbBytes(color);
    if (d >= 0) this._tri(group, a, b, c, rgb); else this._tri(group, a, c, b, rgb);
  }
  quadOut(a, b, c, d, out, color, group = 0) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const s = (uy * vz - uz * vy) * out[0] + (uz * vx - ux * vz) * out[1] + (ux * vy - uy * vx) * out[2];
    const rgb = rgbBytes(color);
    if (s >= 0) { this._tri(group, a, b, c, rgb); this._tri(group, a, c, d, rgb); }
    else { this._tri(group, a, d, c, rgb); this._tri(group, a, c, b, rgb); }
  }
  build() {
    const total = this.triangleCount * 3;
    const pos = new Float32Array(total * 3), uv = new Float32Array(total * 2), col = new Uint8Array(total * 3), nor = new Int8Array(total * 3);
    const geometry = new THREE.BufferGeometry();
    let start = 0;
    this.groups.forEach((G, i) => {
      if (!G.n) return;
      pos.set(G.p.subarray(0, G.n * 9), start * 3); col.set(G.c.subarray(0, G.n * 9), start * 3); nor.set(G.nr.subarray(0, G.n * 9), start * 3);
      geometry.addGroup(start, G.n * 3, i);
      start += G.n * 3;
    });
    geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
    geometry.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return geometry;
  }
}

// --- gesloten volumes ----------------------------------------------------------------------------------------------------------
// Een volume schrijft zijn driehoeken in X en meldt zich bij c.trace (de test toetst per volume of de schil gesloten is).
// Past een volume niet meer onder het plafond, dan gaat het er weer uit (de bouwer zet zijn tellers terug) en is de laag vol.
function vol(c, fn) {
  const X = c.X;
  if (c.full) return;
  const b0 = X.groups[0].n, b1 = X.groups[1].n, t0 = X.triangleCount;
  fn(X);
  if (c.cap && X.triangleCount > c.cap) { X.groups[0].n = b0; X.groups[1].n = b1; X.triangleCount = t0; c.full = true; return; }
  if (!c.trace) return;
  const tris = [];
  X.groups.forEach((g, gi) => { for (let i = gi ? b1 : b0; i < g.n; i++) tris.push(Array.from(g.p.subarray(i * 9, i * 9 + 9))); });
  c.trace.push({ part: c.part, tris });
}
const wp = (e, s, y, d) => [e.ax + e.tx * s + e.nx * d, y, e.ay + e.ty * s + e.ny * d];
// een dichte balk tegen een gevelrand: s langs de rand, d naar buiten, y omhoog
function ebox(c, e, s0, s1, y0, y1, d0, d1, color, group = G_DETAIL) {
  if (s1 - s0 < 1e-3 || y1 - y0 < 1e-3 || d1 - d0 < 1e-3) return;
  vol(c, (X) => boxQuads(X, e, s0, s1, y0, y1, d0, d1, color, group));
}
// de zes zijden van een balk in een randframe, met hergebruikte hoekpunten (de bouwer kopieert ze): geen rijen per hoek
const BK = [0, 1, 2, 3, 4, 5, 6, 7].map(() => [0, 0, 0]), BN = [0, 1, 2, 3, 4, 5].map(() => [0, 0, 0]);
function boxQuads(X, e, s0, s1, y0, y1, d0, d1, color, group) {
  // hoek k: bit 0 = s1, bit 1 = y1, bit 2 = d1
  for (let k = 0; k < 8; k++) {
    const s = k & 1 ? s1 : s0, d = k & 4 ? d1 : d0, P = BK[k];
    P[0] = e.ax + e.tx * s + e.nx * d; P[1] = k & 2 ? y1 : y0; P[2] = e.ay + e.ty * s + e.ny * d;
  }
  const N = BN;
  N[0][0] = e.nx; N[0][2] = e.ny; N[1][0] = -e.nx; N[1][2] = -e.ny; N[2][1] = 1; N[3][1] = -1; N[4][0] = -e.tx; N[4][2] = -e.ty; N[5][0] = e.tx; N[5][2] = e.ty;
  X.quadOut(BK[4], BK[5], BK[7], BK[6], N[0], color, group);
  X.quadOut(BK[0], BK[1], BK[3], BK[2], N[1], color, group);
  X.quadOut(BK[2], BK[3], BK[7], BK[6], N[2], color, group);
  X.quadOut(BK[0], BK[1], BK[5], BK[4], N[3], color, group);
  X.quadOut(BK[0], BK[4], BK[6], BK[2], N[4], color, group);
  X.quadOut(BK[1], BK[5], BK[7], BK[3], N[5], color, group);
}
// een dicht driehoekig prisma tegen de gevel (fronton, topgevel): basis s0..s1 op hoogte y, top op y + h, diepte d0..d1
function eprism(c, e, s0, s1, y, h, d0, d1, color) {
  if (s1 - s0 < 0.05 || h < 0.05 || d1 - d0 < 1e-3) return;
  const sm = (s0 + s1) / 2;
  vol(c, (X) => {
    const n = [e.nx, 0, e.ny];
    X.triOut(wp(e, s0, y, d1), wp(e, s1, y, d1), wp(e, sm, y + h, d1), n, color, G_DETAIL);
    X.triOut(wp(e, s0, y, d0), wp(e, s1, y, d0), wp(e, sm, y + h, d0), [-n[0], 0, -n[2]], color, G_DETAIL);
    X.quadOut(wp(e, s0, y, d0), wp(e, s1, y, d0), wp(e, s1, y, d1), wp(e, s0, y, d1), [0, -1, 0], color, G_DETAIL);
    const L = [-e.tx * h, (sm - s0), -e.ty * h], R = [e.tx * h, (s1 - sm), e.ty * h];
    X.quadOut(wp(e, s0, y, d0), wp(e, s0, y, d1), wp(e, sm, y + h, d1), wp(e, sm, y + h, d0), L, color, G_DETAIL);
    X.quadOut(wp(e, s1, y, d0), wp(e, s1, y, d1), wp(e, sm, y + h, d1), wp(e, sm, y + h, d0), R, color, G_DETAIL);
  });
}
// een dichte balk vrij in de wereld: midden (x, z), as u = (ux, uz), halve maten hu, hv, van y0 tot y1
function obox(c, x, z, ux, uz, hu, hv, y0, y1, color, group = G_DETAIL) {
  const vx = -uz, vz = ux;
  const P = (a, b, y) => [x + ux * a + vx * b, y, z + uz * a + vz * b];
  vol(c, (X) => {
    X.quadOut(P(-hu, -hv, y0), P(hu, -hv, y0), P(hu, -hv, y1), P(-hu, -hv, y1), [-vx, 0, -vz], color, group);
    X.quadOut(P(-hu, hv, y0), P(hu, hv, y0), P(hu, hv, y1), P(-hu, hv, y1), [vx, 0, vz], color, group);
    X.quadOut(P(-hu, -hv, y0), P(-hu, hv, y0), P(-hu, hv, y1), P(-hu, -hv, y1), [-ux, 0, -uz], color, group);
    X.quadOut(P(hu, -hv, y0), P(hu, hv, y0), P(hu, hv, y1), P(hu, -hv, y1), [ux, 0, uz], color, group);
    X.quadOut(P(-hu, -hv, y1), P(hu, -hv, y1), P(hu, hv, y1), P(-hu, hv, y1), [0, 1, 0], color, group);
    X.quadOut(P(-hu, -hv, y0), P(hu, -hv, y0), P(hu, hv, y0), P(-hu, hv, y0), [0, -1, 0], color, group);
  });
}
// een dichte balk in het dakframe R van roofwings/models3d (a langs de nok, c dwars erop), van a0..a1, c0..c1 en y0..y1
function rbox(c, R, a0, a1, c0, c1, y0, y1, color, group = G_DETAIL) {
  if (a1 - a0 < 1e-3 || c1 - c0 < 1e-3 || y1 - y0 < 1e-3) return;
  vol(c, (X) => {
    const P = (a, cc, y) => R.P(a, cc, y), A = R.A, C = R.C;
    X.quadOut(P(a0, c1, y0), P(a1, c1, y0), P(a1, c1, y1), P(a0, c1, y1), C, color, group);
    X.quadOut(P(a0, c0, y0), P(a1, c0, y0), P(a1, c0, y1), P(a0, c0, y1), [-C[0], 0, -C[2]], color, group);
    X.quadOut(P(a0, c0, y1), P(a1, c0, y1), P(a1, c1, y1), P(a0, c1, y1), [0, 1, 0], color, group);
    X.quadOut(P(a0, c0, y0), P(a1, c0, y0), P(a1, c1, y0), P(a0, c1, y0), [0, -1, 0], color, group);
    X.quadOut(P(a1, c0, y0), P(a1, c1, y0), P(a1, c1, y1), P(a1, c0, y1), A, color, group);
    X.quadOut(P(a0, c0, y0), P(a0, c1, y0), P(a0, c1, y1), P(a0, c0, y1), [-A[0], 0, -A[2]], color, group);
  });
}
// een dichte afgeknotte kegel of cilinder (n zijden), met top r1 = 0 een piramide
function frus(c, x, z, r0, r1, y0, y1, n, color, rot = 0) {
  vol(c, (X) => {
    const p0 = [], p1 = [];
    for (let i = 0; i < n; i++) { const a = rot + (i / n) * Math.PI * 2; p0.push([x + Math.cos(a) * r0, y0, z + Math.sin(a) * r0]); p1.push([x + Math.cos(a) * r1, y1, z + Math.sin(a) * r1]); }
    const C0 = [x, y0, z], C1 = [x, y1, z];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, am = rot + ((i + 0.5) / n) * Math.PI * 2, out = [Math.cos(am), 0.3, Math.sin(am)];
      if (r1 > 1e-4) { X.quadOut(p0[i], p0[j], p1[j], p1[i], out, color, G_DETAIL); X.triOut(C1, p1[i], p1[j], [0, 1, 0], color, G_DETAIL); }
      else X.triOut(p0[i], p0[j], C1, out, color, G_DETAIL);
      X.triOut(C0, p0[i], p0[j], [0, -1, 0], color, G_DETAIL);
    }
  });
}
// een dicht zadeldakje vrij in de wereld (torentje met zadeldak): as u, halve maten, nok op y1
function oprism(c, x, z, ux, uz, hu, hv, y0, y1, color) {
  const vx = -uz, vz = ux;
  const P = (a, b, y) => [x + ux * a + vx * b, y, z + uz * a + vz * b];
  vol(c, (X) => {
    X.triOut(P(-hu, -hv, y0), P(-hu, hv, y0), P(-hu, 0, y1), [-ux, 0, -uz], color, G_DETAIL);
    X.triOut(P(hu, -hv, y0), P(hu, hv, y0), P(hu, 0, y1), [ux, 0, uz], color, G_DETAIL);
    X.quadOut(P(-hu, -hv, y0), P(hu, -hv, y0), P(hu, 0, y1), P(-hu, 0, y1), [-vx, 1, -vz], color, G_DETAIL);
    X.quadOut(P(-hu, hv, y0), P(hu, hv, y0), P(hu, 0, y1), P(-hu, 0, y1), [vx, 1, vz], color, G_DETAIL);
    X.quadOut(P(-hu, -hv, y0), P(hu, -hv, y0), P(hu, hv, y0), P(-hu, hv, y0), [0, -1, 0], color, G_DETAIL);
  });
}

// --- de onderdelen -----------------------------------------------------------------------------------------------------------
// c: { X, spec, t (lijstpand), u, open, edges, main, door, windows, depth (goot), top (nok), floorH, floorCount, roof, flat, wallHex,
//      wallFlat, roofHex, frame, cx, cy, lvl (0, 1, 2), trace, part }
const longOpen = (c, min) => c.open.filter((e) => e.len >= min);
const PARTS = {
  plint(c) {
    const p = c.spec.plint;
    if (!p) return;
    const col = toneOf(p.tone, c), h = Math.min(p.h, c.depth * 0.3);
    for (const e of longOpen(c, 1.2)) ebox(c, e, -p.out, e.len + p.out, 0, h, -0.02, p.out, col);
  },
  kroon(c) {
    const k = c.spec.kroon;
    if (!k) return;
    const col = toneOf(k.tone, c), y1 = c.flat ? c.depth + 0.15 : c.depth - 0.02, y0 = y1 - k.h;
    for (const e of longOpen(c, 1.2)) {
      ebox(c, e, -k.out, e.len + k.out, y0, y1, -0.02, k.out, col);
      // tandlijst: blokjes onder de lijst (alleen dichtbij)
      if (k.tand && c.lvl === 0) {
        const n = Math.floor(e.len / 0.6);
        for (let i = 0; i < n; i++) { const s = (i + 0.5) * (e.len / n); ebox(c, e, s - 0.09, s + 0.09, y0 - 0.16, y0, -0.02, k.out * 0.6, shade(col, 0.92)); }
      }
    }
    // een plat dak: een dakrand (attiek) boven de lijst, zodat het dak niet kaal ophoudt
    if (c.flat && c.lvl === 0) for (const e of longOpen(c, 1.2)) ebox(c, e, -0.05, e.len + 0.05, y1, y1 + 0.35, -0.3, 0.05, shade(col, 0.9));
  },
  lisenen(c) {
    const l = c.spec.lisenen;
    if (!l) return;
    const col = toneOf(l.tone, c), y0 = c.spec.plint ? Math.min(c.spec.plint.h, c.depth * 0.3) : 0, y1 = c.depth - (c.spec.kroon ? c.spec.kroon.h : 0.05);
    if (y1 - y0 < 1.5) return;
    for (const e of longOpen(c, 3)) {
      const n = Math.max(1, Math.floor((e.len - 0.4) / c.bay)), bw = e.len / n;
      for (let i = 0; i <= n; i += l.every) {
        const s = Math.max(l.w / 2, Math.min(e.len - l.w / 2, i * bw));
        ebox(c, e, s - l.w / 2, s + l.w / 2, y0, y1, -0.02, l.out, col);
      }
    }
  },
  banden(c) {
    if (!c.spec.banden) return;
    // per verdieping een band; in een hal (een laag, hoger dan 4,5 m) de naden van de wandpanelen op een derde en twee derde
    const ys = [];
    if (c.floorCount >= 2) for (let f = 1; f < c.floorCount; f++) ys.push(f * c.floorH);
    else if (c.spec.hal && c.depth > 4.5) ys.push(c.depth / 3, (2 * c.depth) / 3);
    if (!ys.length) return;
    const col = isBrick(c.wallHex) ? shade(c.wallHex, 1.35) : shade(c.wallHex, 0.82);
    for (const e of longOpen(c, 2.4)) for (const y of ys) ebox(c, e, -0.06, e.len + 0.06, y - 0.07, y + 0.08, -0.02, 0.07, col);
  },
  // speklagen: lichte banden natuursteen in de baksteen (neorenaissance, 1870-1920), op de lange gevels tussen plint en kroon
  speklagen(c) {
    if (!c.t.speklagen) return;
    const y0 = c.spec.plint ? Math.min(c.spec.plint.h, c.depth * 0.3) + 0.5 : 0.8, y1 = c.depth - (c.spec.kroon ? c.spec.kroon.h : 0.1) - 0.3;
    for (const e of longOpen(c, 3)) for (let y = y0; y < y1; y += 0.75) ebox(c, e, 0, e.len, y, y + 0.14, -0.02, 0.025, STONE);
  },
  // de omlijsting boven en naast de ramen (de dorpel en de roeden tekent de gevelgenerator al)
  omlijsting(c) {
    const kind = c.spec.omlijsting;
    if (!kind) return;
    const col = kind === 'klassiek' ? LIGHT : kind === 'boog' ? (isBrick(c.wallHex) ? shade(c.wallHex, 0.8) : STONE) : shade(c.frame, 0.9);
    let n = 0;
    for (const w of c.windows) {
      const { e, c: s, w: ww, y0, y1 } = w;
      if (kind === 'klassiek') {
        ebox(c, e, s - ww / 2 - 0.16, s + ww / 2 + 0.16, y1 + 0.02, y1 + 0.18, -0.02, 0.1, col);
        ebox(c, e, s - ww / 2 - 0.22, s + ww / 2 + 0.22, y1 + 0.18, y1 + 0.26, -0.02, 0.16, col);
      } else if (kind === 'boog') {
        eprism(c, e, s - ww / 2 - 0.12, s + ww / 2 + 0.12, y1 + 0.02, Math.min(0.5, ww * 0.35), -0.02, 0.08, col);
      } else {
        ebox(c, e, s - ww / 2 - 0.12, s - ww / 2 - 0.02, y0 - 0.02, y1 + 0.1, -0.02, 0.09, col);
        ebox(c, e, s + ww / 2 + 0.02, s + ww / 2 + 0.12, y0 - 0.02, y1 + 0.1, -0.02, 0.09, col);
        ebox(c, e, s - ww / 2 - 0.12, s + ww / 2 + 0.12, y1, y1 + 0.1, -0.02, 0.09, col);
      }
    }
  },
  risaliet(c) {
    const r = c.spec.risaliet, e = c.main;
    if (!r || !e || e.len < 3) return;
    const W = r.w >= 1 ? e.len : Math.max(2.4, Math.min(12, e.len * r.w, e.len - 0.6));
    const sc = c.door ? Math.max(W / 2, Math.min(e.len - W / 2, c.door.c)) : e.len / 2;
    const s0 = sc - W / 2, s1 = sc + W / 2, out = r.out, top = c.depth + (c.flat ? Math.min(r.rise, 2.5) : 0);
    const col = c.wallFlat;
    // het lichaam alleen als het uitsteekt; een hele voorgevel (w = 1) krijgt alleen de bekroning
    if (out >= 0.05) {
      ebox(c, e, s0, s1, 0, top, -0.02, out, col);
      // ramen op het risaliet: een glasvlak per laag (dichtbij en op afstand)
      if (c.lvl < 2) for (let f = 0; f < c.floorCount; f++) {
        if (f === 0 && c.door && Math.abs(c.door.c - sc) < W / 2) continue;
        const gw = Math.min(W * 0.5, 1.8), y0 = f * c.floorH + c.floorH * 0.25, y1 = Math.min(top - 0.3, f * c.floorH + c.floorH * 0.85);
        if (y1 - y0 > 0.5) ebox(c, e, sc - gw / 2, sc + gw / 2, y0, y1, out, out + 0.03, GLASS, G_GLASS);
      }
    }
    const d1 = Math.max(out, 0.1), lift = c.flat ? top : c.depth;
    const ch = c.flat ? 0 : Math.max(0, c.top - c.depth); // onder een schuin dak reikt de bekroning tot de nok
    if (r.crown === 'fronton') eprism(c, e, s0 - 0.1, s1 + 0.1, lift, Math.max(0.8, Math.min(W * 0.22, 3)), -0.02, d1 + 0.1, LIGHT);
    else if (r.crown === 'topgevel') eprism(c, e, s0, s1, lift, Math.max(1.2, Math.min(ch || W * 0.45, W * 0.6, 6)), -0.02, d1, col);
    else if (r.crown === 'trap') {
      const steps = c.lvl === 2 ? 2 : W > 7 ? 5 : 4, H = Math.max(1.6, Math.min(ch || W * 0.6, W * 0.8, 7));
      for (let i = 0; i < steps; i++) {
        const inset = (W / 2) * (i / steps), y0 = lift + (H * i) / steps, y1 = lift + (H * (i + 1)) / steps;
        ebox(c, e, s0 + inset, s1 - inset, y0, y1, -0.02, d1, col);
        if (c.lvl === 0) ebox(c, e, s0 + inset - 0.06, s0 + inset + 0.32, y1, y1 + 0.1, -0.02, d1 + 0.06, STONE), ebox(c, e, s1 - inset - 0.32, s1 - inset + 0.06, y1, y1 + 0.1, -0.02, d1 + 0.06, STONE);
      }
    } else if (r.crown === 'attiek' || r.crown === 'plat') {
      ebox(c, e, s0 - 0.05, s1 + 0.05, lift, lift + 0.6, -0.02, d1 + 0.05, shade(col, 0.95));
      ebox(c, e, s0 - 0.12, s1 + 0.12, lift + 0.6, lift + 0.75, -0.02, d1 + 0.12, STONE);
    }
  },
  entree(c) {
    const en = c.spec.entree, e = c.door ? c.door.e : c.main;
    if (!en || !e) return;
    const sc = c.door ? c.door.c : e.len / 2, dw = c.door ? c.door.w : 1.2, dh = c.door ? c.door.h : 2.2;
    const W = Math.max(dw + 0.8, Math.min(en.w, e.len - 0.4)), hw = W / 2, D = en.d;
    if (hw < 0.5) return;
    if (en.kind === 'portaal') {
      const h = Math.min(c.floorH * 1.15, dh + 1.3);
      for (const sg of [-1, 1]) ebox(c, e, sc + sg * (hw - 0.35) - 0.35, sc + sg * (hw - 0.35) + 0.35, 0, h, -0.02, D, c.wallFlat);
      ebox(c, e, sc - hw, sc + hw, h, h + 0.4, -0.02, D, c.wallFlat);
      eprism(c, e, sc - hw - 0.1, sc + hw + 0.1, h + 0.4, Math.min(1.4, W * 0.3), -0.02, D + 0.1, c.roofHex);
      ebox(c, e, sc - hw - 0.1, sc + hw + 0.1, 0, 0.16, -0.02, D + 0.4, STONE);
    } else if (en.kind === 'trap' || en.kind === 'stoep') {
      const n = en.kind === 'trap' ? 3 : 2;
      for (let i = 0; i < n; i++) ebox(c, e, sc - hw + i * 0.12, sc + hw - i * 0.12, i * 0.16, (i + 1) * 0.16, -0.02, D * (1 - i / n), STONE);
      if (en.kind === 'trap') for (const sg of [-1, 1]) ebox(c, e, sc + sg * hw - 0.15, sc + sg * hw + 0.15, 0, 0.9, -0.02, D, shade(STONE, 0.92));
    } else if (en.kind === 'luifel' || en.kind === 'kap') {
      const y = en.kind === 'kap' ? Math.min(c.floorH * 1.1, 4.2) : Math.min(dh + 0.6, c.floorH - 0.1);
      const col = en.kind === 'kap' ? DARK : shade(DARK, 1.3);
      ebox(c, e, sc - hw, sc + hw, y, y + (en.kind === 'kap' ? 0.45 : 0.16), -0.02, D, col);
      for (const sg of [-1, 1]) ebox(c, e, sc + sg * (hw - 0.2) - 0.08, sc + sg * (hw - 0.2) + 0.08, 0, y, D - 0.35, D - 0.19, METAL);
    } else if (en.kind === 'luik') {
      ebox(c, e, sc - hw, sc + hw, 0.05, Math.min(c.depth - 0.3, 3.2), -0.02, 0.08, shade(0x5b3a24, 1.1));
      const yb = Math.max(c.depth - 0.5, 2.5);
      ebox(c, e, sc - 0.15, sc + 0.15, yb, yb + 0.3, -0.02, 1.1, 0x4a3426); // takelbalk
    }
  },
  kroning(c) {
    const k = c.spec.kroning;
    if (!k) return;
    const room = Math.max(0, c.hmax - c.top); // wat de data boven de nok meet (een toren of spits)
    const base = c.flat ? c.depth : c.top;
    // de plek: voor (midden van de voorgevel, binnen de voetafdruk), hoek (de hoek van de voorgevel), midden (het midden)
    const e = c.main;
    let x = c.cx, z = c.cy, ux = 1, uz = 0;
    if (e) { ux = e.tx; uz = e.ty; }
    const S = Math.max(2.2, Math.min(9, k.size * Math.min(c.w, c.d) * 2));
    if (e && k.pos === 'voor') { const p = wp(e, e.len / 2, 0, -S * 0.6); x = p[0]; z = p[2]; }
    else if (e && k.pos === 'hoek') { const p = wp(e, Math.min(e.len - S * 0.6, S * 0.6), 0, -S * 0.6); x = p[0]; z = p[2]; }
    const hs = S / 2;
    if (k.kind === 'toren') {
      // een echte toren alleen als de 3D BAG iets hoogs boven de nok meet; anders een dakruiter
      if (room >= 4) {
        const shaft = base + room * (k.spits === 'plat' ? 0.92 : 0.6);
        obox(c, x, z, ux, uz, hs, hs, c.flat ? c.depth - 0.5 : c.depth * 0.5, shaft, c.wallFlat);
        if (c.lvl === 0) for (const yy of [shaft - 2.4, base + (shaft - base) * 0.45]) if (yy > base) obox(c, x, z, ux, uz, hs + 0.12, hs + 0.12, yy, yy + 0.25, STONE);
        if (c.lvl < 2) { // galmgaten
          for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const px = x + (ux * a - uz * b) * (hs + 0.01), pz = z + (uz * a + ux * b) * (hs + 0.01);
            obox(c, px, pz, a ? ux : -uz, a ? uz : ux, Math.min(0.5, hs * 0.3), 0.04, shaft - 2.0, shaft - 0.7, DARK);
          }
        }
        const H = c.hmax - shaft;
        if (k.spits === 'naald') frus(c, x, z, hs * 1.15, 0, shaft, shaft + Math.max(1, H), c.lvl === 2 ? 4 : 8, SLATE, Math.PI / 8);
        else if (k.spits === 'zadel') oprism(c, x, z, ux, uz, hs + 0.1, hs + 0.1, shaft, shaft + Math.max(1, H), c.roofHex);
        else obox(c, x, z, ux, uz, hs + 0.15, hs + 0.15, shaft, shaft + Math.max(0.4, Math.min(H, 0.6)), STONE);
        return;
      }
      return PARTS.dakruiter(c, x, z, ux, uz, base);
    }
    if (k.kind === 'dakruiter') return PARTS.dakruiter(c, x, z, ux, uz, base);
    if (k.kind === 'lantaarn' || k.kind === 'koepel') {
      const r = Math.max(1, Math.min(4, S * 0.5));
      if (k.kind === 'lantaarn' && c.flat) {
        obox(c, c.cx, c.cy, ux, uz, r * 1.6, r, c.depth, c.depth + 1.4, GLASS, G_GLASS);
        obox(c, c.cx, c.cy, ux, uz, r * 1.6 + 0.2, r + 0.2, c.depth + 1.4, c.depth + 1.6, METAL);
      } else {
        const b0 = c.flat ? c.depth : c.top - 0.5;
        frus(c, x, z, r * 0.8, r * 0.8, b0, b0 + 1.6, c.lvl === 2 ? 6 : 8, c.wallFlat, Math.PI / 8);
        frus(c, x, z, r * 0.95, 0.15, b0 + 1.6, b0 + 1.6 + r * 1.1, c.lvl === 2 ? 6 : 8, COPPER, Math.PI / 8);
      }
      return;
    }
    if (k.kind === 'schoorsteen') {
      // een fabrieksschoorsteen alleen waar de data hoogte meet; anders een stevige stoomschoorsteen boven het dak
      const H = room >= 5 ? room + (c.top - c.depth) : 3.5;
      const p = e ? wp(e, Math.min(e.len - 1.2, 1.2), 0, -1.2) : [c.cx, 0, c.cy];
      frus(c, p[0], p[2], 0.9, 0.6, c.flat ? c.depth : c.depth + 0.5, (c.flat ? c.depth : c.top) + H, c.lvl === 2 ? 6 : 10, 0x7a3e2c);
      if (c.lvl < 2) frus(c, p[0], p[2], 0.72, 0.72, (c.flat ? c.depth : c.top) + H, (c.flat ? c.depth : c.top) + H + 0.4, 10, DARK);
      return;
    }
    if (k.kind === 'opbouw' && c.flat) {
      const hu = Math.max(1.5, Math.min(8, c.w * k.size)), hv = Math.max(1.5, Math.min(6, c.d * k.size));
      obox(c, x, z, ux, uz, Math.min(hu, c.w * 0.4), Math.min(hv, c.d * 0.4), c.depth, c.depth + 2.6, CONCRETE);
      if (c.lvl === 0) obox(c, x, z, ux, uz, Math.min(hu, c.w * 0.4) + 0.1, Math.min(hv, c.d * 0.4) + 0.1, c.depth + 2.6, c.depth + 2.8, METAL);
      return;
    }
    if (k.kind === 'kap') {
      frus(c, c.cx, c.cy, Math.min(c.w, c.d) * 0.45, Math.min(c.w, c.d) * 0.2, c.top, c.top + 2.5, 8, 0x4a3426);
    }
  },
  // een dakruiter: een klein achtkant torentje op de nok of het platte dak, met een spits
  dakruiter(c, x = c.cx, z = c.cy, ux = 1, uz = 0, base = c.flat ? c.depth : c.top) {
    const r = Math.max(0.6, Math.min(1.4, Math.min(c.w, c.d) * 0.08)), sides = c.lvl === 2 ? 4 : 8;
    const b0 = base - (c.flat ? 0 : 0.6);
    obox(c, x, z, ux, uz, r * 1.1, r * 1.1, b0, b0 + 0.9, shade(c.roofHex, 0.9));
    frus(c, x, z, r, r, b0 + 0.9, b0 + 2.3, sides, LIGHT, Math.PI / 8);
    frus(c, x, z, r * 1.15, 0, b0 + 2.3, b0 + 3.6, sides, LEAD, Math.PI / 8);
  },
  schoorstenen(c) {
    const n = c.spec.schoorstenen;
    if (!n) return;
    const col = isBrick(c.wallHex) ? shade(c.wallHex, 0.95) : 0x8a4a33;
    const rf = c.roof;
    for (let i = 0; i < n; i++) {
      let x, z, y0, y1;
      if (rf && !rf.flat) {
        const a = rf.a0 + (rf.a1 - rf.a0) * (0.18 + 0.64 * (n === 1 ? 0.5 : i / (n - 1)));
        const p = rf.R.P(a, rf.R.cMid + (c.u(20 + i) < 0.5 ? -1 : 1) * Math.min(0.9, rf.R.half * 0.3), 0);
        x = p[0]; z = p[2]; y0 = rf.topY - 1.6; y1 = rf.topY + 0.9;
      } else if (c.main) {
        const p = wp(c.main, c.main.len * (0.2 + 0.6 * (n === 1 ? 0.5 : i / (n - 1))), 0, -1.0);
        x = p[0]; z = p[2]; y0 = c.top - 0.4; y1 = c.top + 1.3;
      } else continue;
      obox(c, x, z, 1, 0, 0.32, 0.45, y0, y1, col);
      if (c.lvl === 0) obox(c, x, z, 1, 0, 0.4, 0.53, y1, y1 + 0.12, STONE);
    }
  },
  // dakkapellen: een kast met een plat loden dak en een raam, op beide dakvlakken van een schuin dak (niet op een plat dak of een hal)
  dakkapellen(c) {
    const rf = c.roof;
    if (!c.t.dakkapel || !rf || rf.flat || rf.H < 2.6) return;
    const R = rf.R, lo = (rf.hip ? rf.r0 : rf.a0) + 1, hi = (rf.hip ? rf.r1 : rf.a1) - 1;
    if (hi - lo < 2) return;
    const n = Math.max(1, Math.min(4, Math.floor((hi - lo) / 4.5))), w = Math.min(1.8, ((hi - lo) / n) * 0.55);
    const yf = rf.baseY + rf.H * 0.38, yb = rf.baseY + rf.H * 0.85, h = Math.min(1.6, yb - yf - 0.15);
    if (h < 0.9 || w < 0.9) return;
    const body = c.t.frameHex !== null ? c.t.frameHex : LIGHT;
    for (const sd of [1, -1]) {
      const cf = R.cMid + sd * R.half * 0.62, cb = R.cMid + sd * R.half * 0.15, c0 = Math.min(cf, cb), c1 = Math.max(cf, cb);
      for (let i = 0; i < n; i++) {
        const a = lo + ((i + 0.5) * (hi - lo)) / n;
        rbox(c, R, a - w / 2, a + w / 2, c0, c1, yf - 0.25, yf + h, body);
        rbox(c, R, a - w / 2 - 0.12, a + w / 2 + 0.12, c0 - 0.12, c1 + 0.12, yf + h, yf + h + 0.12, LEAD);
        const g0 = sd > 0 ? c1 : c0 - 0.04;
        rbox(c, R, a - w / 2 + 0.2, a + w / 2 - 0.2, g0, g0 + 0.04, yf + 0.15, yf + h - 0.15, GLASS, G_GLASS);
      }
    }
  },
  // hoeken: hoekblokken (kwaders) om en om op een oude gevel, een hoekprofiel op een nieuwe
  hoeken(c) {
    const old = (c.t.year && c.t.year < 1940) || c.spec.omlijsting === 'klassiek' || c.spec.omlijsting === 'boog';
    const col = old ? (isBrick(c.wallHex) ? LIGHT : shade(c.wallHex, 0.8)) : METAL;
    const y0 = c.spec.plint ? Math.min(c.spec.plint.h, c.depth * 0.3) : 0.1, y1 = c.depth - (c.spec.kroon ? c.spec.kroon.h : 0.1);
    for (const e of longOpen(c, 2.5)) {
      for (const s of [0, e.len]) {
        const sg = s ? -1 : 1;
        if (!old) { ebox(c, e, Math.min(s, s + sg * 0.22), Math.max(s, s + sg * 0.22), y0, y1, -0.02, 0.06, col); continue; }
        const n = Math.max(2, Math.floor((y1 - y0) / 0.55));
        for (let i = 0; i < n; i += 2) {
          const w = (i / 2) % 2 ? 0.32 : 0.52, ya = y0 + ((y1 - y0) * i) / n, yb = y0 + ((y1 - y0) * (i + 1)) / n;
          ebox(c, e, Math.min(s, s + sg * w), Math.max(s, s + sg * w), ya, yb, -0.02, 0.05, col);
        }
      }
    }
  },
  // regenpijpen op de hoeken en een goot langs elke open rand (een plat dak: alleen de pijpen)
  pijpen(c) {
    const col = c.t.year && c.t.year < 1945 ? 0x6f767b : 0x4a4e52;
    for (const e of longOpen(c, 3)) {
      for (const s of [0.25, e.len - 0.25]) ebox(c, e, s - 0.05, s + 0.05, 0.1, c.depth - 0.1, 0.02, 0.12, col);
      if (!c.flat) ebox(c, e, -0.1, e.len + 0.1, c.depth - 0.18, c.depth - 0.04, 0.02, 0.18, col);
    }
  },
  gevelvlak(c) {
    const g = c.spec.gevelvlak;
    if (!g) return;
    if (g === 'galerij' || g === 'balkon') {
      const e = g === 'galerij' ? longOpen(c, 6).sort((p, q) => q.len - p.len)[0] : c.main;
      if (!e || e.len < 4 || c.floorCount < 2) return;
      const rail = DARK, slab = 0xb9b4a8;
      for (let f = 1; f < c.floorCount; f++) {
        const y = f * c.floorH;
        if (g === 'galerij') {
          ebox(c, e, 0.2, e.len - 0.2, y - 0.05, y + 0.18, -0.02, 1.7, slab);
          if (c.lvl === 0) ebox(c, e, 0.2, e.len - 0.2, y + 0.18, y + 1.05, 1.62, 1.7, shade(slab, 0.92));
          else ebox(c, e, 0.2, e.len - 0.2, y + 0.18, y + 1.0, 1.6, 1.7, shade(slab, 0.92));
        } else {
          const nb = Math.max(1, Math.floor((e.len - 0.4) / c.bay)), bw = e.len / nb;
          for (let i = f % 2; i < nb; i += 2) {
            const s = (i + 0.5) * bw, hw = Math.min(1.2, bw / 2 - 0.1);
            if (hw < 0.5) continue;
            ebox(c, e, s - hw, s + hw, y - 0.02, y + 0.16, -0.02, 1.2, slab);
            if (c.lvl === 0) {
              ebox(c, e, s - hw, s + hw, y + 0.16, y + 1.05, 1.16, 1.2, rail);
              for (const sg of [-1, 1]) ebox(c, e, s + sg * hw - (sg > 0 ? 0.04 : 0), s + sg * hw + (sg > 0 ? 0 : 0.04), y + 0.16, y + 1.05, 0.02, 1.16, rail);
            }
          }
        }
      }
    } else if (g === 'loggia' && c.lvl === 0) {
      for (const w of c.windows) if (w.y0 > c.floorH && Math.floor(w.c / c.bay) % 2 === 0) {
        ebox(c, w.e, w.c - w.w / 2 - 0.35, w.c - w.w / 2 - 0.15, w.y0 - 0.4, w.y1 + 0.3, -0.02, 0.45, LIGHT);
        ebox(c, w.e, w.c + w.w / 2 + 0.15, w.c + w.w / 2 + 0.35, w.y0 - 0.4, w.y1 + 0.3, -0.02, 0.45, LIGHT);
      }
    } else if (g === 'erker') {
      const e = c.main;
      if (!e || e.len < 5) return;
      const cand = c.windows.filter((w) => w.e === e && w.y0 < c.floorH * 2 && w.y0 > c.floorH * 0.2 && w.w >= 0.9 && (!c.door || Math.abs(w.c - c.door.c) > 1.5));
      for (const w of cand.slice(0, 2)) {
        const hw = Math.min(w.w / 2 + 0.3, 1.4), out = 0.65, y0 = Math.max(0.4, w.y0 - 0.45), y1 = w.y1 + 0.25;
        ebox(c, e, w.c - hw, w.c + hw, y0, y1, -0.02, out, c.wallFlat);
        ebox(c, e, w.c - hw - 0.06, w.c + hw + 0.06, y1, y1 + 0.14, -0.02, out + 0.08, LIGHT);
        if (c.lvl === 0) ebox(c, e, w.c - hw + 0.15, w.c + hw - 0.15, w.y0, w.y1, out, out + 0.03, GLASS, G_GLASS);
      }
    } else if (g === 'silo') {
      const e = longOpen(c, 6).sort((p, q) => q.len - p.len)[0];
      if (!e) return;
      const r = Math.max(1.5, Math.min(4, c.d * 0.22)), n = Math.max(1, Math.min(8, Math.floor(e.len / (2 * r + 0.3))));
      for (let i = 0; i < n; i++) {
        const p = wp(e, (i + 0.5) * (e.len / n), 0, -r - 0.1);
        frus(c, p[0], p[2], r, r, 0, c.depth, c.lvl === 2 ? 6 : 12, CONCRETE);
      }
    } else if (g === 'lamellen' && c.lvl === 0) {
      for (const e of longOpen(c, 3)) {
        const n = Math.min(60, Math.floor(e.len / 0.9));
        for (let i = 1; i < n; i++) ebox(c, e, i * (e.len / n) - 0.04, i * (e.len / n) + 0.04, c.floorH * 0.3, c.depth - 0.4, -0.02, 0.35, METAL);
      }
    }
  },
};
// volgorde = prioriteit; de basis tekent het silhouet, de extra laag de rest (geen onderdeel in beide: geen dubbele vlakken)
const BASIS = ['kroning', 'risaliet', 'schoorstenen'];
const ORDER = [
  ['kroning', 1], ['risaliet', 1], ['schoorstenen', 1],
  ['entree', 0], ['gevelvlak', 0], ['kroon', 0], ['plint', 0], ['dakkapellen', 0], ['lisenen', 0], ['banden', 0], ['omlijsting', 0], ['speklagen', 0], ['hoeken', 0], ['pijpen', 0],
];
export const PART_NAMES = ORDER.map(([n]) => n);

// Bouwt een laag van een lijstpand ('basis' of 'extra'). rec: wat buildDetailGeometry vastlegde (ramen, deuren, open randen,
// hoofdgevel, dak); t: top5000For(b); g: { edges, cx, cy, w, d, depth (goot), top (nok), hmax, flat, wallHex, roofHex, frame, ox, oz };
// trace: [] voor de test. Het plafond bewaakt elk volume (vol): wat er niet meer bij past wordt overgeslagen, de onderdelen ervoor
// blijven heel. Geeft { geo, tris, parts, ms, full }.
let TRACE = null;
// de test zet hier een lijst neer: dan meldt elk volume zijn driehoeken (gesloten schil per volume)
export function setTop5000Trace(arr) { TRACE = arr; }
export function buildTop5000(rec, t, g, { layer = 'extra', cap = null, trace = TRACE } = {}) {
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  const done = [];
  const wallFlat = isBrick(g.wallHex) ? shade(g.wallHex, 0.86) : g.wallHex;
  const door = (rec && rec.doors && rec.doors[0]) || null;
  const main = (rec && rec.mainEdge) || null;
  // de ramen van de hoofdgevel eerst: als het plafond bereikt wordt, houdt de straatkant zijn omlijsting
  const windows = rec && rec.windows ? rec.windows.slice().sort((p, q) => (p.e === main ? 0 : 1) - (q.e === main ? 0 : 1)) : [];
  const basis = layer === 'basis';
  const X = scratch(basis ? 1 : 0, g.ox || 0, g.oz || 0);
  const lim = cap !== null ? cap : basis ? Math.round(top5000Quality().basisCap * sizeFactor(g.w, g.d)) : LEVELS[0].max;
  const c = { X, spec: t.spec, t, u: t.u, open: (rec && rec.open) || g.edges.filter((e) => !e.party && e.len >= 1.6), edges: g.edges, main, door, windows,
    floorH: rec ? rec.floorH : g.depth, floorCount: rec ? rec.floorCount : 1, bay: (rec && rec.bay) || t.rhythm.bay, roof: rec && rec.roof,
    depth: g.depth, top: Math.max(g.depth, g.top || g.depth), hmax: Math.max(g.hmax || 0, g.top || 0, g.depth), flat: !!g.flat, cx: g.cx, cy: g.cy, w: g.w, d: g.d,
    wallHex: g.wallHex, wallFlat, roofHex: g.roofHex, frame: g.frame, lvl: 0, trace, part: '', cap: lim, full: false };
  for (const [name, lvl] of ORDER) {
    if (BASIS.includes(name) !== basis) continue;
    const before = X.triangleCount;
    c.part = name; c.lvl = lvl;
    PARTS[name](c);
    if (X.triangleCount > before) done.push(name);
  }
  return { geo: X.triangleCount ? X.build() : null, tris: X.triangleCount, parts: done, full: c.full, ms: typeof performance !== 'undefined' ? performance.now() - t0 : 0 };
}

// Het register van lijstpanden in de wereld voor het nabije detail (top5000near.js): elk gebouwd pand met zijn invoer. Een pand dat
// lang niet meer in de scène hangt, valt eruit.
export const NEAR_REGISTRY = new Set();
export function registerTop5000(entry) { NEAR_REGISTRY.add(entry); }

// voor de documentatie en de galerij
export const TOP5000_TYPES = TYPES;
