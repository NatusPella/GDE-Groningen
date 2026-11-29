// Beeldanalyse van de visuele kwaliteitsmachine (#1301 #1302, docs/QA-BEELDMACHINE-29-11.md): zuivere functies zonder Electron.
// Elke still wordt gekeurd op beeldinhoud (zwart, leeg, overbelicht, te donker, winterlook, bijna één kleur) en op de metadata uit
// de pagina (spreker niet in beeld, personage zweeft, HUD in film, gezicht te donker of te licht, tekst afgekapt). Daarnaast
// een vingerafdruk per camerapunt (32x18 helderheid plus een 64-bits verschilhash) voor de regressie tegen de gouden stills.
import { analyseImage, signature, signatureDiff, SIG_W, SIG_H } from '../lib/pngcheck.mjs';

export const DREMPELS = {
  overbelichtFractie: 0.4,      // aandeel pixels met helderheid >= 245 dat een beeld overbelicht maakt
  overbelichtGemiddeld: 215,
  donkerGemiddeld: 25,          // gemiddelde helderheid (0..255) waaronder een beeld te donker is (let-op); onder 12 is het een fout
  gezichtMin: 0.30, gezichtMax: 0.70, // luminantie van een hoofdpersoon (0..1): afgesproken bij de Tessa-huidtint (29-11)
  gezichtMinStraal: 0.014,      // een hoofd kleiner dan 1,4% van de beeldhoogte (straal) is te klein om te keuren
  eenKleur: 0.62,               // aandeel pixels in één kleurbak (16 niveaus) waarboven de camera waarschijnlijk in een voorwerp zit
  sneeuw: 0.5,                  // aandeel bijna witte, kleurloze pixels in de onderste kwart waarboven het winter lijkt
  regressieSig: 0.085,          // gemiddeld verschil van de 32x18-handtekening (0..1) waarboven een camerapunt "afwijkt"
  regressieHash: 16,            // aantal verschillende bits (van 64) waarboven een camerapunt afwijkt
  popIn: 0.14,                  // verschil tussen begin en einde van een shot met een stilstaande camera
  zweeft: 0.6,                  // m boven de grond waarboven een staand personage zweeft
};

const lumaAt = (rgba, i) => 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];

/** Gemiddelde helderheid, aandelen en kleurbakken van een beeld (of een deel: rect = {x0,y0,x1,y1} in pixels). */
export function regionStats(img, rect) {
  const { w, h, rgba } = img;
  const r = rect || { x0: 0, y0: 0, x1: w, y1: h };
  const x0 = Math.max(0, Math.floor(r.x0)), x1 = Math.min(w, Math.ceil(r.x1)), y0 = Math.max(0, Math.floor(r.y0)), y1 = Math.min(h, Math.ceil(r.y1));
  let n = 0, sum = 0, bright = 0, white = 0, sat = 0;
  const bins = new Map();
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * w + x) * 4, R = rgba[i], G = rgba[i + 1], B = rgba[i + 2];
      const l = lumaAt(rgba, i), mx = Math.max(R, G, B), mn = Math.min(R, G, B);
      n++; sum += l; if (l >= 245) bright++;
      const s = mx ? (mx - mn) / mx : 0; sat += s;
      if (l > 225 && s < 0.1) white++;
      const k = (R >> 4) * 256 + (G >> 4) * 16 + (B >> 4); bins.set(k, (bins.get(k) || 0) + 1);
    }
  }
  if (!n) return { n: 0, mean: 0, bright: 0, white: 0, sat: 0, dominant: 0 };
  let dom = 0; for (const v of bins.values()) if (v > dom) dom = v;
  return { n, mean: sum / n, bright: bright / n, white: white / n, sat: sat / n, dominant: dom / n };
}

/** Gemiddelde helderheid (0..1) van de huidkleurige pixels in een rechthoek, en hun aandeel; haar, kleding en achtergrond tellen niet mee. */
export function skinLum(img, rect) {
  const { w, h, rgba } = img;
  const x0 = Math.max(0, Math.floor(rect.x0)), x1 = Math.min(w, Math.ceil(rect.x1)), y0 = Math.max(0, Math.floor(rect.y0)), y1 = Math.min(h, Math.ceil(rect.y1));
  let n = 0, k = 0, sum = 0;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * w + x) * 4, R = rgba[i], G = rgba[i + 1], B = rgba[i + 2];
    const mx = Math.max(R, G, B), mn = Math.min(R, G, B), s = mx ? (mx - mn) / mx : 0, l = lumaAt(rgba, i);
    n++;
    if (R >= G && G >= B * 0.9 && R - B > 12 && s > 0.15 && s < 0.7 && l > 15) { k++; sum += l; }
  }
  return { n, aandeel: n ? k / n : 0, lum: k ? sum / k / 255 : 0 };
}

