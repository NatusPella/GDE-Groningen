// De bouwbibliotheek voor kunstwerken in de openbare ruimte (v077-x-kunst, docs/KUNST-ONTWERP.md): één parametrische bouwer per soort
// (staand, zittend, ruiter, dier, buste, zuil, fontein, abstract, poort, stele, muur, kinetisch) in plaats van een mesh per beeld.
// Een rij uit game/kunstwerken.json (soort, sub, materiaal, h, b, sok, kleuren, opt) is genoeg om het beeld te bouwen; de bouwers geven een
// BufferGeometry met vertexkleuren (GeoBuilder, het bestaande kleurpad: geen nieuw materiaal of shader), oorsprong op het maaiveld in het
// midden van de sokkel, +x is de voorkant (waar je het beeld van voren ziet), de breedte loopt langs z, y is omhoog.
//
// Drie niveaus van detail (LOD): 0 = alles, 1 = grove vorm met minder zijden, 2 = een proxy van een paar blokken (ca. 80 driehoeken).
// De 'hero' beelden (de 15 bekendste, kunstHeroIds) krijgen meer zijden en extra detail op LOD0 (2.000 tot 8.000 driehoeken), LOD1 ca. 400, LOD2 ca. 80.
// Alles is deterministisch (gezaaid op de id): iedere speler van een sessie ziet dezelfde beelden (Samen spelen).
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { GeoBuilder, composeMatrix } from '../pixelart3d.js';
import { MATERIAAL_KLEUR, MUUR_PALET, hash, sokkelHoogte } from './kunstdata.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function rngVan(seed) { let s = hash(seed) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

// Zijden per niveau: [gewoon, hero]
const SEG = { 0: [10, 22], 1: [6, 5], 2: [4, 4] };

// De parameters van een beeld (met standaardwaarden), uit een rij van kunstwerken.json.
export function paramsVan(rij, lod = 0, hero = false) {
  const kl = MATERIAAL_KLEUR[rij.materiaal] || MATERIAAL_KLEUR.steen;
  const hoofd = rij.kleuren ? rij.kleuren[0] : kl[0];
  const acc = rij.kleuren ? rij.kleuren[1] : kl[2];
  const sok = rij.sok != null ? rij.sok : sokkelHoogte(rij.soort, rij.h);
  return {
    soort: rij.soort, sub: rij.sub, h: clamp(rij.h, 0.3, 30), b: clamp(rij.b || rij.h * 0.5, 0.2, 14), sok, opt: rij.opt || {},
    kleur: hoofd, donker: kl[1], licht: kl[2], acc, mat: rij.materiaal, seed: rij.id || rij.naam || 'k', lod, hero, seg: SEG[lod][hero ? 1 : 0], rnd: rngVan(rij.id || rij.naam || 'k'),
  };
}

