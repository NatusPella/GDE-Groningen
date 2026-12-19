// De modellen van de sfeerlaag (v077, docs/SFEER-ONTWERP.md): low-poly, vertexkleuren, één geometrie per soort; oorsprong op de grond (schepen en
// bruggen op de waterlijn), +x is de voorkant. Allemaal klein genoeg om te instancen of per zone samen te voegen (sfeer3d.js). Geen verzonnen
// merk of echt embleem: de sokkel van het Witte Paard draagt alleen een kale plaquette.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GeoBuilder, composeMatrix, tubeGeometry, loftGeometry } from './pixelart3d.js';
import { NEON_TEKSTEN, LOOPBRUG, MUZIEKTENT, RONDVAART, CONCERT } from './sfeerdata.js';

const shade = (hex, f) => {
  const r = Math.min(255, Math.round(((hex >> 16) & 255) * f)), g = Math.min(255, Math.round(((hex >> 8) & 255) * f)), b = Math.min(255, Math.round((hex & 255) * f));
  return (r << 16) | (g << 8) | b;
};
const STEEN = 0x9b968a, STEEN_D = 0x7d7a72, ZWART = 0x2b2f2a, HOUT = 0x8a6a45, WIT = 0xf1efe8;

// --- lichtsnoer ------------------------------------------------------------------------------------------------------------------------

// Een bolletje (octaëder): acht driehoeken, geïnstanced met een kleur per instantie.
export const bolletjeGeometry = () => new THREE.OctahedronGeometry(0.075, 0);

