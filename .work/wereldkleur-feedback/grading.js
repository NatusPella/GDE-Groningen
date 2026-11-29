// Gegenereerd door scripts/world/wereldkleur_feedback.mjs uit game/js/worldcolormode.js, worldpalette.js en worldgrade.js (ongewijzigd ingepakt).
const M_worldcolormode = (() => {
const { KEYS } = {"KEYS":{ settings: 'gde-settings' }};
// De stand van "Wereldkleur" (Instellingen > Beeld, 21-11): uit, subtiel (standaard) of drukwerk (sterker). Blad zonder THREE en DOM,
// zodat worldpalette.js (de materiaalkleuren, vastgelegd bij het bouwen) en worldgrade.js (licht, mist en nabewerking, elk beeld)
// dezelfde keuze lezen. De stand is lokaal per speler (bij Samen spelen niet gesynchroniseerd) en staat in gde-settings.

const WORLD_COLOR_MODES = ['uit', 'subtiel', 'drukwerk'];
const WORLD_COLOR_DEFAULT = 'subtiel';

// Per stand: de menging van de materiaalkleuren met de inkten (worldpalette.js; subtiel is het besluit van 21-11, 0,4) en de sterkte
// van de lichtgrading (worldgrade.js: 1 = de waarden in de dataset, 0 = niets).
const WORLD_COLOR_STRENGTH = Object.freeze({
  uit: { meng: 0, grade: 0 },
  subtiel: { meng: 0.4, grade: 1 },
  drukwerk: { meng: 0.65, grade: 1.8 },
});

const worldColorLabel = (mode) => ({ uit: 'Uit', subtiel: 'Subtiel', drukwerk: 'Drukwerk' }[mode] || 'Subtiel');

function cleanWorldColor(v) {
  return WORLD_COLOR_MODES.includes(v) ? v : WORLD_COLOR_DEFAULT;
}

// De opgeslagen stand, rechtstreeks uit de opslag gelezen (de materiaalkleuren worden vastgelegd voordat de instellingen klaar zijn).
// Zonder opslag (Node, tests) of met een kapot bestand: de standaard. Schrijft nooit.
function storedWorldColor(storage = (typeof window !== 'undefined' ? window.localStorage : null)) {
  try {
    const raw = storage && storage.getItem(KEYS.settings);
    if (!raw) return WORLD_COLOR_DEFAULT;
    const s = JSON.parse(raw);
    return cleanWorldColor(s && s.worldColor);
  } catch (e) { return WORLD_COLOR_DEFAULT; }
}

return { WORLD_COLOR_MODES, WORLD_COLOR_DEFAULT, WORLD_COLOR_STRENGTH, worldColorLabel, cleanWorldColor, storedWorldColor };
})();
const M_worldpalette = (() => {
const { FLAGS } = {"FLAGS":{}};
const { WORLD_COLOR_STRENGTH, storedWorldColor } = M_worldcolormode;
// De ene wereldpalet-module (21-11, ADR 0040): trekt de kleuren van de 3D-wereld SUBTIEL naar de vijf inkten van het designsysteem
// (papier, inkt, bordgroen, zomergeel, misdrukroze) en kent één regelaar, WERELD_DS_MENG (0 = het oude palet, 1 = volledig).
// Kleur is gratis: dit is een pure functie over een hex, aangeroepen waar een kleur wordt vastgelegd (GeoBuilder, habboMaterial,
// grasbasis, boomkroon, wegdek, water, kaartpalet). Geen extra materiaal, programma of drawcall; de wereldcache blijft geldig.
// Blad: geen THREE, geen DOM nodig (Node-scripts als province_map lezen mapstyle.js, dat deze module leest).
//
// Regels die de test bewaakt (worldpalette_test.mjs):
// - de helderheid (luma) van een kleur blijft behouden bij elke rol behalve accent en papier: wegen, stoepen en gevaren houden hun contrast;
// - bij meng 0 is de uitkomst gelijk aan de invoer; de uitkomst is deterministisch en blijft binnen 0x000000..0xffffff;
// - geen wintertint: alleen warme, groene en inktblauwe doelen, geen wit en geen kou.

// De inkten van het designsysteem (gelijk aan ds-tokens.css en kaartkleuren.js) plus het ene inktblauwgroen van het water.
const WERELD_INKTEN = Object.freeze({
  papier: 0xf3ead3, inkt: 0x1d1b17, bord: 0x0e6b3c, geel: 0xf9c80e, roze: 0xe8505b,
  bordzacht: 0x5e9771, // bordgroen met papier gemengd (35%): het doel van gras en loof, zodat groen gedempt wordt in plaats van verzadigder
  water: 0x1f4654, // inktblauwgroen: tussen bordgroen en een rustig blauw; het designsysteem kent geen blauw, de wereld heeft water nodig
});

// Standaard subtiel (besluit 21-11: 0,4, zie docs/WERELDKLEUREN-21-11.md). Vergelijken: ?dswereld=0 (oud) en ?dswereld=1 (volledig).
const WERELD_DS_MENG = 0.4;

// Per rol: het doel, de maximale menging bij meng 1, en of de helderheid behouden blijft.
const WERELD_ROLLEN = Object.freeze({
  bouw: { doel: 'papier', w: 0.8, luma: true },   // gevels, bakstenen, daken: warmer en minder verzadigd, crème ondertoon
  steen: { doel: 'papier', w: 0.6, luma: true },  // stoep, straatsteen, grijs beton: een warme papiertoon
  weg: { doel: 'inkt', w: 0.6, luma: true },      // asfalt: warm inktgrijs in plaats van koud blauwgrijs
  donker: { doel: 'inkt', w: 0.9, luma: true },   // bijna zwart wordt inkt, geen puur zwart
  groen: { doel: 'bordzacht', w: 0.7, luma: true },    // gras en loof: gedempter en consistenter richting bordgroen
  loof: { doel: 'bordzacht', w: 0.55, luma: true },    // boomkronen: iets minder, zodat soorten herkenbaar blijven
  water: { doel: 'water', w: 0.8, luma: true },   // inktblauwgroen, minder neon
  blauw: { doel: 'water', w: 0.6, luma: true },   // glas, schaduwtint
  papier: { doel: 'papier', w: 0.8, luma: false }, // wit (wegmarkering, kozijn) wordt papier
  // gerichte accenten (luifels, markers): geel is 'volg dit' en blijft gereserveerd, dus ook bij Drukwerk trekt de wereld hooguit 0,25 naar het geel
  geel: { doel: 'geel', w: 0.5, luma: true, max: 0.25 },
  roze: { doel: 'roze', w: 0.5, luma: true, max: 0.3 },
});

let _meng = null;
// De huidige menging: ?dswereld=0..1 in de URL (browser en Electron), anders de stand van Instellingen > Beeld > Wereldkleur
// (uit 0, subtiel 0,4 = WERELD_DS_MENG, drukwerk 0,65; worldcolormode.js). De materiaalkleuren liggen vast bij het bouwen: een
// nieuwe stand werkt dus na een herstart; licht en nabewerking (worldgrade.js) volgen meteen.
function wereldMeng() {
  if (_meng !== null) return _meng;
  let m = WORLD_COLOR_STRENGTH[storedWorldColor()].meng;
  const v = FLAGS.dswereld;
  if (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v))) m = Number(v);
  _meng = Math.max(0, Math.min(1, m));
  return _meng;
}
// Voor tests en vergelijkbeelden: zet de menging (null = weer uit de URL lezen).
function setWereldMeng(m) { _meng = m === null ? null : Math.max(0, Math.min(1, Number(m))); _cache.clear(); }