// --- primitieven ------------------------------------------------------------------------------------------------------------------
const cyl = (B, rt, rb, h, seg, x, y, z, c, rx = 0, ry = 0, rz = 0) => B.geo(new THREE.CylinderGeometry(rt, rb, h, Math.max(3, seg), 1, false), composeMatrix(x, y, z, rx, ry, rz), c);
const sph = (B, r, seg, x, y, z, c, sx = 1, sy = 1, sz = 1, ry = 0) => B.geo(new THREE.SphereGeometry(r, Math.max(4, seg), Math.max(3, Math.round(seg / 2))), composeMatrix(x, y, z, 0, ry, 0, sx, sy, sz), c);
const box = (B, x, y, z, sx, sy, sz, c, rx = 0, ry = 0, rz = 0) => B.box(x, y, z, sx, sy, sz, c, 0, rx, ry, rz);
// een gesloten stang van a naar b
function limb(B, a, b, r0, r1, seg, c) {
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = dir.length() || 0.001;
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const m = new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, new THREE.Vector3(1, 1, 1));
  return B.geo(new THREE.CylinderGeometry(r1, r0, len, Math.max(3, seg), 1, false), m, c);
}
const torus = (B, R, r, seg, arc, x, y, z, c, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => B.geo(new THREE.TorusGeometry(R, r, Math.max(3, Math.round(seg / 2)), Math.max(6, seg * 2), arc), composeMatrix(x, y, z, rx, ry, rz, sx, sy, sz), c);

// --- sokkel met plaquette -----------------------------------------------------------------------------------------------------------
function sokkel(B, P, breed = null) {
  const s = P.sok;
  if (s <= 0.05) return 0;
  const w = breed || clamp(P.b * 0.8, 0.5, 3.2);
  const natuur = [0xa9a392, 0x8f897b, 0xc6bfae];
  if (s < 0.3) { box(B, 0, s / 2, 0, w, s, w, natuur[0]); return s; }
  box(B, 0, 0.06, 0, w * 1.18, 0.12, w * 1.18, natuur[1]);                         // voet
  box(B, 0, s / 2 + 0.03, 0, w, s - 0.18, w, natuur[0]);                            // lijf
  if (P.lod < 2) {
    box(B, 0, s - 0.05, 0, w * 1.1, 0.1, w * 1.1, natuur[2]);                       // kroonlijst
    box(B, w / 2 + 0.012, s * 0.45, 0, 0.03, Math.min(0.32, s * 0.25), Math.min(0.6, w * 0.6), 0xcfa86a); // plaquette (messing)
    if (P.hero && P.lod === 0) for (const sg of [-1, 1]) box(B, 0, s * 0.45, sg * (w / 2 + 0.012), Math.min(0.6, w * 0.6), 0.06, 0.03, natuur[2]);
  }
  return s;
}

// --- mens ---------------------------------------------------------------------------------------------------------------------------
// h = lichaamshoogte van de voeten tot de kruin; y0 = hoogte van de voeten (op de sokkel).
function mens(B, P, o) {
  const { x = 0, z = 0, y0 = 0, h = P.h, vrouw = false, kind = false, armOmhoog = 0, draai = 0, kleur = P.kleur, jas = true, armen = true } = o;
  const seg = P.seg;
  const hk = kind ? 0.22 : 0.17;                  // kop / lichaam
  const H = h, kopR = H * hk * 0.5, poot = H * 0.46, romp = H * (0.86 - 0.46 - hk * 0.4);
  const cs = Math.cos(draai), sn = Math.sin(draai);
  const T = (lx, ly, lz) => [x + lx * cs - lz * sn, y0 + ly, z + lx * sn + lz * cs];
  const rl = H * (kind ? 0.055 : 0.05);
  if (vrouw && jas) {
    const [fx, fy, fz] = T(0, poot * 1.0, 0);
    cyl(B, H * 0.1, H * 0.2, poot * 1.15, seg, fx, fy - poot * 0.35, fz, kleur);                    // rok
  } else {
    limb(B, T(0, poot, -H * 0.07), T(0, 0.02, -H * 0.08), rl * 1.1, rl, seg, kleur);               // benen
    limb(B, T(0, poot, H * 0.07), T(0, 0.02, H * 0.08), rl * 1.1, rl, seg, kleur);
    box(B, ...T(H * 0.03, 0.03, -H * 0.08), H * 0.12, H * 0.04, rl * 2, P.donker); box(B, ...T(H * 0.03, 0.03, H * 0.08), H * 0.12, H * 0.04, rl * 2, P.donker); // schoenen
  }
  const rb = H * (vrouw ? 0.1 : 0.125);
  const [tx, ty, tz] = T(0, poot + romp / 2, 0);
  cyl(B, rb * 1.1, rb * 0.85, romp, seg, tx, ty, tz, kleur);                                       // romp
  const [sx2, sy2, sz2] = T(0, poot + romp, 0);
  box(B, sx2, sy2, sz2, H * 0.09, H * 0.045, H * (vrouw ? 0.24 : 0.3), kleur, 0, -draai, 0);       // schouders
  sph(B, kopR, seg, ...T(0, poot + romp + kopR * 1.4, 0), P.licht, 1, 1.12, 0.92);                // hoofd
  if (P.lod === 0 && P.seg > 12) sph(B, kopR * 1.05, seg, ...T(-kopR * 0.2, poot + romp + kopR * 1.65, 0), kleur, 1, 0.7, 1);    // haar (hero)
  if (armen && P.lod < 2) {
    for (const sgn of [-1, 1]) {
      const hand = armOmhoog && sgn > 0 ? T(H * 0.04, poot + romp + H * 0.28 * armOmhoog, sgn * H * 0.3) : T(H * 0.03, poot * 0.82, sgn * H * 0.2);
      const elleboog = armOmhoog && sgn > 0 ? T(0, poot + romp + H * 0.08, sgn * H * 0.27) : T(0, poot * 0.98, sgn * H * 0.2);
      limb(B, T(0, poot + romp - H * 0.01, sgn * H * (vrouw ? 0.12 : 0.15)), elleboog, rl * 0.85, rl * 0.75, seg, kleur);
      limb(B, elleboog, hand, rl * 0.75, rl * 0.6, seg, kleur);
    }
  }
}

function staand(B, P) {
  const top = sokkel(B, P);
  const { sub, opt } = P;
  const kind = sub === 'kind', vrouw = sub === 'vrouw';
  if (opt.zuil) { box(B, -P.h * 0.12, top + P.h * 0.6, 0.0, 0.16, P.h * 1.2, 0.16, P.licht); }
  if (sub === 'groep') {
    const n = P.lod === 2 ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.5, r = P.b * 0.3;
      mens(B, P, { x: Math.cos(a) * r, z: Math.sin(a) * r, y0: top, h: P.h * (0.78 + 0.12 * ((i * 7) % 3 / 2)), vrouw: i === 1, armOmhoog: i === 0 ? 1 : 0, draai: a });
    }
    return;
  }
  if (opt.kleed) {                                                       // een hoge figuur met een lange, wijd uitlopende rok en twee schuine stangen
    const R = P.b * 0.5, H = P.h;
    mens(B, P, { y0: top + H * 0.3, h: H * 0.7, vrouw: true, jas: false, armOmhoog: 0, armen: true });
    cyl(B, H * 0.045, R, H * 0.55, Math.max(P.seg, 6), 0, top + H * 0.28, 0, P.kleur);
    for (const sg of [-1, 1]) limb(B, [0, top + H * 0.55, sg * R * 0.35], [0.0, top + 0.05, sg * R * 1.05], 0.05, 0.07, 5, P.donker);
    if (P.lod === 0 && P.hero) for (let i = 0; i < 6; i++) torus(B, R * (0.25 + 0.14 * i), 0.012, 6, Math.PI * 2, 0, top + H * (0.52 - 0.075 * i), 0, P.licht, Math.PI / 2);
    return;
  }
  mens(B, P, { y0: top, h: P.h, vrouw, kind, armOmhoog: opt.balk ? 0 : (sub === 'kind' && P.rnd() > 0.7 ? 1 : 0) });
  if (opt.balk) box(B, 0, top + P.h * 0.2, 0, 0.12, 0.12, P.b, P.acc);
}