// De doorhangende lijnen van alle snoeren van een zone als één samengevoegde geometrie: per stuk een kruis van twee smalle vlakken (4 driehoeken).
export function snoerGeometry(spans, dikte = 0.018) {
  const pos = [];
  const push = (a, b, c) => pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  for (const s of spans) {
    for (let i = 1; i < s.lijn.length; i++) {
      const p = s.lijn[i - 1], q = s.lijn[i];
      // x en z van de lijn zijn spelwereld-x en -y: in three is dat x en z
      const a = [p.x, p.y, p.z], b = [q.x, q.y, q.z];
      push([a[0], a[1] + dikte, a[2]], [b[0], b[1] + dikte, b[2]], [b[0], b[1] - dikte, b[2]]);
      push([a[0], a[1] + dikte, a[2]], [b[0], b[1] - dikte, b[2]], [a[0], a[1] - dikte, a[2]]);
      const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l * dikte, nz = dx / l * dikte;
      push([a[0] + nx, a[1], a[2] + nz], [b[0] + nx, b[1], b[2] + nz], [b[0] - nx, b[1], b[2] - nz]);
      push([a[0] + nx, a[1], a[2] + nz], [b[0] - nx, b[1], b[2] - nz], [a[0] - nx, a[1], a[2] - nz]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// --- neon ---------------------------------------------------------------------------------------------------------------------------------

export const NEON_ATLAS = { kol: 2, rij: 4, w: 512, h: 512 };
let neonTex = null, haloTex = null, glowTex = null;

// De neonatlas: elke verzonnen tekst als gloeiende letters op zwart (additief gebruikt). Geeft null waar er geen canvas is (tests in Node).
export function neonAtlas() {
  if (neonTex) return neonTex;
  if (typeof document === 'undefined' || !document.createElement) return null;
  const c = document.createElement('canvas');
  c.width = NEON_ATLAS.w; c.height = NEON_ATLAS.h;
  const g = c.getContext && c.getContext('2d');
  if (!g || !g.fillText) return null;
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  const cw = c.width / NEON_ATLAS.kol, ch = c.height / NEON_ATLAS.rij;
  NEON_TEKSTEN.forEach((t, i) => {
    const x = (i % NEON_ATLAS.kol) * cw, y = Math.floor(i / NEON_ATLAS.kol) * ch;
    const hex = '#' + t.kleur.toString(16).padStart(6, '0');
    g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold ${Math.round(ch * 0.58)}px "Arial Rounded MT Bold", Arial, sans-serif`;
    g.shadowColor = hex; g.shadowBlur = ch * 0.22; g.fillStyle = hex;
    g.fillText(t.tekst, x + cw / 2, y + ch / 2 + 2, cw * 0.9);
    g.shadowBlur = ch * 0.08; g.fillStyle = '#fff'; g.globalAlpha = 0.85;
    g.fillText(t.tekst, x + cw / 2, y + ch / 2 + 2, cw * 0.9);
    g.restore();
  });
  neonTex = new THREE.CanvasTexture(c);
  neonTex.colorSpace = THREE.SRGBColorSpace;
  return neonTex;
}

// Een zachte ronde gloed (halo) en een lange verticale gloed (voor de uplight); klein canvas, gedeeld.
function verloop(w, h, teken) {
  if (typeof document === 'undefined' || !document.createElement) return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext && c.getContext('2d');
  if (!g || !g.createRadialGradient) return null;
  teken(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function haloTextuur() {
  return haloTex || (haloTex = verloop(64, 64, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,0.75)'); r.addColorStop(0.35, 'rgba(255,255,255,0.28)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  }));
}
export function uplightTextuur() {
  return glowTex || (glowTex = verloop(32, 128, (g, w, h) => {
    const l = g.createLinearGradient(0, h, 0, 0);
    l.addColorStop(0, 'rgba(255,255,255,0.9)'); l.addColorStop(0.45, 'rgba(255,255,255,0.32)'); l.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = l; g.fillRect(0, 0, w, h);
    const s = g.createLinearGradient(0, 0, w, 0);
    s.addColorStop(0, 'rgba(0,0,0,0.85)'); s.addColorStop(0.5, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,0.85)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = s; g.fillRect(0, 0, w, h);
  }));
}

// Alle neonborden van een zone als één geometrie (vlak met atlas-UV) en een tweede met de halo's. Het vlak staat in de gevel:
// n = uitwaartse normaal (kaart-hoek a), breed x hoog.
export function neonGeometrie(items) {
  const pos = [], uv = [], col = [], hpos = [], huv = [], hcol = [];
  const kolW = 1 / NEON_ATLAS.kol, rijH = 1 / NEON_ATLAS.rij;
  for (const it of items) {
    const nx = Math.cos(it.a), nz = Math.sin(it.a), tx = -nz, tz = nx, w = it.breed / 2, h = 0.21;
    const k = it.tekst % NEON_ATLAS.kol, r = Math.floor(it.tekst / NEON_ATLAS.kol);
    const u0 = k * kolW, u1 = u0 + kolW, v1 = 1 - r * rijH, v0 = v1 - rijH;
    const c = new THREE.Color(it.kleur).convertSRGBToLinear();
    // het neonvlak zelf: lokale volgorde A,B,C,A,C,D met de UV van hierboven; het halovlak is groter en gebruikt de halotextuur (0..1)
    const A = [it.x - tx * w, it.h - h, it.y - tz * w], B = [it.x + tx * w, A[1], it.y + tz * w], Cc = [B[0], it.h + h, B[2]], Dd = [A[0], Cc[1], A[2]];
    for (const [p, u, v] of [[A, u0, v0], [B, u1, v0], [Cc, u1, v1], [A, u0, v0], [Cc, u1, v1], [Dd, u0, v1]]) { pos.push(p[0] + nx * 0.03, p[1], p[2] + nz * 0.03); uv.push(u, v); col.push(c.r, c.g, c.b); }
    const hw = w * 1.7, hh = h * 3.4;
    const HA = [it.x - tx * hw, it.h - hh, it.y - tz * hw], HB = [it.x + tx * hw, HA[1], it.y + tz * hw], HC = [HB[0], it.h + hh, HB[2]], HD = [HA[0], HC[1], HA[2]];
    for (const [p, u, v] of [[HA, 0, 0], [HB, 1, 0], [HC, 1, 1], [HA, 0, 0], [HC, 1, 1], [HD, 0, 1]]) { hpos.push(p[0] + nx * 0.06, p[1], p[2] + nz * 0.06); huv.push(u, v); hcol.push(c.r * 0.55, c.g * 0.55, c.b * 0.55); }
  }
  const mk = (p, u, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g; };
  return { bord: mk(pos, uv, col), halo: mk(hpos, huv, hcol) };
}

// --- verlichte torens --------------------------------------------------------------------------------------------------------------------

// Per toren n lichtvlakken (kruisen van twee verticale stroken) rond de voet, hoog tot h: de uplight. Additief met de verticale gloedtextuur.
export function uplightGeometrie(torens) {
  const pos = [], uv = [];
  for (const t of torens) {
    for (let i = 0; i < t.n; i++) {
      const a = (i / t.n) * Math.PI * 2 + 0.3, cx = t.x + Math.cos(a) * (t.r + 1.4), cz = t.y + Math.sin(a) * (t.r + 1.4);
      const hh = t.h * (0.72 + 0.28 * ((i * 7919) % 5) / 4), w = Math.max(1.8, t.r * 0.55);
      // twee loodrechte stroken: een radiaal vlak en een tangentieel vlak, zodat de gloed van elke kant te zien is
      for (const rot of [0, Math.PI / 2]) {
        const dx = Math.cos(a + rot) * w, dz = Math.sin(a + rot) * w;
        const A = [cx - dx, 0.2, cz - dz], B = [cx + dx, 0.2, cz + dz], C = [cx + dx * 0.55, hh, cz + dz * 0.55], D = [cx - dx * 0.55, hh, cz - dz * 0.55];
        for (const [p, u, v] of [[A, 0, 0], [B, 1, 0], [C, 1, 1], [A, 0, 0], [C, 1, 1], [D, 0, 1]]) { pos.push(...p); uv.push(u, v); }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

// --- het Witte Paard (Ome Loeks) -----------------------------------------------------------------------------------------------------

// Een grazend wit paard met een veulen op een sokkel. Voorkant +x. Paard: romp als langgerekte bol, vier poten (tube met hoef), een lage hals en kop
// (grazend), manen en staart; het veulen kleiner en met lange poten. Sokkel van steen met een plaquette zonder tekst.
export function witteHaardGeometrie() {
  const B = new GeoBuilder(1);
  // sokkel: breed voetstuk, middenstuk, deklaag
  B.box(0, 0.25, 0, 5.4, 0.5, 3.2, STEEN_D);
  B.box(0, 0.75, 0, 4.8, 0.5, 2.7, STEEN);
  B.box(0, 1.1, 0, 5.0, 0.2, 2.9, shade(STEEN, 1.08));
  B.box(2.41, 0.8, 0, 0.06, 0.34, 1.2, 0x5b5f60); // plaquette (kaal)
  const Y = 1.2;
  const paard = (sx, ox, oz, schaal, kleur, veulen) => {
    const m = (x, y, z, rx = 0, ry = 0, rz = 0, a = 1, b = 1, c = 1) => composeMatrix(ox + x * schaal, Y + y * schaal, oz + z * schaal, rx, ry, rz, a * schaal, b * schaal, c * schaal);
    const lang = veulen ? 0.78 : 1.0;
    B.geo(new THREE.IcosahedronGeometry(0.5, 1), m(0, 1.28, 0, 0, 0, 0, 1.55 * lang, 0.95, 0.88), kleur);                       // romp
    B.geo(new THREE.IcosahedronGeometry(0.5, 1), m(-0.62 * lang, 1.36, 0, 0, 0, 0, 0.8, 0.95, 0.9), shade(kleur, 0.97));          // achterhand
    // hals: omlaag naar het gras, kop grazend
    B.geo(tubeGeometry([ox + 0.62 * schaal * lang, Y + 1.45 * schaal, oz], [ox + 1.25 * schaal * lang, Y + 0.7 * schaal, oz], 0.19 * schaal, 0.13 * schaal, 6), null, kleur);
    B.geo(new THREE.IcosahedronGeometry(0.5, 1), m(1.45 * lang, 0.42, 0, 0, 0, -0.6, 0.62, 0.3, 0.26), kleur);                   // kop
    B.geo(new THREE.ConeGeometry(0.05 * schaal, 0.14 * schaal, 4), m(1.28 * lang, 0.62, 0.07, 0, 0, 0), shade(kleur, 0.9));    // oor
    B.geo(new THREE.ConeGeometry(0.05 * schaal, 0.14 * schaal, 4), m(1.28 * lang, 0.62, -0.07, 0, 0, 0), shade(kleur, 0.9));
    B.geo(tubeGeometry([ox + 0.7 * schaal * lang, Y + 1.5 * schaal, oz], [ox + 1.15 * schaal * lang, Y + 0.85 * schaal, oz], 0.045 * schaal, 0.04 * schaal, 4), null, 0xcfc8b8); // manen
    B.geo(tubeGeometry([ox - 0.88 * schaal * lang, Y + 1.35 * schaal, oz], [ox - 1.05 * schaal * lang, Y + 0.45 * schaal, oz + 0.05 * schaal], 0.07 * schaal, 0.03 * schaal, 5), null, 0xcfc8b8); // staart
    const poot = veulen ? 1.05 : 0.9;
    for (const [px, pz, knik] of [[0.52 * lang, 0.2, 0.22], [0.52 * lang, -0.2, -0.05], [-0.62 * lang, 0.2, -0.1], [-0.62 * lang, -0.2, 0.15]]) {
      const top = [ox + px * schaal, Y + 1.0 * schaal, oz + pz * schaal], knie = [ox + (px + knik * 0.5) * schaal, Y + 0.5 * schaal * poot, oz + pz * schaal];
      B.geo(tubeGeometry(top, knie, 0.09 * schaal, 0.06 * schaal, 5), null, kleur);
      B.geo(tubeGeometry(knie, [ox + (px + knik) * schaal, Y + 0.05 * schaal, oz + pz * schaal], 0.055 * schaal, 0.045 * schaal, 5), null, kleur);
      B.box(ox + (px + knik) * schaal + 0.02, Y + 0.03 * schaal, oz + pz * schaal, 0.12 * schaal, 0.07 * schaal, 0.1 * schaal, 0x3d3a34);          // hoef
    }
  };
  paard(1, -0.9, 0.2, 1.0, WIT, false);
  paard(1, 1.3, -0.65, 0.58, 0xf6f4ee, true);
  return B.build();
}

// --- fietsenstalling ---------------------------------------------------------------------------------------------------------------------

// Een lage fiets voor het dichte rek (~130 driehoeken): twee wielen (achtkant), frame, stuur, zadel, bagagedrager. Voorkant +x, oorsprong op de grond.
export function stallingFiets(kleur) {
  const B = new GeoBuilder(1);
  for (const x of [0.52, -0.52]) {
    B.geo(new THREE.TorusGeometry(0.31, 0.022, 3, 9), composeMatrix(x, 0.33, 0), ZWART);
    B.geo(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 4), composeMatrix(x, 0.33, 0, Math.PI / 2, 0, 0), 0x6b6e70);
  }
  const f = kleur;
  B.geo(tubeGeometry([-0.52, 0.33, 0], [0, 0.3, 0], 0.016, 0.016, 3), null, f);
  B.geo(tubeGeometry([0, 0.3, 0], [-0.2, 0.86, 0], 0.017, 0.017, 3), null, f);
  B.geo(tubeGeometry([-0.2, 0.84, 0], [0.34, 0.9, 0], 0.016, 0.016, 3), null, f);
  B.geo(tubeGeometry([0, 0.3, 0], [0.34, 0.9, 0], 0.016, 0.016, 3), null, shade(f, 0.85));
  B.geo(tubeGeometry([0.34, 0.9, 0], [0.52, 0.33, 0], 0.016, 0.016, 3), null, f);
  B.box(0.38, 1.0, 0, 0.05, 0.03, 0.54, 0x2b2f2a);
  B.box(-0.2, 0.9, 0, 0.24, 0.06, 0.15, 0x2a2a2c);
  B.box(-0.6, 0.78, 0, 0.3, 0.025, 0.18, 0x4a4e52);
  B.box(0.62, 1.02, 0, 0.08, 0.08, 0.1, 0xe7dfb4); // lampje
  return B.build();
}

// --- lichtmast ----------------------------------------------------------------------------------------------------------------------------

// De kop van een hoge lichtmast: een staaf met vier schijnwerperplaten; de mast zelf komt uit propGeometry('lichtmast'). De platen zijn aparte
// geometrie die 's nachts gloeit (de bolletjesmesh toont ze). Hier alleen de hoge paal en de kop als een geometrie.
export function hogeMast(hoogte = 11) {
  const B = new GeoBuilder(1);
  B.geo(new THREE.CylinderGeometry(0.34, 0.4, 0.6, 8), composeMatrix(0, 0.3, 0), 0x6b6e70);
  B.geo(new THREE.CylinderGeometry(0.1, 0.19, hoogte, 8), composeMatrix(0, hoogte / 2 + 0.6, 0), 0x8d9296);
  B.geo(new THREE.CylinderGeometry(0.24, 0.12, 0.45, 8), composeMatrix(0, hoogte + 0.7, 0), 0x55595e);
  B.box(0, hoogte + 1.05, 0, 0.36, 0.1, 2.1, 0x2b2f2a); // dwarsbalk
  for (const z of [-0.8, -0.27, 0.27, 0.8]) B.box(0.1, hoogte + 0.8, z, 0.36, 0.26, 0.38, 0x3b3f42); // schijnwerperbehuizing, kijkt naar +x
  for (const [k, z] of [-0.8, -0.27, 0.27, 0.8].entries()) B.box(0.3, hoogte + 0.8, z, 0.02, 0.2, 0.3, 0xfff1c8, 0, 0, 0, 0); // lamp (de gloed is de bolletjesmesh)
  return B.build();
}

// De glaslampen op de masten: vier vlakken per mast, als kleine glowgeometrie (additief); positie en richting via de matrix per mast.
export const mastLampGeometry = () => new THREE.PlaneGeometry(2.4, 0.6).translate(0, 0, 0);

// --- schepen ---------------------------------------------------------------------------------------------------------------------------------

// Drie historische typen: 0 tjalk (bolle, brede romp, één mast met rond zwaard), 1 botter (hoge boeg, schuine mast), 2 klipper (slanke romp met
// langer boegspriet en een tweede kleine mast). Zeilen opgerold langs de giek, tuigage van strakke draden, zwaarden naast de romp. Voorkant +x,
// oorsprong op de waterlijn (de romp steekt er een deel onder uit). len en wid zijn lengte en breedte.
export function schipGeometrie(type, len, wid, rompKleur, zeilKleur, mastF = 1) {
  const B = new GeoBuilder(1);
  const l = len / 2, w = wid / 2;
  const diep = type === 2 ? 0.7 : 1.0;
  const ringen = (type === 2
    ? [{ y: -0.9 * diep, d: l * 0.55, w: w * 0.35 }, { y: -0.2, d: l * 0.88, w: w * 0.85 }, { y: 0.55, d: l, w: w * 0.98 }]
    : [{ y: -1.0 * diep, d: l * 0.62, w: w * 0.42 }, { y: -0.3, d: l * 0.94, w: w * 0.92 }, { y: 0.6, d: l, w: w }]);
  // romp als loft langs de lengteas (d = halve lengte langs x)
  const romp = loftGeometry(ringen.map((r) => ({ y: r.y, d: r.d, w: r.w, front: type === 1 ? 1.06 : 0.92 })), 10, Math.PI / 10);
  B.geo(romp, null, rompKleur);
  B.geo(new THREE.CylinderGeometry(w * 0.98, w * 0.98, l * 1.85, 10, 1, true).rotateZ(Math.PI / 2).scale(1, 0.03, 1).translate(0, 0.62, 0), null, shade(rompKleur, 0.7)); // dekrand
  B.box(0, 0.62, 0, l * 1.86, 0.06, wid * 0.96, HOUT);                                         // dek
  B.box(0, 0.72, w * 0.95, l * 1.8, 0.14, 0.06, shade(rompKleur, 0.8));                          // verschansing links
  B.box(0, 0.72, -w * 0.95, l * 1.8, 0.14, 0.06, shade(rompKleur, 0.8));                         // verschansing rechts
  B.box(0, -0.02, 0, l * 1.7, 0.06, wid * 1.01, 0xe6e1d6);                                       // lichte waterlijnband
  B.box(-l * 0.55, 1.1, 0, l * 0.5, 0.9, wid * 0.55, 0xe6e1d6);                                  // kajuit
  B.box(-l * 0.55, 1.58, 0, l * 0.56, 0.1, wid * 0.62, 0x5a4a38);                                // kajuitdak
  for (const z of [-1, 1]) B.box(-l * 0.55, 1.15, z * wid * 0.28, l * 0.34, 0.3, 0.02, 0x23322c); // raampjes
  // mast, giek, rolzeil, tuigage
  const hoogte = (type === 2 ? 8.2 : 7.0) * mastF, mx = type === 1 ? l * 0.12 : l * 0.1;
  B.geo(tubeGeometry([mx, 0.6, 0], [mx + (type === 1 ? -0.35 : 0), 0.6 + hoogte, 0], 0.11, 0.07, 6), null, HOUT);
  B.geo(tubeGeometry([mx - 0.1, 1.9, 0], [mx - l * 0.8, 2.3, 0], 0.07, 0.05, 5), null, HOUT);   // giek achterover
  B.geo(new THREE.CylinderGeometry(0.2, 0.2, l * 0.7, 8).rotateZ(Math.PI / 2).translate(mx - l * 0.42, 2.45, 0), null, zeilKleur); // zeil opgerold langs de giek
  B.geo(tubeGeometry([mx, 0.6 + hoogte, 0], [l * 0.96, 1.0, 0], 0.014, 0.014, 3), null, 0x25231f); // voorstag
  B.geo(tubeGeometry([mx, 0.6 + hoogte, 0], [-l * 0.92, 1.1, 0], 0.014, 0.014, 3), null, 0x25231f); // achterstag
  for (const z of [-1, 1]) B.geo(tubeGeometry([mx, 0.6 + hoogte * 0.9, 0], [mx + 0.2, 0.65, z * w * 0.95], 0.012, 0.012, 3), null, 0x25231f); // want
  B.geo(tubeGeometry([l * 0.94, 0.7, 0], [l * (type === 2 ? 1.5 : 1.2), 1.5, 0], 0.07, 0.05, 5), null, HOUT);                    // boegspriet
  if (type === 2) {
    const m2 = -l * 0.5;
    B.geo(tubeGeometry([m2, 0.6, 0], [m2, 5.2, 0], 0.08, 0.05, 5), null, HOUT);
    B.geo(new THREE.CylinderGeometry(0.15, 0.15, l * 0.4, 8).rotateZ(Math.PI / 2).translate(m2 - l * 0.2, 2.5, 0), null, zeilKleur);
    B.geo(tubeGeometry([m2, 5.2, 0], [mx, 0.6 + hoogte, 0], 0.012, 0.012, 3), null, 0x25231f);
  }
  // zwaarden (lee-zwaarden): ronde planken tegen de romp
  for (const z of [-1, 1]) B.box(l * 0.1, 0.3, z * (w + 0.12), l * 0.3, 0.9, 0.06, shade(rompKleur, 1.2), 0, 0, 0, z * 0.1);
  // roer en helmstok
  B.box(-l * 0.97, 0.15, 0, 0.12, 1.5, 0.4, shade(rompKleur, 0.8));
  B.geo(tubeGeometry([-l * 0.97, 0.9, 0], [-l * 0.78, 1.0, 0], 0.04, 0.04, 4), null, HOUT);
  // een lantaarn aan de mast en een anker aan de boeg
  B.geo(new THREE.CylinderGeometry(0.1, 0.1, 0.22, 6), composeMatrix(mx, 3.0, 0.2), 0xd9b26a);
  B.box(l * 0.9, 0.55, w * 0.7, 0.3, 0.3, 0.1, 0x2b2f2a);
  return B.build();
}

// --- rondvaartboot en kielzog -------------------------------------------------------------------------------------------------------------

// Een open rondvaartboot met een lichtgrijs glazen dak (T-top), een lange romp en een kleurband. Oorsprong op de waterlijn, +x voorkant.
export function rondvaartGeometrie() {
  const l = RONDVAART.lengte / 2, w = RONDVAART.breedte / 2;
  const B = new GeoBuilder(1);
  B.geo(loftGeometry([{ y: -0.7, d: l * 0.7, w: w * 0.55 }, { y: -0.1, d: l * 0.96, w: w * 0.95 }, { y: 0.6, d: l, w }], 10, Math.PI / 10), null, RONDVAART.kleur);
  B.box(0, 0.35, 0, l * 1.95, 0.16, w * 2.02, RONDVAART.streep);                       // kleurband
  B.box(0, 0.63, 0, l * 1.9, 0.05, w * 1.9, 0x6b6e70);                                  // dek
  B.box(0, 0.3, 0, l * 1.7, 0.3, w * 1.6, 0x3a2c1e);                                    // binnenbak (bankjes)
  for (const x of [-4, -2, 0, 2, 4]) B.box(x, 0.85, 0, 0.5, 0.3, w * 1.45, 0x4a3524);  // banken
  B.box(0, 2.2, 0, l * 1.6, 0.08, w * 1.9, 0xdfe6e8);                                   // dak
  for (const [x, z] of [[-l * 0.8, -w * 0.9], [-l * 0.8, w * 0.9], [l * 0.6, -w * 0.9], [l * 0.6, w * 0.9], [0, -w * 0.9], [0, w * 0.9]]) B.geo(tubeGeometry([x, 0.65, z], [x, 2.2, z], 0.04, 0.04, 4), null, 0xb9bdbb); // dakstijlen
  B.box(l * 0.78, 1.25, 0, 0.9, 0.9, 0.9, 0xe6e1d6);                                    // stuurhut
  B.box(l * 0.78, 1.7, 0, 1.0, 0.07, 1.0, 0x23428a);
  B.box(-l * 0.97, 0.6, 0, 0.3, 0.5, 0.5, 0x2b2f2a);                                    // motor
  return B.build();
}

let kielzogTex = null;
// De schuimsleep: een scrollende, uitwaaierende lint-textuur achter de boot. Het lint is een lange waaier (4 stroken); de textuur is herhalend ruis
// die langs de boot schuift (texture.offset), dus één mesh en één materiaal. Null waar er geen canvas is.
export function kielzogTextuur() {
  if (kielzogTex) return kielzogTex;
  if (typeof document === 'undefined' || !document.createElement) return null;
  const c = document.createElement('canvas'); c.width = 128; c.height = 32;
  const g = c.getContext && c.getContext('2d');
  if (!g || !g.fillRect) return null;
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 32);
  let s = 12345;
  const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < 180; i++) { const x = r() * 128, y = r() * 32, a = 0.2 + r() * 0.5; g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.arc(x, y, 0.8 + r() * 2.2, 0, Math.PI * 2); g.fill(); }
  kielzogTex = new THREE.CanvasTexture(c);
  kielzogTex.wrapS = kielzogTex.wrapT = THREE.RepeatWrapping;
  kielzogTex.colorSpace = THREE.SRGBColorSpace;
  return kielzogTex;
}

// Het lint van het kielzog: begint bij de achtersteven (x = 0), loopt lengte m naar -x en waaiert uit tot breedte; UV: u langs de lengte (herhaald).
export function kielzogGeometrie(lengte = 16, breedte = 5.5) {
  const pos = [], uv = [], N = 6;
  for (let i = 0; i < N; i++) {
    const a = i / N, b = (i + 1) / N, wa = (0.5 + a * breedte) / 2, wb = (0.5 + b * breedte) / 2;
    const A = [-a * lengte, 0, -wa], B = [-b * lengte, 0, -wb], C = [-b * lengte, 0, wb], D = [-a * lengte, 0, wa];
    for (const [p, u, v] of [[A, a * 3, 0], [B, b * 3, 0], [C, b * 3, 1], [A, a * 3, 0], [C, b * 3, 1], [D, a * 3, 1]]) { pos.push(...p); uv.push(u, v); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

// --- de blauwe loopbrug ---------------------------------------------------------------------------------------------------------------------

// Een blauw dek vlak boven de bestaande brug, leuningen met stijlen en een rood-wit gestreepte paal met tuien naar het dek. x is de langsrichting,
// y = 0 is het wegdek van de brug; het dek is een dun vlak erboven (de brug blijft begaanbaar, er is geen eigen botsvorm).
export function loopbrugGeometrie(lengte, eind = 1, zij = 1) {
  const B = new GeoBuilder(1);
  const l = lengte, br = LOOPBRUG.breedte, blauw = LOOPBRUG.kleur, d = LOOPBRUG.dek;
  B.box(0, d / 2 + 0.012, 0, l, d, br, blauw);
  for (const z of [-1, 1]) {
    B.box(0, 1.1, z * (br / 2 - 0.04), l, 0.07, 0.07, shade(blauw, 1.35));
    B.box(0, 0.62, z * (br / 2 - 0.04), l, 0.04, 0.04, shade(blauw, 1.1));
    for (let x = -l / 2 + 0.4; x <= l / 2; x += 1.5) B.box(x, 0.58, z * (br / 2 - 0.04), 0.06, 1.1, 0.06, shade(blauw, 0.9));
  }
  // de paal: afwisselend rood en wit, op een voet aan één kant van het dek
  const px = eind * (l / 2 + 1.2), pz = zij * (br / 2 + 1.0), ph = LOOPBRUG.paalHoogte, bands = 12;
  B.geo(new THREE.CylinderGeometry(0.5, 0.6, 0.5, 8), composeMatrix(px, 0.25, pz), STEEN);
  for (let i = 0; i < bands; i++) B.geo(new THREE.CylinderGeometry(0.22 - (i + 1) * 0.007, 0.22 - i * 0.007, ph / bands, 8), composeMatrix(px, 0.5 + (i + 0.5) * (ph / bands), pz), i % 2 ? 0xc3322b : 0xf1efe8);
  B.geo(new THREE.ConeGeometry(0.16, 0.7, 8), composeMatrix(px, 0.5 + ph + 0.35, pz), 0xc3322b);
  for (const x of [3, 6, 9.5, 13].map((d) => eind * (l / 2 - d))) for (const z of [-1, 1]) B.geo(tubeGeometry([px, 0.5 + ph * 0.93, pz], [x, 1.1, z * (br / 2 - 0.04)], 0.016, 0.016, 3), null, 0xd8d4cc); // tuien
  return B.build();
}

// --- de muziektent -------------------------------------------------------------------------------------------------------------------------------

// Een achthoekige gloriette: stenen voet met trap, acht dunne zuilen, een leuning, een puntdak met windvaan. Oorsprong op de grond in het midden.
export function muziektentGeometrie() {
  const B = new GeoBuilder(1);
  const R = MUZIEKTENT.straal, H = MUZIEKTENT.hoogte, N = 8;
  B.geo(new THREE.CylinderGeometry(R + 0.6, R + 0.8, 0.45, N), composeMatrix(0, 0.22, 0, 0, Math.PI / N, 0), STEEN_D);
  B.geo(new THREE.CylinderGeometry(R + 0.35, R + 0.35, 0.18, N), composeMatrix(0, 0.54, 0, 0, Math.PI / N, 0), STEEN);
  for (let i = 0; i < 3; i++) B.box(R + 1.2 + (2 - i) * 0.4, 0.15 + i * 0.15, 0, 0.5, 0.3 - i * 0.0, 2.2, shade(STEEN, 1.05 - i * 0.04)); // trap
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, x = Math.cos(a) * (R - 0.2), z = Math.sin(a) * (R - 0.2);
    B.geo(new THREE.CylinderGeometry(0.1, 0.12, H - 1.6, 6), composeMatrix(x, 0.63 + (H - 1.6) / 2, z), 0xe7e3d6);
    B.geo(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 6), composeMatrix(x, 0.63 + 0.06, z), STEEN);
    const a2 = ((i + 1) / N) * Math.PI * 2, x2 = Math.cos(a2) * (R - 0.2), z2 = Math.sin(a2) * (R - 0.2);
    if (i !== 0) { // de opening bij de trap blijft vrij
      B.geo(tubeGeometry([x, 1.55, z], [x2, 1.55, z2], 0.04, 0.04, 4), null, 0x2b2f2a);
      B.geo(tubeGeometry([x, 1.0, z], [x2, 1.0, z2], 0.03, 0.03, 4), null, 0x2b2f2a);
    }
    B.geo(tubeGeometry([x, H - 1.0, z], [x2, H - 1.0, z2], 0.05, 0.05, 4), null, 0xd8d4cc); // dakrand
  }
  B.geo(new THREE.CylinderGeometry(R + 0.55, R + 0.55, 0.3, N), composeMatrix(0, H - 0.85, 0, 0, Math.PI / N, 0), 0x4b6f5a);  // dakrand koper
  B.geo(new THREE.ConeGeometry(R + 0.7, 1.9, N), composeMatrix(0, H + 0.25, 0, 0, Math.PI / N, 0), 0x3f6a58);                   // dak
  B.geo(tubeGeometry([0, H + 1.2, 0], [0, H + 2.5, 0], 0.05, 0.03, 4), null, 0x2b2f2a);                                          // top
  B.geo(new THREE.SphereGeometry(0.16, 6, 4), composeMatrix(0, H + 1.5, 0), 0xd8b25c);
  B.box(0.25, H + 2.35, 0, 0.5, 0.18, 0.02, 0x2b2f2a); // windvaan
  for (let i = 0; i < 4; i++) B.box(0.5 * Math.cos(i), 0.9, 0.5 * Math.sin(i * 1.7), 0.5, 0.44, 0.5, 0x7a4a2a); // notenstandaards/kisten op de vloer
  return B.build();
}

// --- duiven ---------------------------------------------------------------------------------------------------------------------------------------

// Vier standen van een duif (voorkant +x, oorsprong op de grond): 0 staan, 1 lopen (kop vooruit, stap), 2 picken (kop naar de grond), 3 vliegen (vleugels op) en
// 4 vliegen (vleugels neer). ~30 tot 40 driehoeken per stand; kleur via de instantiekleur.
export function duifGeometrie(stand) {
  const B = new GeoBuilder(1);
  const grijs = 0xffffff;
  const kop = stand === 2 ? [0.17, 0.08, 0] : [0.15, 0.3, 0];
  B.geo(new THREE.IcosahedronGeometry(0.5, 0), composeMatrix(0, 0.17, 0, 0, 0, stand === 3 || stand === 4 ? 0 : 0.18, 0.34, 0.22, 0.22), grijs);                        // romp
  B.geo(new THREE.IcosahedronGeometry(0.5, 0), composeMatrix(kop[0], kop[1], 0, 0, 0, 0, 0.12, 0.12, 0.12), shade(grijs, 0.92));                                       // kop
  B.geo(new THREE.ConeGeometry(0.02, 0.06, 3), composeMatrix(kop[0] + 0.08, kop[1] - 0.01, 0, 0, 0, -Math.PI / 2), 0xcfa44a);                                           // snavel
  B.geo(new THREE.ConeGeometry(0.06, 0.2, 3), composeMatrix(-0.2, 0.16, 0, 0, 0, Math.PI / 2 + 0.2), shade(grijs, 0.85));                                              // staart
  if (stand === 3 || stand === 4) {
    const op = stand === 3 ? 0.9 : -0.55;
    for (const z of [-1, 1]) B.geo(new THREE.BoxGeometry(0.1, 0.012, 0.3), composeMatrix(0, 0.2, z * 0.18, z * op, 0, 0), shade(grijs, 0.88));                       // vleugels
  } else {
    for (const z of [-1, 1]) B.geo(new THREE.BoxGeometry(0.28, 0.02, 0.1), composeMatrix(-0.02, 0.2, z * 0.11, 0, 0, 0.1), shade(grijs, 0.88));                         // gevouwen vleugels
    const stap = stand === 1 ? 0.04 : 0;
    for (const z of [-1, 1]) B.geo(tubeGeometry([0.02 + z * stap, 0.12, z * 0.05], [0.02 + z * stap, 0.0, z * 0.05], 0.012, 0.01, 3), null, 0xc9707a);                     // poten
  }
  return B.build();
}

// --- concertlicht -----------------------------------------------------------------------------------------------------------------------------------

// Eén gedeelde open kegel (smal boven, breed onder) met een verloop van alfa in de vertexkleur: de volumetrische lichtkegel van een spot. Additief,
// zonder eigen licht: de kleur komt per instantie. De ruisscroll zit in de textuur van het materiaal (sfeer3d.js).
export function concertKegelGeometrie() {
  const g = new THREE.CylinderGeometry(0.05, CONCERT.straal, CONCERT.hoogte, 10, 1, true).translate(0, -CONCERT.hoogte / 2, 0);
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const t = 1 - (-g.attributes.position.getY(i)) / CONCERT.hoogte; const a = 0.9 * t + 0.05; col[i * 3] = a; col[i * 3 + 1] = a; col[i * 3 + 2] = a; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// Tel de driehoeken van een geometrie (voor de budgettests).
export const driehoeken = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