const _cache = new Map();
const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const pack = (r, g, b) => (Math.round(Math.max(0, Math.min(255, r))) << 16) | (Math.round(Math.max(0, Math.min(255, g))) << 8) | Math.round(Math.max(0, Math.min(255, b)));
const wereldLuma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b; // 0..255 op de sRGB-waarden

// Het doel op dezelfde helderheid als de bron, gemeten in lineair licht (de relatieve luminantie van de contrastregels van WCAG): schaal,
// begrens, vul het tekort op. Voorheen op de sRGB-waarden gemeten; dan werd een donkerrode steen bij het mengen tot 30% lichter in
// luminantie en verloor hij contrast tegen lichte markers (docs/WERELDKLEUR-21-11.md, worldgrade_test).
const toLin = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const fromLin = (v) => { const c = Math.max(0, Math.min(1, v)); return 255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055); };
const linY = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b; // op lineaire waarden 0..1
function matchLuma(t, srcRgb) {
  const Y = linY(toLin(srcRgb[0]), toLin(srcRgb[1]), toLin(srcRgb[2]));
  const lt = t.map(toLin);
  const yt = linY(lt[0], lt[1], lt[2]) || 1e-6;
  let o = lt.map((v) => v * Y / yt);
  for (let i = 0; i < 4; i++) {
    o = o.map((v) => Math.max(0, Math.min(1, v)));
    const d = Y - linY(o[0], o[1], o[2]);
    if (Math.abs(d) < 0.0005) break;
    o = o.map((v) => v + d);
  }
  return o.map(fromLin);
}