function zittend(B, P) {
  const top = sokkel(B, P);
  const { sub, opt } = P, seg = P.seg, H = P.h;
  if (sub === 'lig') {                                                   // liggend op een elleboog, langs z
    const L = P.b;
    sph(B, H * 0.16, seg, 0, top + H * 0.5, -L * 0.34, P.licht, 1, 1.1, 0.9);
    cyl(B, H * 0.16, H * 0.2, L * 0.38, seg, 0, top + H * 0.36, -L * 0.1, P.kleur, Math.PI / 2, 0, 0);
    limb(B, [0, top + H * 0.3, L * 0.05], [0, top + H * 0.18, L * 0.38], H * 0.12, H * 0.08, seg, P.kleur);
    limb(B, [0, top + H * 0.3, L * 0.02], [H * 0.12, top + H * 0.12, L * 0.28], H * 0.11, H * 0.07, seg, P.kleur);
    if (P.lod < 2) limb(B, [0, top + H * 0.42, -L * 0.28], [H * 0.2, top + H * 0.18, -L * 0.36], H * 0.06, H * 0.05, seg, P.kleur);
    return;
  }
  const zit = H * 0.42;                                                  // zithoogte (een kei of blok)
  if (!opt.knielend) box(B, 0, top + zit / 2, 0, H * 0.55, zit, H * 0.6, P.donker === P.kleur ? P.licht : (P.mat === 'steen' ? P.licht : P.donker));
  const y = top + (opt.knielend ? 0 : zit);
  limb(B, [0, y + H * 0.1, -H * 0.08], [H * 0.26, y + H * 0.1, -H * 0.1], H * 0.06, H * 0.05, seg, P.kleur);     // bovenbenen
  limb(B, [0, y + H * 0.1, H * 0.08], [H * 0.26, y + H * 0.1, H * 0.1], H * 0.06, H * 0.05, seg, P.kleur);
  limb(B, [H * 0.26, y + H * 0.1, -H * 0.1], [H * 0.26, y - (opt.knielend ? 0 : zit * 0.9), -H * 0.1], H * 0.05, H * 0.04, seg, P.kleur);
  limb(B, [H * 0.26, y + H * 0.1, H * 0.1], [H * 0.26, y - (opt.knielend ? 0 : zit * 0.9), H * 0.1], H * 0.05, H * 0.04, seg, P.kleur);
  cyl(B, H * 0.13, H * 0.11, H * 0.4, seg, -H * 0.02, y + H * 0.38, 0, P.kleur);                                   // romp
  sph(B, H * 0.075, seg, 0, y + H * 0.7, 0, P.licht, 1, 1.1, 0.9);                                                // hoofd
  if (P.lod < 2) for (const sg of [-1, 1]) limb(B, [0, y + H * 0.52, sg * H * 0.12], [H * 0.12, y + H * 0.3, sg * H * 0.1], H * 0.04, H * 0.03, seg, P.kleur);
  if (P.hero && P.lod === 0) torus(B, H * 0.09, 0.02, seg, Math.PI * 2, 0, y + H * 0.82, 0, P.licht, Math.PI / 2);        // een kroon of aureool
}

// --- dieren ------------------------------------------------------------------------------------------------------------------------
function paardGeo(B, P, x, y0, s, graas = false) {
  const seg = P.seg, hoekig = P.opt.hoekig;
  const sg = hoekig ? Math.min(seg, 5) : seg;
  const hh = 0.5 * s;
  sph(B, 0.3 * s, sg, x, y0 + hh * 1.45, 0, P.kleur, 1.7, 0.95, 0.85);                                          // lijf
  const nek0 = [x + 0.34 * s, y0 + hh * 1.7, 0], nek1 = graas ? [x + 0.72 * s, y0 + hh * 0.75, 0] : [x + 0.52 * s, y0 + hh * 2.2, 0];
  limb(B, nek0, nek1, 0.13 * s, 0.085 * s, sg, P.kleur);
  sph(B, 0.11 * s, sg, nek1[0] + (graas ? 0.05 * s : 0.1 * s), nek1[1] - (graas ? 0.04 * s : 0.02 * s), 0, P.kleur, 1.7, 0.8, 0.8);           // kop
  if (!hoekig || P.lod === 0) for (const sgn of [-1, 1]) cyl(B, 0.0, 0.025 * s, 0.09 * s, 4, nek1[0] - 0.02 * s, nek1[1] + 0.1 * s, sgn * 0.045 * s, P.kleur);   // oren
  for (const dx of [-0.26, 0.26]) for (const dz of [-0.11, 0.11]) limb(B, [x + dx * s, y0 + hh * 1.3, dz * s], [x + dx * s * 1.02, y0 + 0.02, dz * s], 0.05 * s, 0.032 * s, Math.min(sg, 7), P.kleur);
  limb(B, [x - 0.46 * s, y0 + hh * 1.6, 0], [x - 0.62 * s, y0 + hh * 0.7, 0], 0.045 * s, 0.015 * s, 5, P.donker);   // staart
  if (P.hero && P.lod === 0 && !hoekig) for (let i = 0; i < 7; i++) limb(B, [x + 0.3 * s + i * 0.05 * s, y0 + hh * 2.1 + i * 0.02, 0], [x + 0.28 * s + i * 0.05 * s, y0 + hh * 1.8 - i * 0.03, 0.04 * s], 0.02 * s, 0.01 * s, 4, P.donker); // manen
}

