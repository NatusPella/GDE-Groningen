// LOD-niveaus met een dither-overgang (vettruck 23-11; eis van de eigenaar: elk model krijgt 2 tot 3 LOD-niveaus). Puur: geen
// three.js, geen DOM, zodat scripts/lodlevels_test.mjs elke regel zonder browser keurt. lod3d.js past het toe op meshes.
//
// Een LOD-opgave staat in het centrale register (propregister.js: PROP_REGISTER[id].lod, VOERTUIG_REGISTER[id].lod):
//   { grenzen: [g0, g1, ...], band, weg }
//   niveau 0 (het volle model) tot g0 m van de camera, niveau 1 tot g1, ... en het laatste niveau daarna;
//   band: de breedte (m) van de overgang rond elke grens: daarin staan beide niveaus er met een schermdeur-dither (aanvullende
//         patronen: elke pixel komt van precies één niveau), zodat er niets springt en er geen toestand nodig is;
//   weg:  (optioneel) voorbij deze afstand is het model weg, met dezelfde dither-band (kleine props); zonder weg blijft het
//         laatste niveau staan (een voertuig ruimt de wereld zelf op).
// Bedoeld als centrale vorm: een algemeen LOD-systeem (perf-ultra-23-11) kan deze opgave en lodChoice overnemen.

export const LOD_BAND = 6; // m: de standaardbreedte van een overgang

// Controleert een opgave; null als hij klopt, anders de fout.
export function lodError(lod) {
  if (!lod || !Array.isArray(lod.grenzen) || !lod.grenzen.length) return 'geen grenzen';
  const band = lod.band ?? LOD_BAND;
  if (!(band > 0)) return 'band moet positief zijn';
  const g = lod.weg != null ? [...lod.grenzen, lod.weg] : lod.grenzen;
  for (let i = 0; i < g.length; i++) {
    if (!Number.isFinite(g[i]) || g[i] <= band / 2) return `grens ${i} (${g[i]}) ligt binnen de halve band`;
    if (i && g[i] - g[i - 1] <= band) return `grens ${i} ligt minder dan een band na de vorige`;
  }
  return null;
}

// Welk niveau op afstand d: { a, b, t }. a is het niveau dat er staat (of uitdooft), b het niveau dat erbij komt (-1: geen,
// bij `weg` is dat "niets"), t in [0, 1] hoe ver de overgang is. Buiten een band: b = -1 en t = 0. a = -1: het model is weg.
export function lodChoice(d, lod) {
  const g = lod.grenzen, band = lod.band ?? LOD_BAND, h = band / 2;
  const n = g.length; // er zijn n + 1 niveaus: 0..n
  if (!Number.isFinite(d) || d < 0) d = 0;
  for (let i = 0; i < n; i++) {
    if (d < g[i] - h) return { a: i, b: -1, t: 0 };
    if (d <= g[i] + h) return { a: i, b: i + 1, t: (d - (g[i] - h)) / band };
  }
  if (lod.weg != null) {
    if (d < lod.weg - h) return { a: n, b: -1, t: 0 };
    if (d <= lod.weg + h) return { a: n, b: -1, t: (d - (lod.weg - h)) / band, gone: true };
    return { a: -1, b: -1, t: 0, gone: true };
  }
  return { a: n, b: -1, t: 0 };
}

// De dither per niveau voor een choice: Map niveau -> { keep, complement }. keep is de drempel k in [0, 1]; het uitdovende niveau
// houdt de pixels met bayer < k, het inkomende (complement = true) de pixels met bayer >= k. Een niveau dat niet in de map staat,
// is onzichtbaar. Samen dekken a en b elke pixel precies één keer.
export function lodDither(choice) {
  const out = new Map();
  if (choice.a < 0) return out;
  const k = 1 - choice.t;
  out.set(choice.a, { keep: k, complement: false });
  if (choice.b >= 0) out.set(choice.b, { keep: k, complement: true });
  return out;
}

// Hoeveel niveaus een opgave heeft (grenzen + 1).
export const lodLevelCount = (lod) => (lod && lod.grenzen ? lod.grenzen.length + 1 : 1);