// De rol van een kleur, afgeleid van tint, verzadiging en helderheid (vloeiende drempels zijn niet nodig: de verschillen tussen rollen zijn klein).
function wereldRol(hex) {
  const [r, g, b] = rgb(hex);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), c = mx - mn;
  const L = wereldLuma(r, g, b);
  const S = mx ? c / mx : 0;
  let h = 0;
  if (c) {
    if (mx === r) h = ((g - b) / c) % 6; else if (mx === g) h = (b - r) / c + 2; else h = (r - g) / c + 4;
    h = (h * 60 + 360) % 360;
  }
  if (S > 0.55 && L > 50) { // verzadigd: alleen geel en rood/roze krijgen een zachte trek, de rest (politieblauw, groen licht) blijft
    if (h >= 35 && h <= 70) return 'geel';
    if (h <= 20 || h >= 335) return 'roze';
    return null;
  }
  if (L < 40 && S < 0.45) return 'donker';
  if (h >= 70 && h < 170 && S > 0.12) return 'groen';
  if (h >= 170 && h < 260 && S > 0.08) return 'blauw';
  if (S < 0.1) return 'steen';
  return 'bouw';
}

// De hoofdfunctie: een hex (0xRRGGBB) naar de wereldkleur. rol 'auto' (standaard) leidt de rol af; een vaste rol (zie WERELD_ROLLEN) forceert hem.
// meng is optioneel (voor tests, de kleurplaat en het vergelijken); anders wereldMeng().
function dsWereld(hex, rol = 'auto', meng = null) {
  if (typeof hex !== 'number' || !Number.isFinite(hex)) return hex;
  const m = meng === null ? wereldMeng() : Math.max(0, Math.min(1, meng));
  if (m <= 0) return hex;
  const key = `${hex}|${rol}|${m}`;
  const hit = _cache.get(key);
  if (hit !== undefined) return hit;
  const r = rol === 'auto' ? wereldRol(hex) : rol;
  const spec = r && WERELD_ROLLEN[r];
  let out = hex;
  if (spec) {
    const s = rgb(hex);
    let t = rgb(WERELD_INKTEN[spec.doel]);
    if (spec.luma) t = matchLuma(t, s);
    const k = Math.min(spec.max === undefined ? 1 : spec.max, m * spec.w);
    out = pack(s[0] + (t[0] - s[0]) * k, s[1] + (t[1] - s[1]) * k, s[2] + (t[2] - s[2]) * k);
  }
  if (_cache.size > 20000) _cache.clear();
  _cache.set(key, out);
  return out;
}