function dier(B, P) {
  const top = sokkel(B, P);
  const { sub, opt } = P, seg = P.seg, H = P.h, Bw = P.b;
  if (sub === 'paard') {
    const s = H / 1.5;
    paardGeo(B, P, -0.1 * s, top, s, !!opt.hoekig);
    if (opt.veulen) paardGeo(B, P, 0.5 * s, top, s * 0.55, false);
    return;
  }
  if (sub === 'koe') {                                                   // koe, stier, wisent (zware schouder, bult)
    const wis = !!opt.wisent;
    const L = Bw;
    sph(B, H * 0.38, seg, 0, top + H * 0.55, 0, P.kleur, L * 0.42 / (H * 0.38), 0.95, 0.85);
    if (wis) sph(B, H * 0.3, seg, L * 0.18, top + H * 0.72, 0, P.kleur, 1.2, 1.0, 1.0);                          // bult
    sph(B, H * (wis ? 0.27 : 0.19), seg, L * 0.42, top + H * (wis ? 0.45 : 0.5), 0, wis ? P.donker : P.kleur, 1.0, 1.05, 0.95);                  // kop
    for (const sgn of [-1, 1]) { limb(B, [L * 0.44, top + H * 0.65, sgn * 0.1 * H], [L * 0.5, top + H * 0.78, sgn * 0.2 * H], H * 0.03, H * 0.015, 5, P.licht); } // hoorns
    if (!wis || P.lod === 0) for (const dx of [-0.28, 0.28]) for (const dz of [-0.2, 0.2]) limb(B, [L * dx, top + H * 0.35, dz * H], [L * dx, top + 0.02, dz * H], H * 0.07, H * 0.05, Math.min(seg, 8), P.kleur);
    else box(B, 0, top + H * 0.15, 0, L * 0.9, H * 0.3, H * 0.5, P.kleur);                                    // wisent: poten verzonken in het blok
    return;
  }
  if (sub === 'olifant') {
    const L = Bw;
    sph(B, H * 0.32, seg, 0, top + H * 0.55, 0, P.kleur, 1.35, 1.0, 0.95);
    sph(B, H * 0.2, seg, L * 0.34, top + H * 0.65, 0, P.kleur);
    limb(B, [L * 0.44, top + H * 0.62, 0], [L * 0.62, top + H * 0.3, 0], H * 0.06, H * 0.035, seg, P.kleur);       // slurf
    limb(B, [L * 0.62, top + H * 0.3, 0], [L * 0.7, top + H * 0.7, 0], H * 0.035, H * 0.02, seg, P.kleur);
    for (const sgn of [-1, 1]) cyl(B, H * 0.15, H * 0.15, 0.03, seg, L * 0.3, top + H * 0.68, sgn * H * 0.25, P.kleur, Math.PI / 2, 0, 0);   // oren
    for (const dx of [-0.22, 0.22]) for (const dz of [-0.15, 0.15]) cyl(B, H * 0.07, H * 0.08, H * 0.4, Math.min(seg, 7), L * dx, top + H * 0.2, dz * H, P.kleur);
    return;
  }
  if (sub === 'schaap') {
    const L = Bw;
    sph(B, H * 0.33, seg, 0, top + H * 0.55, 0, P.kleur, L * 0.4 / (H * 0.33), 0.95, 0.8);
    sph(B, H * 0.15, seg, L * 0.42, top + H * 0.62, 0, P.licht, 1.1, 1, 0.85);
    if (opt.ram) for (const sgn of [-1, 1]) torus(B, H * 0.12, H * 0.035, seg, Math.PI * 1.5, L * 0.4, top + H * 0.68, sgn * H * 0.1, P.licht, 0, Math.PI / 2 + sgn * 0.3, 0);
    for (const dx of [-0.26, 0.26]) for (const dz of [-0.14, 0.14]) limb(B, [L * dx, top + H * 0.32, dz * H], [L * dx, top + 0.02, dz * H], H * 0.05, H * 0.035, Math.min(seg, 6), P.donker);
    return;
  }
  if (sub === 'zeehond') {
    const L = Bw;
    sph(B, H * 0.35, seg, 0, top + H * 0.38, 0, P.kleur, L * 0.42 / (H * 0.35), 0.8, 0.85);
    sph(B, H * 0.17, seg, L * 0.36, top + H * 0.72, 0, P.kleur);
    for (const sgn of [-1, 1]) box(B, L * 0.15, top + H * 0.2, sgn * H * 0.32, H * 0.3, 0.04, H * 0.14, P.donker, 0, 0, 0.3);
    return;
  }
  if (sub === 'vis') {
    const L = Bw;
    sph(B, H * 0.3, seg, 0, top + H * 0.6, 0, P.kleur, L * 0.45 / (H * 0.3), 1.0, 0.45);
    box(B, -L * 0.52, top + H * 0.62, 0, 0.04, H * 0.45, H * 0.04, P.donker, 0, 0, 0); cyl(B, 0.0, H * 0.22, 0.05, 3, -L * 0.54, top + H * 0.62, 0, P.donker, 0, 0, Math.PI / 2);
    return;
  }
  // vogel (ook haan, toekan, gans): lijf, hals, kop, snavel, staart, poten
  const hal = !!opt.haan;
  sph(B, H * 0.22, seg, 0, top + H * 0.5, 0, P.kleur, 1.2, 1.1, 0.9);
  limb(B, [H * 0.14, top + H * 0.6, 0], [H * 0.2, top + H * 0.88, 0], H * 0.08, H * 0.06, seg, P.kleur);
  sph(B, H * 0.1, seg, H * 0.22, top + H * 0.92, 0, P.kleur);
  cyl(B, 0.0, H * 0.04, H * 0.18, 5, H * 0.38, top + H * 0.9, 0, P.acc, 0, 0, -Math.PI / 2);
  limb(B, [-H * 0.15, top + H * 0.55, 0], [-H * 0.35, top + H * (hal || P.mat === 'corten' ? 0.95 : 0.5), 0], H * 0.07, H * 0.02, 5, P.kleur);
  for (const sgn of [-1, 1]) limb(B, [0, top + H * 0.32, sgn * H * 0.05], [0, top + 0.02, sgn * H * 0.05], H * 0.02, H * 0.015, 4, P.donker);
  if (P.lod === 0 && P.hero) for (const sgn of [-1, 1]) sph(B, H * 0.12, seg, -H * 0.05, top + H * 0.52, sgn * H * 0.2, P.donker, 1.4, 0.5, 0.35);
}