/** Grijze 9x8-hash: 64 bits "pixel links is helderder dan rechts", als 16 hex-tekens. */
export function dHash(img) {
  const { w, h, rgba } = img;
  const g = [];
  for (let gy = 0; gy < 8; gy++) for (let gx = 0; gx < 9; gx++) {
    let s = 0, c = 0;
    const x0 = Math.floor(gx * w / 9), x1 = Math.max(x0 + 1, Math.floor((gx + 1) * w / 9)), y0 = Math.floor(gy * h / 8), y1 = Math.max(y0 + 1, Math.floor((gy + 1) * h / 8));
    for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { s += lumaAt(rgba, (y * w + x) * 4); c++; }
    g.push(s / c);
  }
  let hex = '';
  for (let gy = 0; gy < 8; gy++) { let byte = 0; for (let gx = 0; gx < 8; gx++) byte = (byte << 1) | (g[gy * 9 + gx] > g[gy * 9 + gx + 1] ? 1 : 0); hex += byte.toString(16).padStart(2, '0'); }
  return hex;
}
export function hamming(a, b) {
  if (!a || !b || a.length !== b.length) return 64;
  let d = 0;
  for (let i = 0; i < a.length; i += 2) { let x = parseInt(a.slice(i, i + 2), 16) ^ parseInt(b.slice(i, i + 2), 16); while (x) { d += x & 1; x >>= 1; } }
  return d;
}

/** Vingerafdruk van één beeld: handtekening (base64 van 576 bytes), hash, gemiddelde helderheid. */
export function fingerprint(img) {
  const sig = signature(img);
  return { sig: Buffer.from(Uint8Array.from(sig)).toString('base64'), h: dHash(img), m: Math.round(analyseImage(img).mean) };
}
const sigOf = (b64) => Array.from(Buffer.from(b64 || '', 'base64'));

/** Vergelijkt een vingerafdruk met de gouden: { sigDiff, hamming, afwijkt }. */
export function vergelijkMetGoud(gold, cur, d = DREMPELS) {
  const sd = signatureDiff(sigOf(gold.sig), sigOf(cur.sig));
  const hd = hamming(gold.h, cur.h);
  return { sigDiff: sd == null ? 1 : +sd.toFixed(4), hamming: hd, afwijkt: sd == null || sd > d.regressieSig || hd > d.regressieHash };
}

/** Kleine versie van een beeld (gemiddelde per blok), voor miniaturen en de beeldpagina. */
export function downscale(img, tw) {
  const th = Math.round(tw * img.h / img.w);
  const o = new Uint8Array(tw * th * 4);
  for (let ty = 0; ty < th; ty++) for (let tx = 0; tx < tw; tx++) {
    const x0 = Math.floor(tx * img.w / tw), x1 = Math.max(x0 + 1, Math.floor((tx + 1) * img.w / tw)), y0 = Math.floor(ty * img.h / th), y1 = Math.max(y0 + 1, Math.floor((ty + 1) * img.h / th));
    let r = 0, g = 0, b = 0, c = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * img.w + x) * 4; r += img.rgba[i]; g += img.rgba[i + 1]; b += img.rgba[i + 2]; c++; }
    const j = (ty * tw + tx) * 4; o[j] = r / c; o[j + 1] = g / c; o[j + 2] = b / c; o[j + 3] = 255;
  }
  return { w: tw, h: th, rgba: o };
}

const vind = (soort, ernst, tekst, extra = {}) => ({ soort, ernst, tekst, ...extra });
const op = (a) => a && a.vz && a.sx > 0.02 && a.sx < 0.98 && a.sy > 0.02 && a.sy < 0.98;

/**
 * Keurt één beeld. meta komt uit de pagina (visual_qa.page.js): { spreker, actors[], hud, dom, kind }.
 * Geeft { stats, bevindingen[] }; ernst "fout" breekt de machine af, "let-op" komt in de lijst voor een mens of Haiku.
 */