// ---- snelheidsafhankelijke wissel (#1423, #1548) ----
// Wie snel rijdt of vliegt loopt door een band van 8 m in een kwart seconde: de overgang springt dan in beeld. Daarom schuiven de
// grenzen bij snelheid naar buiten (het detail komt eerder) en wordt de band breder (de overgang duurt even lang in seconden).
// Factor 1 tot LOD_SPEED_FROM m/s, oplopend tot LOD_SPEED_MAX_FACTOR bij LOD_SPEED_TO m/s. De band groeit mee, nooit smaller.
export const LOD_SPEED_FROM = 10;          // m/s: tot hier verandert er niets
export const LOD_SPEED_TO = 35;            // m/s: hier is de factor op zijn grootst
export const LOD_SPEED_MAX_FACTOR = 1.4;   // grenzen en band hoogstens zoveel keer zo groot
const LOD_SPEED_STEP = 0.05;               // de factor wordt afgerond: een opgave per stap, geen nieuw object per beeld

export function lodSpeedFactor(speed) {
  const s = Number.isFinite(speed) ? Math.abs(speed) : 0;
  if (s <= LOD_SPEED_FROM) return 1;
  const f = 1 + (LOD_SPEED_MAX_FACTOR - 1) * Math.min(1, (s - LOD_SPEED_FROM) / (LOD_SPEED_TO - LOD_SPEED_FROM));
  return Math.round(f / LOD_SPEED_STEP) * LOD_SPEED_STEP;
}

// De opgave bij snelheid `speed`: dezelfde opgave bij factor 1, anders een gecachete kopie met grenzen, weg en band met de factor
// vermenigvuldigd. Een geldige opgave blijft geldig (alles schaalt even mee).
// #1460 (docs/RENDER-STREAMING.md laag 3): één selector op schermgrootte. De grenzen in de opgaven zijn gekozen voor het
// referentiebeeld (LOD_REF_FOCAL: 1080 px hoog, 60 graden verticaal); een smaller beeldveld (richtkijker) of een groter scherm
// laat een model groter ogen, dus schuiven de grenzen mee met de brandpuntsafstand in pixels (setLodScreen), binnen
// [LOD_SCREEN_MIN, LOD_SCREEN_MAX]. De adaptieve regelaar (qualitygovernor.js) zet setLodBias: < 1 = eerder een lager niveau.
// De bias raakt `weg` niet: wat verdwijnt, verdwijnt niet eerder (de ondergrenzen van ADR 0079). ?perfoff=lodscherm: factor 1.
export const LOD_REF_FOCAL = 1080 / (2 * Math.tan(Math.PI / 6));
export const LOD_SCREEN_MIN = 0.75, LOD_SCREEN_MAX = 2;
let lodBias = 1, lodScreen = 1;
export function setLodBias(b) { lodBias = Number.isFinite(b) ? Math.min(1, Math.max(0.5, b)) : 1; }
export function setLodScreen(focalPx, off = false) {
  lodScreen = off || !(focalPx > 0) ? 1 : Math.min(LOD_SCREEN_MAX, Math.max(LOD_SCREEN_MIN, focalPx / LOD_REF_FOCAL));
}
export const lodBiasNow = () => lodBias;
export const lodScreenNow = () => lodScreen;
// the factor on the level edges: speed x screen x bias, rounded to the step (one cached spec per step, no new object per frame)
// minScreen (spec.schermMin, #1548): soorten waarvan het volle model op een klein beeld niet eerder mag wegvallen. Voertuigen: bij 720 CSS-px
// (1080p met 150% Windows-schaling) viel hun binnenkant en losse delen anders al op ca. 28 m weg. De bias van de regelaar blijft gelden.
export function lodEdgeFactor(speed, minScreen = 0) {
  return Math.round((lodSpeedFactor(speed) * Math.max(lodScreen, minScreen) * lodBias) / LOD_SPEED_STEP) * LOD_SPEED_STEP;
}

const speedSpecs = new WeakMap();
export function lodSpecAtSpeed(lod, speed) {
  const f = lodEdgeFactor(speed, lod.schermMin);
  if (f === 1) return lod;
  let per = speedSpecs.get(lod);
  if (!per) speedSpecs.set(lod, per = new Map());
  const key = Math.round(f / LOD_SPEED_STEP) * 1000 + Math.round(lodBias * 100);
  let out = per.get(key);
  if (!out) {
    // the band never gets narrower than its spec (a short band jumps); `weg` follows speed and screen, not the bias
    out = { ...lod, grenzen: lod.grenzen.map((g) => g * f), band: (lod.band ?? LOD_BAND) * Math.max(1, f) };
    if (lod.weg != null) out.weg = lod.weg * Math.max(f / lodBias, 1e-3);
    per.set(key, out);
  }
  return out;
}