function ruiter(B, P) {
  const top = sokkel(B, P);
  const s = P.h * 0.5 / 1.5;
  paardGeo(B, P, 0, top, s * 1.6, false);
  mens(B, P, { x: -0.05, y0: top + P.h * 0.38, h: P.h * 0.55, armOmhoog: 1 });
}

function buste(B, P) {
  const top = sokkel(B, P, clamp(P.b * 0.9, 0.55, 1.4));
  const H = P.h, seg = P.seg;
  cyl(B, H * 0.2, H * 0.25, H * 0.18, seg, 0, top + H * 0.09, 0, P.kleur);                                       // schouders / borst
  box(B, 0, top + H * 0.2, 0, H * 0.28, H * 0.1, H * 0.58, P.kleur);
  cyl(B, H * 0.09, H * 0.11, H * 0.12, seg, 0, top + H * 0.3, 0, P.kleur);                                       // hals
  sph(B, H * 0.19, seg, 0, top + H * 0.5, 0, P.licht, 0.95, 1.15, 0.9);                                          // hoofd
  if (P.lod === 0) sph(B, H * 0.2, seg, -H * 0.05, top + H * 0.56, 0, P.kleur, 0.9, 0.7, 1);                     // haar
}

// --- zuilen en obelisken ------------------------------------------------------------------------------------------------------------
function zuil(B, P) {
  const top = sokkel(B, P, clamp(P.b * 1.4, 0.6, 2));
  const { sub, opt } = P, H = P.h, seg = P.seg, w = P.b;
  if (sub === 'obelisk') {
    const taps = opt.slank ? 0.5 : 1;
    const hb = H * 0.9;
    B.geo(new THREE.CylinderGeometry(w * 0.32 * taps, w * 0.5 * taps, hb, 4, 1, false), composeMatrix(0, top + hb / 2, 0, 0, Math.PI / 4, 0), P.kleur);
    B.geo(new THREE.ConeGeometry(w * 0.32 * taps, H * 0.1, 4), composeMatrix(0, top + hb + H * 0.05, 0, 0, Math.PI / 4, 0), P.licht);
    if (P.lod === 0) box(B, w * 0.26 * taps, top + hb * 0.35, 0, 0.03, hb * 0.18, w * 0.3 * taps, P.licht);                 // naamvlak
    return;
  }
  cyl(B, w * 0.32, w * 0.4, H * 0.92, Math.max(5, Math.round(seg * 0.8)), 0, top + H * 0.46, 0, P.kleur);
  cyl(B, w * 0.46, w * 0.46, H * 0.05, Math.max(5, Math.round(seg * 0.8)), 0, top + H * 0.94, 0, P.licht);
  if (P.lod < 2 && P.mat !== 'beton') for (let i = 0; i < 3; i++) torus(B, w * 0.37, 0.018, seg, Math.PI * 2, 0, top + H * (0.2 + 0.2 * i), 0, P.licht, Math.PI / 2);
}