// '#rrggbb' of 'rgba(r, g, b, a)' (de kaartpaletten) door dezelfde regels; de alfa blijft.
function dsWereldCss(css, rol = 'auto', meng = null) {
  if (typeof css !== 'string') return css;
  let m = /^#([0-9a-fA-F]{6})$/.exec(css);
  if (m) return '#' + dsWereld(parseInt(m[1], 16), rol, meng).toString(16).padStart(6, '0');
  m = /^rgba\(\s*(\d+),\s*(\d+),\s*(\d+),\s*([0-9.]+)\s*\)$/.exec(css);
  if (m) {
    const o = dsWereld(pack(+m[1], +m[2], +m[3]), rol, meng);
    return `rgba(${(o >> 16) & 255}, ${(o >> 8) & 255}, ${o & 255}, ${m[4]})`;
  }
  return css;
}

// De kleurplaat (docs/WERELDKLEUREN-21-11.md): de hoofdkleuren per categorie, met de rol waarmee ze door de wereld lopen.
const WERELD_KLEURPLAAT = Object.freeze({
  'Gevels en bakstenen': { rol: 'auto', kleuren: { baksteenrood: 0x8f4634, baksteenoranje: 0xa9623f, donkerbaksteen: 0x6e3a2c, bruinbaksteen: 0x7d4b37, geelbaksteen: 0xb08a5e, pleisterwit: 0xe3ddd0, crème: 0xd6cab0, roze: 0xc2a293, mint: 0xa3b2a0, okergeel: 0xcfb46c } },
  'Daken': { rol: 'auto', kleuren: { terracotta: 0x8a4a33, leisteen: 0x464b52, bruinrood: 0x5b3a2e, blauwgrijs: 0x3e4449, industrie: 0x5a5d60 } },
  'Wegdek en stoep': { rol: 'auto', kleuren: { 'asfalt hoofdweg': 0x57595c, 'asfalt gewoon': 0x4b4d50, fietspad: 0x823b2d, 'klinker rood': 0x6c4236, 'klinker grijs': 0x7a766e, tegels: 0x837e74, stoep: 0x7b776d, grind: 0x9a8f78 } },
  'Gras en velden': { rol: 'auto', kleuren: { park: 0x4f7234, weide: 0x557434, bos: 0x405e2c, gazon: 0x4a6c31, 'droog gras': 0x9c9153, mos: 0x3b5a2c, rand: 0x3b5529 } },
  'Bomen': { rol: 'auto', kleuren: { linde: 0x4f7d3a, plataan: 0x5d8a42, eik: 0x48703a, beuk: 0x527a33, es: 0x6a9148, populier: 0x6a9352, wilg: 0x82a35e, den: 0x2e4d2a, kers: 0xe58fb4, 'stam eik': 0x4a3a2c } },
  'Water': { rol: 'auto', kleuren: { diep: 0x0b2420, ondiep: 0x2c4a38, kroos: 0x5d7f2c, schuim: 0xb9c2b0 } },
  'Voertuigen en kleine props': { rol: 'auto', kleuren: { 'luifel groen': 0x2f5a3a, 'luifel rood': 0x7a2424, 'luifel geel': 0x8a6a2a, 'parasol rood': 0x8f2f2a, 'kraam geel': 0xc99a3a, 'kleur metaal': 0x7b7e82, 'zwart plastic': 0x232323, 'hout midden': 0x8a6440 } },
  'Lucht en licht (zon hoog, bijna avond)': { rol: 'auto', kleuren: { 'zon hoog': 0xfff4e2, 'zenit hoog': 0x3a78c4, 'horizon hoog': 0xc8d9e2, 'mist hoog': 0xc6d4dc, 'horizon avond': 0xf1ae74, 'mist avond': 0xd9a67e, 'schaduwtint hoog': 0xf6f6f6, 'schaduwtint avond': 0xd6eaf2 } },
  'Kaart (minikaart)': { rol: 'auto', kleuren: { weide: 0x3e4c39, park: 0x5a8445, water: 0x3a86a8, weg: 0xa8ada2, gebouw: 0xb98a6a, bos: 0x34562c } },
});