export function keurBeeld(img, meta = {}, d = DREMPELS) {
  const base = analyseImage(img);
  const all = regionStats(img);
  const f = [];
  if (base.verdict !== 'zwart' && base.verdict !== 'ongeldig' && (all.bright > d.overbelichtFractie || all.mean > d.overbelichtGemiddeld)) f.push(vind('overbelicht', all.bright > d.overbelichtFractie ? 'fout' : 'let-op', `${(all.bright * 100).toFixed(0)}% van de pixels is wit, gemiddeld ${all.mean.toFixed(0)}`));
  if (base.verdict === 'zwart') f.push(vind('zwart-beeld', 'fout', `meer dan 98% van het beeld is zwart (${(base.black * 100).toFixed(0)}%)`));
  else if (base.verdict === 'leeg') f.push(vind('leeg-beeld', 'fout', `het beeld is één vlak (spreiding ${base.std.toFixed(1)})`));
  else if (base.verdict === 'ongeldig') f.push(vind('ongeldig-beeld', 'fout', 'doorzichtig of magenta (kapotte textuur of schaduw)'));
  if (base.verdict !== 'zwart' && base.verdict !== 'ongeldig') {
    if (base.mean < 12) f.push(vind('te-donker', 'fout', `gemiddelde helderheid ${base.mean.toFixed(0)}`));
    else if (base.mean < d.donkerGemiddeld) f.push(vind('te-donker', 'let-op', `gemiddelde helderheid ${base.mean.toFixed(0)}`));
    if (all.dominant > d.eenKleur) f.push(vind('camera-in-object', 'let-op', `${(all.dominant * 100).toFixed(0)}% van het beeld heeft één kleur: zit de camera in een voorwerp of voor een muur?`));
    // altijd zomer: een kleurloos wit onderste kwart is sneeuw of een witte lens
    const grond = regionStats(img, { x0: 0, y0: img.h * 0.75, x1: img.w, y1: img.h });
    const lucht = regionStats(img, { x0: 0, y0: 0, x1: img.w, y1: img.h * 0.2 });
    if (grond.white > d.sneeuw && lucht.white > 0.4) f.push(vind('winterlook', 'fout', `onder en boven vooral kleurloos wit (${(grond.white * 100).toFixed(0)}% onder): sneeuw of mist in een zomerspel?`));
    base.lucht = { gem: +lucht.mean.toFixed(0), verz: +lucht.sat.toFixed(2) };
  }
  if (meta.hud) f.push(vind('hud-in-film', 'fout', 'de HUD (hud, minimap of doelbalk) is zichtbaar terwijl een film speelt'));
  const dom = meta.dom || {};
  if (dom.tekstAfgekapt && dom.tekstAfgekapt.length) f.push(vind('tekst-afgekapt', 'fout', 'tekst valt buiten het scherm of zijn vak: ' + dom.tekstAfgekapt.slice(0, 3).join('; ')));
  if (dom.tekstOverlap && dom.tekstOverlap.length) f.push(vind('tekst-overlap', 'fout', 'tekstvakken over elkaar: ' + dom.tekstOverlap.slice(0, 3).join('; ')));
  const acts = meta.actors || [];
  if (meta.spreker) {
    const s = acts.find((a) => a.id === meta.spreker);
    if (s && !op(s)) f.push(vind('spreker-niet-in-beeld', 'let-op', `de spreker (${s.id}) staat buiten het beeld (sx ${s.sx}, sy ${s.sy})`));
  }
  for (const a of acts) {
    if (a.zweeft > d.zweeft && !(a.zit != null && a.zit > 0)) f.push(vind('personage-zweeft', 'let-op', `${a.id} zweeft ${a.zweeft} m boven de grond`));
    // hoofdpersonen: luminantie van het gezicht (alleen als het hoofd in beeld en groot genoeg is)
    if (/tammo|tessa/i.test(a.id) && op(a) && a.straal >= d.gezichtMinStraal) {
      const r = a.straal * img.h * 0.7, cx = a.sx * img.w, cy = a.sy * img.h + a.straal * img.h * 0.3;
      const fr = skinLum(img, { x0: cx - r, y0: cy - r, x1: cx + r, y1: cy + r });
      const l01 = fr.lum;
      if (fr.n > 100 && fr.aandeel > 0.1 && (l01 < d.gezichtMin || l01 > d.gezichtMax)) f.push(vind(l01 < d.gezichtMin ? 'gezicht-te-donker' : 'gezicht-te-licht', 'let-op', `${a.id}: gezichtsluminantie ${l01.toFixed(2)} (moet ${d.gezichtMin} tot ${d.gezichtMax} blijven)`, { luminantie: +l01.toFixed(2) }));
      meta.gezicht = Object.assign(meta.gezicht || {}, { [a.id]: +l01.toFixed(2) });
    }
  }
  return { stats: { mean: +base.mean.toFixed(1), std: +base.std.toFixed(1), black: +base.black.toFixed(3), lucht: base.lucht, gezicht: meta.gezicht }, bevindingen: f };
}

/** Pop-in per shot: begin tegen einde met een (bijna) stilstaande camera; images = { begin, einde } (vingerafdrukken), cams = { begin, einde } ({x,y,z}). */
export function popIn(fpA, fpB, camA, camB, d = DREMPELS) {
  if (!fpA || !fpB || !camA || !camB) return null;
  if (Math.hypot(camA.x - camB.x, camA.y - camB.y, camA.z - camB.z) > 0.15) return null; // de camera beweegt: het beeld mag veranderen
  const sd = signatureDiff(sigOf(fpA.sig), sigOf(fpB.sig));
  if (sd != null && sd > d.popIn) return vind('pop-in', 'let-op', `begin en einde van het shot verschillen ${(sd * 100).toFixed(0)}% bij een stilstaande camera`, { sigDiff: +sd.toFixed(3) });
  return null;
}

/** Haalt de naamdelen uit een bestandsnaam vq-<scene>-sNN-<kind>.png (of een vrije naam). */
export function parseNaam(file) {
  const m = /^(?:.*shots-)?vq-(.+)-s(\d\d)-(begin|midden|einde)\.png$/.exec(file);
  return m ? { scene: m[1], shot: +m[2], kind: m[3] } : { scene: null };
}

export { SIG_W, SIG_H };