// --- fonteinen ---------------------------------------------------------------------------------------------------------------------
function fontein(B, P) {
  const { sub } = P, H = P.h, seg = Math.max(P.seg, 8), R = P.b / 2;
  const water = 0x8fc4d0;
  cyl(B, R, R * 1.02, H * 0.25, seg, 0, H * 0.125, 0, P.kleur);                                                     // bassin
  cyl(B, R * 0.92, R * 0.92, 0.04, seg, 0, H * 0.25 + 0.0, 0, water);                                               // water
  if (P.lod === 2) { cyl(B, R * 0.2, R * 0.2, H * 0.7, 5, 0, H * 0.35, 0, P.licht); return; }
  cyl(B, R * 0.12, R * 0.15, H * 0.5, seg, 0, H * 0.5, 0, P.kleur);                                                 // zuil
  cyl(B, R * 0.38, R * 0.14, H * 0.1, seg, 0, H * 0.78, 0, P.kleur);                                                // schaal
  cyl(B, R * 0.33, R * 0.33, 0.03, seg, 0, H * 0.83, 0, water);
  if (sub === 'schaal' || P.hero) cyl(B, R * 0.07, R * 0.1, H * 0.12, 6, 0, H * 0.9, 0, P.licht);                  // bekroning
  if (P.lod === 0) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; limb(B, [Math.cos(a) * R * 0.05, H * 0.88, Math.sin(a) * R * 0.05], [Math.cos(a) * R * 0.28, H * 0.72, Math.sin(a) * R * 0.28], 0.012, 0.01, 3, water); }
}

// --- abstract ---------------------------------------------------------------------------------------------------------------------
function abstract(B, P) {
  const top = sokkel(B, P, clamp(P.b * 0.7, 0.5, 2.4));
  const { sub } = P, H = P.h, W = P.b, seg = P.seg, rnd = P.rnd;
  const buis = Math.max(0.06, H * 0.03);
  if (sub === 'boog') {
    torus(B, W / 2, buis, seg, Math.PI, 0, top, 0, P.kleur, 0, Math.PI / 2, 0, 1, Math.max(0.3, H / (W / 2)), 1);                                  // een boog in het vlak x=0, breedte langs z
    if (P.lod < 2) { box(B, 0, top + 0.1, -W / 2, buis * 2.2, 0.2, buis * 2.2, P.donker); box(B, 0, top + 0.1, W / 2, buis * 2.2, 0.2, buis * 2.2, P.donker); }
    if (P.hero && P.lod === 0) torus(B, W / 2 * 0.8, buis * 0.6, seg, Math.PI, 0, top, 0, P.licht, 0, Math.PI / 2, 0, 1, Math.max(0.3, H * 0.9 / (W / 2 * 0.8)), 1);
    return;
  }
  if (sub === 'ring') {
    const R = Math.min(H, W) / 2;
    torus(B, R * 0.8, R * 0.22, seg, Math.PI * 2, 0, top + R, 0, P.kleur, 0, Math.PI / 2, 0);
    if (P.lod === 0 && !P.hero) cyl(B, R * 0.4, R * 0.4, 0.04, seg, 0, top + R, 0, P.licht, 0, 0, Math.PI / 2);
    return;
  }
  if (sub === 'kubus') {
    const n = P.lod === 2 ? 2 : 4;
    for (let i = 0; i < n; i++) { const s = H * (0.5 - 0.09 * i); box(B, (rnd() - 0.5) * 0.2, top + s / 2 + i * H * 0.16, (rnd() - 0.5) * 0.2, s, s, s, i % 2 ? P.licht : P.kleur, 0, i * 0.5, 0.0); }
    return;
  }
  if (sub === 'golf') {
    const n = P.lod === 2 ? 3 : 8;
    for (let i = 0; i < n; i++) { const t = i / (n - 1), y = H * (0.25 + 0.65 * Math.sin(t * Math.PI)); box(B, 0, top + y * 0.5, -W / 2 + t * W, 0.12 + H * 0.02, y, W / n * 0.92, i % 2 ? P.licht : P.kleur); }
    return;
  }
  if (sub === 'spiraal') {
    const n = P.lod === 2 ? 4 : P.hero ? 40 : 18, R = Math.max(0.3, W * 0.28);
    if (P.lod < 2) cyl(B, buis * 0.9, buis * 0.9, H, 5, 0, top + H / 2, 0, P.donker);
    for (let i = 0; i < n; i++) { const t = i / n, a = t * Math.PI * 4; box(B, Math.cos(a) * R, top + H * (0.04 + 0.92 * t), Math.sin(a) * R, R * 0.5, H / n * 0.7, R * 0.5, i % 2 ? P.licht : P.kleur, 0, -a, 0); }
    return;
  }
  if (sub === 'bollen') {                                               // molecuul: een kern met drie bollen op stangen
    const r = H * 0.2, c = top + H * 0.5;
    sph(B, r * 1.1, Math.max(8, seg), 0, c, 0, P.acc);
    const hoek = [0, 2.1, 4.2];
    hoek.forEach((a, i) => {
      const px = Math.cos(a) * H * 0.34, pz = Math.sin(a) * H * 0.34, py = c + (i === 0 ? H * 0.3 : -H * 0.08);
      limb(B, [0, c, 0], [px, py, pz], r * 0.18, r * 0.18, 6, P.donker);
      sph(B, r, Math.max(8, seg), px, py, pz, P.kleur);
    });
    limb(B, [0, c, 0], [0, c - H * 0.38, 0], r * 0.18, r * 0.18, 6, P.donker);
    sph(B, r, Math.max(8, seg), 0, c - H * 0.38, 0, P.kleur);
    return;
  }
  // ruit
  box(B, 0, top + H * 0.5, 0, 0.12 + H * 0.02, H * 0.7, H * 0.7, P.kleur, Math.PI / 4, 0, 0);
  if (P.lod < 2) box(B, 0, top + H * 0.5, 0, 0.2 + H * 0.03, H * 0.35, H * 0.35, P.licht, Math.PI / 4, 0, 0);
}