return { WERELD_INKTEN, WERELD_DS_MENG, WERELD_ROLLEN, wereldMeng, setWereldMeng, wereldLuma, wereldRol, dsWereld, dsWereldCss, WERELD_KLEURPLAAT };
})();
const M_worldgrade = (() => {
const { WERELD_INKTEN } = M_worldpalette;
const { WORLD_COLOR_STRENGTH } = M_worldcolormode;
// De kleurgrading van de wereld (21-11, ADR 0040, issue "Wereldkleur"): een SUBTIELE, herkenbare kleurtaal die aansluit bij het
// designsysteem (zeefdruk): warme papierachtige lichten, inktachtige schaduwen, een tikje gedempt, in de schaduw een hint van raster en
// over het beeld een lichte papierkorrel. Pure rekenmodule (geen THREE, geen DOM): de dataset hieronder verwijst naar de inkten van
// worldpalette.js (de tokens van het designsysteem), de functies leveren getallen; worldgrade3d.js past ze toe op het licht en op de
// nabewerking, worldgrade_test.mjs en scripts/world/wereldkleur_grading.mjs gebruiken dezelfde wiskunde voor tests en voor-en-na-beelden.
//
// Waar het zit (en wat het kost):
// - materiaalkleuren: worldpalette.js (per rol een gewicht; de stand bepaalt de menging). Gratis, vastgelegd bij het bouwen.
// - licht (Midden en hoger): saturatie, contrast, schaduw- en lichttint, mist, horizon, zenit en grondweerkaatsing uit dit bestand,
//   in de bestaande lichtkleuren (computeLighting) en de bestaande grade-pass. Nul extra passes, nul extra shaderwerk.
// - raster en korrel (alleen Hoog en Ultra): 2 extra uniforms en ongeveer 12 ALU-instructies in de bestaande grade-pass. Geen extra pass.
// - Laag: alleen de materiaalkleuren; de grade-pass bestaat daar niet en blijft ook zo.

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
const pack = (r, g, b) => (Math.round(clamp(r, 0, 255)) << 16) | (Math.round(clamp(g, 0, 255)) << 8) | Math.round(clamp(b, 0, 255));
const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Het dagprofiel per zonshoogte (graden; dezelfde sleutels als KEYS in daynight.js, zodat de overgang vloeiend is). Alle waarden zijn
// de bijdrage bij sterkte 1 (Subtiel); een stand met sterkte 1,8 (Drukwerk) schaalt ze op, Uit schaalt ze naar niets.
//  papier: hoeveel van het papier-wit in het licht (de lichttint: zon en lucht lijken op bedrukt papier, niet op een scherm)
//  inkt:   hoeveel inktblauwgroen in de schaduwtint (de schaduw is gedrukte inkt, geen zwart)
//  sat:    de verzadiging wordt dit minder (0,04 = 4% gedempt); nooit meer verzadigd dan de wereld al was
//  con:    het contrast wordt dit hoger (de inkt staat strak)
//  mist:   hoeveel papier in de mist en de horizon (op dezelfde helderheid)
//  zenit:  hoeveel inktblauw in de zenit (de lucht wordt inktiger, niet bleker)
//  grond:  hoeveel papier in de grondweerkaatsing (warme teruggekaatste straat)
//  raster, korrel: de nabewerking in de schaduw en over het beeld (alleen Hoog en Ultra)
const GRADE_DAYPARTS = Object.freeze([
  { e: 60, naam: 'middag', papier: 0.34, inkt: 0.08, sat: 0.04, con: 0.015, mist: 0.12, zenit: 0.10, grond: 0.12, raster: 1, korrel: 1 },
  { e: 30, naam: 'ochtend', papier: 0.40, inkt: 0.08, sat: 0.04, con: 0.015, mist: 0.12, zenit: 0.10, grond: 0.12, raster: 1, korrel: 1 },
  { e: 14, naam: 'gouden uur', papier: 0.45, inkt: 0.06, sat: 0.03, con: 0.015, mist: 0.10, zenit: 0.09, grond: 0.10, raster: 1, korrel: 1 },
  { e: 6, naam: 'avond', papier: 0.35, inkt: 0.04, sat: 0.02, con: 0.01, mist: 0.06, zenit: 0.07, grond: 0.07, raster: 0.8, korrel: 1 },
  { e: 1, naam: 'avond', papier: 0.25, inkt: 0.03, sat: 0.02, con: 0.01, mist: 0.04, zenit: 0.06, grond: 0.05, raster: 0.5, korrel: 0.9 },
  { e: -3, naam: 'schemering', papier: 0.15, inkt: 0.04, sat: 0, con: 0, mist: 0, zenit: 0.04, grond: 0.03, raster: 0, korrel: 0.8 },
  { e: -7, naam: 'nacht', papier: 0.10, inkt: 0.05, sat: 0, con: 0, mist: 0, zenit: 0.03, grond: 0, raster: 0, korrel: 0.7 },
  { e: -12, naam: 'nacht', papier: 0.05, inkt: 0.05, sat: 0, con: 0, mist: 0, zenit: 0.02, grond: 0, raster: 0, korrel: 0.7 },
  { e: -25, naam: 'nacht', papier: 0, inkt: 0.05, sat: 0, con: 0, mist: 0, zenit: 0.02, grond: 0, raster: 0, korrel: 0.7 },
]);
const PROFILE_KEYS = ['papier', 'inkt', 'sat', 'con', 'mist', 'zenit', 'grond', 'raster', 'korrel'];

// Het weer (altijd zomer) verschuift het profiel: bewolkt en regen krijgen een warmer papier in plaats van een koud grijs, mist wordt
// papierachtig, onweer krijgt meer inkt. Alle ingangen 0..1 (world.weather: intensity, overcast, mist).
const GRADE_WEATHER = Object.freeze({
  overcast: { papier: 0.25, sat: 0.03 },
  mist: { mist: 0.25, papier: 0.10 },
  storm: { inkt: 0.04, korrel: 0.3 },
});

// Basisbeeld van de nabewerking (bij sterkte 1): rastersterkte (donkerder in de schaduw, 0,04 = 4%) en korrelamplitude (0,02 = 1% op en neer).
const GRADE_BASE = Object.freeze({ raster: 0.04, korrel: 0.02 });
const GRADE_HALFTONE_PITCH = 4; // schermpixels per rasterpunt
const GRADE_TINT_KEYS = Object.freeze({ licht: 'papier', schaduw: 'water' }); // de inkten (WERELD_INKTEN) waar de tinten naartoe gaan

// De dagdeelnaam bij een zonshoogte en uur (voor het verificatiedocument en de debuginfo).
function gradeDaypart(elevation, hour = 12) {
  if (elevation >= 30) return 'middag';
  if (elevation >= 14) return hour < 12 ? 'ochtend' : 'middag';
  if (elevation >= 5) return 'gouden uur';
  if (elevation >= 0) return 'avond';
  if (elevation >= -6) return 'schemering';
  return 'nacht';
}

// Het profiel bij een zonshoogte: lineair tussen de twee sleutels (continu in e).
function profileAt(elevation, out = {}) {
  const P = GRADE_DAYPARTS;
  const e = Number.isFinite(elevation) ? elevation : 30;
  let i = 0;
  while (i < P.length - 2 && e < P[i + 1].e) i++;
  const a = P[i], b = P[i + 1];
  const t = clamp((e - a.e) / (b.e - a.e), 0, 1);
  for (const k of PROFILE_KEYS) out[k] = lerp(a[k], b[k], t);
  return out;
}

// De tint als vermenigvuldigingsfactor: de inkt op dezelfde helderheid (alleen de kleurrichting), `amount` ver van wit (1,1,1).
// De uitkomst verandert de helderheid dus nauwelijks: het is kleur, geen belichting.
function tintFactor(inkHex, amount, out = [1, 1, 1]) {
  const c = rgb(inkHex);
  const l = luma(c[0], c[1], c[2]) || 1;
  for (let i = 0; i < 3; i++) out[i] = lerp(1, c[i] / l, amount);
  return out;
}

// Een hex naar een inkt op dezelfde helderheid gemengd (de rekensom van worldpalette.js matchLuma, hier eenvoudig en continu).
function mixLumaHex(hex, inkHex, k) {
  if (k <= 0) return hex;
  const s = rgb(hex), t = rgb(inkHex);
  const ls = luma(s[0], s[1], s[2]), lt = luma(t[0], t[1], t[2]) || 1;
  const o = [0, 0, 0];
  for (let i = 0; i < 3; i++) o[i] = lerp(s[i], t[i] * ls / lt, k);
  // begrens zonder de helderheid te laten zakken: vul het tekort bij
  for (let n = 0; n < 2; n++) {
    for (let i = 0; i < 3; i++) o[i] = clamp(o[i], 0, 255);
    const d = ls - luma(o[0], o[1], o[2]);
    if (Math.abs(d) < 0.5) break;
    for (let i = 0; i < 3; i++) o[i] += d;
  }
  return pack(o[0], o[1], o[2]);
}

const NEUTRAL = Object.freeze({
  actief: false, stand: 'uit', niveau: 'laag', dagdeel: 'middag',
  satMul: 1, conMul: 1, lichtMul: [1, 1, 1], schaduwMul: [1, 1, 1], mist: 0, zenit: 0, grond: 0, raster: 0, korrel: 0,
});
const gradeNeutral = () => ({ ...NEUTRAL, lichtMul: [1, 1, 1], schaduwMul: [1, 1, 1] });

// De hoofdfunctie: de parameters voor dit beeld.
//   ctx = { stand: 'uit'|'subtiel'|'drukwerk', niveau: 'laag'|'middel'|'hoog' (de kwaliteit van de nabewerking), elevation (graden),
//           hour, overcast, mist, storm (0..1), rustig (Rustig drukwerk), kleurenblind (een modus anders dan uit) }
// Per niveau: Laag niets (alleen de materiaalkleuren), Midden licht en kleur, Hoog en Ultra ook raster en korrel.
// Rustig drukwerk: geen raster en geen korrel, en niet sterker dan Subtiel. Kleurenblind: niet gedempt en geen raster.
function gradeParams(ctx, out = {}) {
  const spec = WORLD_COLOR_STRENGTH[ctx.stand];
  const level = ctx.niveau === 'hoog' || ctx.niveau === 'middel' ? ctx.niveau : 'laag';
  if (!spec || spec.grade <= 0 || level === 'laag') {
    Object.assign(out, gradeNeutral());
    out.stand = ctx.stand || 'uit';
    out.niveau = level;
    return out;
  }
  let sterkte = spec.grade;
  if (ctx.rustig) sterkte = Math.min(sterkte, 1);
  const p = profileAt(ctx.elevation, _p);
  const oc = clamp(ctx.overcast || 0, 0, 1), mi = clamp(ctx.mist || 0, 0, 1), st = clamp(ctx.storm || 0, 0, 1);
  const W = GRADE_WEATHER;
  const papier = p.papier + W.overcast.papier * oc + W.mist.papier * mi;
  const inkt = p.inkt + W.storm.inkt * st;
  const sat = p.sat + W.overcast.sat * oc;
  const mist = p.mist + W.mist.mist * mi;
  const korrel = p.korrel * (1 + W.storm.korrel * st);

  out.actief = true;
  out.stand = ctx.stand;
  out.niveau = level;
  out.dagdeel = gradeDaypart(ctx.elevation, ctx.hour);
  out.satMul = ctx.kleurenblind ? 1 : clamp(1 - sat * sterkte, 0.85, 1);
  out.conMul = clamp(1 + p.con * sterkte, 1, 1.06);
  out.lichtMul = tintFactor(WERELD_INKTEN.papier, clamp(papier * sterkte, 0, 0.8), out.lichtMul || [1, 1, 1]);
  out.schaduwMul = tintFactor(WERELD_INKTEN.water, clamp(inkt * sterkte, 0, 0.3), out.schaduwMul || [1, 1, 1]);
  out.mist = clamp(mist * sterkte, 0, 0.4);
  out.zenit = clamp(p.zenit * sterkte, 0, 0.3);
  out.grond = clamp(p.grond * sterkte, 0, 0.3);
  const postEffects = level === 'hoog' && !ctx.rustig;
  out.raster = postEffects && !ctx.kleurenblind ? GRADE_BASE.raster * p.raster * sterkte : 0;
  out.korrel = postEffects ? GRADE_BASE.korrel * korrel * sterkte : 0;
  return out;
}
const _p = {};

// De pseudo-ruis van de shader (postfx3d.js), hier voor de voor-en-na-beelden en de tests.
function gradeNoise(x, y) {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

// Het rasterpatroon (0..1): een gedraaid puntenraster op GRADE_HALFTONE_PITCH pixels, 0,5 gemiddeld, gelijk aan de shader.
function halftonePattern(x, y) {
  const k = (Math.PI * 2) / GRADE_HALFTONE_PITCH;
  const u = (x + y) * 0.70710678, v = (x - y) * 0.70710678;
  return 0.5 + 0.5 * Math.sin(u * k) * Math.sin(v * k);
}

// De grading op één pixel van het beeld (display-referred, 0..255 per kanaal): dezelfde wiskunde als de grade-pass. Alleen voor tests en voor
// de BENADERDE voor-en-na-beelden; het echte beeld rekent in de shader. (x, y) zijn schermpixels voor raster en korrel.
function gradePixel(c, p, x = 0, y = 0) {
  if (!p.actief) return [c[0], c[1], c[2]];
  let r = c[0] / 255, g = c[1] / 255, b = c[2] / 255;
  const l0 = luma(r, g, b);
  r = l0 + (r - l0) * p.satMul; g = l0 + (g - l0) * p.satMul; b = l0 + (b - l0) * p.satMul;
  r = (r - 0.5) * p.conMul + 0.5; g = (g - 0.5) * p.conMul + 0.5; b = (b - 0.5) * p.conMul + 0.5;
  const l = clamp(luma(r, g, b), 0, 1);
  const w = smooth(0.05, 0.75, l);
  r *= lerp(p.schaduwMul[0], p.lichtMul[0], w); g *= lerp(p.schaduwMul[1], p.lichtMul[1], w); b *= lerp(p.schaduwMul[2], p.lichtMul[2], w);
  if (p.raster > 0) {
    const m = (1 - smooth(0.05, 0.30, l)) * halftonePattern(x, y) * p.raster;
    r *= 1 - m; g *= 1 - m; b *= 1 - m;
  }
  if (p.korrel > 0) {
    const n = (gradeNoise(x, y) - 0.5) * p.korrel * (1 - 0.5 * l);
    r += n; g += n; b += n;
  }
  return [clamp(r, 0, 1) * 255, clamp(g, 0, 1) * 255, clamp(b, 0, 1) * 255];
}

return { GRADE_DAYPARTS, GRADE_WEATHER, GRADE_BASE, GRADE_HALFTONE_PITCH, GRADE_TINT_KEYS, gradeDaypart, profileAt, tintFactor, mixLumaHex, gradeNeutral, gradeParams, gradeNoise, halftonePattern, gradePixel };
})();
window.GRADEMOD = { ...M_worldpalette, ...M_worldgrade, ...M_worldcolormode };