function poort(B, P) {
  const { h: H, b: W } = P;
  const buis = Math.max(0.12, H * 0.05);
  for (const sg of [-1, 1]) box(B, 0, (H - buis) / 2, sg * (W / 2), buis * 1.6, H - buis, buis * 1.6, P.kleur);
  box(B, 0, H - buis * 0.5, 0, buis * 1.8, buis, W + buis * 1.8, P.kleur);
  if (P.lod < 2) {
    box(B, 0, H * 0.5, 0, 0.04, 0.05, W - buis * 1.6, P.licht);
    for (let i = 1; i < 4; i++) box(B, 0, H * (0.12 + 0.17 * i), 0, 0.03, 0.03, W - buis * 1.6, P.donker);
    if (P.lod === 0) for (let i = 0; i < 7; i++) box(B, 0, H * 0.45, -W / 2 + (i + 0.5) * W / 7, 0.02, H * 0.85, 0.02, P.donker);
  }
}

function stele(B, P) {
  const { sub, h: H, b: W } = P;
  if (sub === 'plaat') {                                               // een liggende of schuine plaat
    box(B, 0, 0.04 + 0.1, 0, 0.5, 0.2, W, P.kleur, 0, 0, 0.0);
    box(B, 0.01, 0.2, 0, 0.45, 0.02, W * 0.9, P.licht);
    return;
  }
  const w = clamp(W, 0.5, 4);
  const top = sokkel(B, P, w * 1.15);
  box(B, 0, top + H / 2, 0, 0.32 + H * 0.04, H, w, P.kleur);
  if (P.lod < 2) {
    box(B, 0.17 + H * 0.02, top + H * 0.62, 0, 0.03, H * 0.34, w * 0.5, P.licht);                    // reliëf of tekstvlak
    box(B, 0.17 + H * 0.02, top + H * 0.28, 0, 0.03, H * 0.08, w * 0.7, P.donker);
    if (P.lod === 0) box(B, 0, top + H + 0.05, 0, 0.5 + H * 0.04, 0.1, w * 1.1, P.licht);              // afdekplaat
  }
  if (P.mat === 'patina' || P.mat === 'brons') { if (P.lod === 0) box(B, 0.19 + H * 0.02, top + H * 0.5, 0, 0.02, 0.4, 0.4, P.acc); }
}

// --- muurschildering: een vrijstaand muurvlak met kleurvlakken -----------------------------------------------------------------------
function muur(B, P) {
  const { h: H, b: W } = P;
  const pal = MUUR_PALET[hash(P.seed) % MUUR_PALET.length];
  box(B, 0, H / 2, 0, 0.22, H, W, 0xe8e2d6);                                                               // het muurvlak
  box(B, 0, 0.05, 0, 0.3, 0.14, W + 0.1, 0x8f897b);                                                        // plint
  // de kleurvlakken liggen als een mozaïek naast elkaar (niet over elkaar: geen z-fighting); op ver zicht groter en minder
  const kol = P.lod === 2 ? 2 : clamp(Math.round(W / (P.lod === 1 ? 3 : 1.5)), 2, 8), rij = P.lod === 2 ? 1 : clamp(Math.round((H - 0.2) / (P.lod === 1 ? 3 : 1.5)), 1, 5);
  const cw = (W - 0.3) / kol, ch = (H - 0.5) / rij, rnd = P.rnd;
  for (let r = 0; r < rij; r++) for (let k = 0; k < kol; k++) {
    const c = pal[Math.floor(rnd() * pal.length)];
    box(B, 0.12, 0.3 + ch * (r + 0.5), -W / 2 + 0.15 + cw * (k + 0.5), 0.02, ch * 0.96, cw * 0.96, c);
    if (P.lod === 0 && rnd() > 0.55) box(B, 0.136, 0.3 + ch * (r + 0.5), -W / 2 + 0.15 + cw * (k + 0.5), 0.012, ch * 0.5, cw * 0.5, pal[(pal.indexOf(c) + 1) % pal.length]);
  }
}

function kinetisch(B, P, R) {
  const top = sokkel(B, P);
  const { h: H, b: W, seg } = P;
  cyl(B, 0.1, 0.14, H * 0.8, 6, 0, top + H * 0.4, 0, P.donker);
  // de kubus draait: aparte geometrie (R)
  const t = R || B;
  box(t, 0, top + H * 0.88, 0, W * 0.5, W * 0.5, W * 0.5, P.kleur, 0.6, 0.0, 0.4);
  if (P.lod < 2) box(t, 0, top + H * 0.88, 0, W * 0.3, W * 0.7, W * 0.3, P.licht, 0.6, 0.0, 0.4);
}

// De heroes staan in een kring van klinkers met vier paaltjes (bestrating rond het beeld): extra detail dat past bij een plek die iedereen kent.
function heroKring(B, P) {
  const sw = clamp(P.b * 0.8, 0.5, 3.2), R = clamp((P.sok > 0.3 ? sw * 0.6 : P.b * 0.5) + 0.55, 1.0, 3.2);
  if (P.lod === 1) { cyl(B, R, R, 0.04, 12, 0, 0.02, 0, 0x8f897b); return; }
  if (P.lod !== 0) return;
  const n = 150;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, rr = R + ((i * 7) % 3) * 0.12;
    box(B, Math.cos(a) * rr, 0.04, Math.sin(a) * rr, 0.22, 0.08, 0.16, i % 4 === 0 ? 0xb5ae9d : 0x8f897b, 0, -a, 0);
  }
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; cyl(B, 0.05, 0.06, 0.7, 8, Math.cos(a) * (R + 0.5), 0.35, Math.sin(a) * (R + 0.5), 0x2b2f2a); }
}

const BOUWERS = { staand, zittend, ruiter, dier, buste, zuil, fontein, abstract, poort, stele, muur, kinetisch };

// --- LOD 2: een proxy van een paar blokken (ca. 80 driehoeken) ----------------------------------------------------------------------------------
function proxy(B, P) {
  const top = P.sok > 0.05 ? (box(B, 0, P.sok / 2, 0, clamp(P.b * 0.8, 0.5, 3.2), P.sok, clamp(P.b * 0.8, 0.5, 3.2), 0xa9a392), P.sok) : 0;
  const h = P.h, b = P.b;
  switch (P.soort) {
    case 'staand': case 'zittend': case 'buste': case 'ruiter':
      box(B, 0, top + h * 0.35, 0, h * 0.25, h * 0.7, h * 0.3, P.kleur); box(B, 0, top + h * 0.82, 0, h * 0.18, h * 0.22, h * 0.18, P.licht);
      if (P.soort === 'ruiter' || P.soort === 'zittend') box(B, 0, top + h * 0.15, 0, h * 0.7, h * 0.3, b * 0.5, P.kleur);
      break;
    case 'dier': box(B, 0, top + h * 0.5, 0, b, h * 0.5, h * 0.4, P.kleur); box(B, b * 0.4, top + h * 0.75, 0, b * 0.3, h * 0.35, h * 0.25, P.kleur); box(B, 0, top + h * 0.12, 0, b * 0.7, h * 0.25, h * 0.35, P.donker); break;
    case 'zuil': B.geo(new THREE.CylinderGeometry(b * 0.3, b * 0.45, h, 4), composeMatrix(0, top + h / 2, 0, 0, Math.PI / 4, 0), P.kleur); break;
    case 'fontein': cyl(B, b / 2, b / 2, h * 0.25, 6, 0, h * 0.125, 0, P.kleur); cyl(B, b * 0.1, b * 0.1, h * 0.7, 4, 0, h * 0.4, 0, P.licht); break;
    case 'poort': for (const sg of [-1, 1]) box(B, 0, h / 2, sg * b / 2, 0.2, h, 0.2, P.kleur); box(B, 0, h, 0, 0.2, 0.2, b, P.kleur); break;
    case 'stele': box(B, 0, top + h / 2, 0, 0.35, h, b, P.kleur); break;
    case 'muur': box(B, 0, h / 2, 0, 0.22, h, b, 0xe8e2d6); box(B, 0.12, h * 0.5, 0, 0.02, h * 0.6, b * 0.7, MUUR_PALET[hash(P.seed) % MUUR_PALET.length][0]); break;
    default: box(B, 0, top + h / 2, 0, b * 0.35, h, b * 0.7, P.kleur); box(B, 0, top + h * 0.55, 0, b * 0.5, h * 0.4, b * 0.4, P.licht);
  }
}

// Bouw het beeld voor één niveau. Geeft { geo, draai } (draai: een aparte geometrie voor het draaiende deel, alleen bij kinetisch).
export function kunstGeometrie(rij, lod = 0, hero = false) {
  const P = paramsVan(rij, lod, hero);
  const B = new GeoBuilder(1);
  let R = null;
  if (lod === 2) proxy(B, P);
  else if (P.soort === 'kinetisch') { R = new GeoBuilder(1); kinetisch(B, P, R); }
  else (BOUWERS[P.soort] || abstract)(B, P);
  if (hero && P.soort !== 'muur' && lod < 2) heroKring(B, P);
  return { geo: B.build(), draai: R ? R.build() : null, driehoeken: B.triangleCount + (R ? R.triangleCount : 0), top: P.sok + P.h };
}
export const kunstSoorten = () => Object.keys(BOUWERS);

// De 15 bekendste (hero): de hoogste scores, een afgesproken aantal.
export function kunstHeroIds(rijen, n = 15) { return rijen.slice().sort((a, b) => b.score - a.score).slice(0, n).map((r) => r.id); }
