// Echte fauna per plek (#1460, onderdeel 'dieren uit GBIF'): een 1 km-raster met waarnemingsdichtheid per soortgroep
// (game/data/fauna_grid.json, gebouwd door scripts/data/fauna_grid_bouw.mjs uit open GBIF-records, alleen CC0 en CC-BY)
// en een plan dat per plek en habitat kiest welke soorten en hoeveel er staan.
//
// Puur en Node-safe: geen THREE, geen Math.random. Dezelfde plek op dezelfde speeldag geeft altijd dezelfde dieren, dus
// bij Samen spelen zien alle spelers hetzelfde zonder netwerkbericht (gedeelde speeltijd en seed). De wereldlaag komt
// binnen via callbacks (isBlocked, habitatAt), zodat gebouwen, wegen en water buiten dit bestand blijven.
//
// Dichtheidsklassen: 0 = geen waarneming; 1..4 = kwantielband van de niet-lege cellen van die soortgroep (40/30/20/10 %).
// De klasse zegt hoe vaak de groep daar gezien is, niet hoeveel dieren er staan: het spel kiest de aantallen zelf.
import { mulberry32 } from './rng.js';

export const FAUNA_CEL_M = 1000;

// Habitats waarmee de wereldlaag een plek kan beschrijven.
export const HABITATS = ['kust', 'wad', 'weide', 'water', 'sloot', 'bos', 'wierde', 'dorp', 'bloeirand'];

// groep: habitats (waar de groep staat), soorten (kind-namen; de eerste is de standaard), grootte [min, max] bij klasse 1
// en klasse 4, kans per plek per klasse 1..4, uren [van, tot) of null, sizeScale voor ver weg.
// vleermuis is alleen 's avonds en 's nachts te zien; vlinders en libellen alleen overdag in de zomerwarmte.
export const FAUNA_GROEPEN = {
  zeehond: { habitats: ['wad', 'kust'], soorten: ['zeehond'], grootte: [2, 8], kans: [0.15, 0.3, 0.5, 0.75], uren: null, laagwater: true },
  gans: { habitats: ['weide'], soorten: ['gans'], grootte: [3, 14], kans: [0.1, 0.22, 0.4, 0.6], uren: null },
  meeuw: { habitats: ['kust', 'wad', 'water'], soorten: ['meeuw'], grootte: [2, 8], kans: [0.1, 0.2, 0.4, 0.6], uren: null },
  eend: { habitats: ['water', 'sloot'], soorten: ['eend', 'zwaan'], grootte: [2, 7], kans: [0.15, 0.3, 0.5, 0.7], uren: null },
  weidevogel: { habitats: ['weide'], soorten: ['kievit', 'grutto', 'tureluur', 'scholekster'], grootte: [1, 5], kans: [0.1, 0.22, 0.4, 0.6], uren: null },
  reiger: { habitats: ['sloot', 'water'], soorten: ['reiger'], grootte: [1, 1], kans: [0.12, 0.25, 0.4, 0.55], uren: [5, 22] },
  ooievaar: { habitats: ['dorp', 'weide', 'wierde'], soorten: ['ooievaar'], grootte: [1, 2], kans: [0.1, 0.2, 0.35, 0.5], uren: [6, 21] },
  lepelaar: { habitats: ['water', 'kust'], soorten: ['lepelaar'], grootte: [1, 3], kans: [0.1, 0.2, 0.35, 0.5], uren: [6, 21] },
  ree: { habitats: ['bos', 'wierde'], soorten: ['ree'], grootte: [1, 3], kans: [0.12, 0.25, 0.4, 0.55], uren: [4, 24] },
  haas: { habitats: ['weide'], soorten: ['haas'], grootte: [1, 2], kans: [0.1, 0.2, 0.35, 0.5], uren: null },
  vos: { habitats: ['wierde', 'weide'], soorten: ['vos'], grootte: [1, 1], kans: [0.05, 0.1, 0.18, 0.25], uren: null },
  vleermuis: { habitats: ['dorp', 'water', 'bos'], soorten: ['vleermuis'], grootte: [2, 6], kans: [0.15, 0.3, 0.5, 0.7], uren: [21, 29] },
  vlinder: { habitats: ['bloeirand', 'water'], soorten: ['vlinder'], grootte: [2, 8], kans: [0.15, 0.3, 0.5, 0.7], uren: [10, 19] },
  libel: { habitats: ['water', 'sloot'], soorten: ['libel'], grootte: [1, 5], kans: [0.15, 0.3, 0.5, 0.7], uren: [10, 19] },
};
export const FAUNA_GROEP_IDS = Object.keys(FAUNA_GROEPEN);

export const FAUNA_STANDAARD = {
  maxDieren: 24,              // dieren per aanroep (het scherm bepaalt het totaal door bezet mee te geven)
  spreiding: 24,              // m: de groep staat binnen deze straal rond de plek
  lodVol: 120,                // m: tot hier volledige groep
  lodVer: 350,                // m: tot hier de helft van de groep (lod 'ver')
  slaapAfstand: 600,          // m: verder weg slaapt de plek: leeg
  plekM: 48,                  // m: de plekken worden zo grof gehasht, zodat een kleine stap dezelfde dieren geeft
};

let DATA = null;

// Rijen: { "cy": [x0, "0120..."] }: voor rij cy begint het cijferrijtje bij cel x0, een cijfer per cel.
export function setFaunaData(data) { DATA = data && data.groepen ? data : null; }
export const faunaDataGeladen = () => DATA !== null;

// Het eigen bestand van het spel, zelfde pad in web en Electron (het spel haalt niets van buiten op).
export async function laadFaunaGrid(base) {
  const res = await fetch(new URL('data/fauna_grid.json', base || (typeof location !== 'undefined' ? location.href : 'file:///')).href);
  if (!res.ok) throw new Error('fauna_grid.json niet te laden');
  setFaunaData(await res.json());
  return DATA;
}

// 0..4 voor een soortgroep op een plek in het speelkader (meters). Zonder data of voor een onbekende groep 0.
export function faunaKlasse(groep, x, y) {
  const g = DATA && DATA.groepen[groep];
  if (!g) return 0;
  const cel = DATA.celMeter || FAUNA_CEL_M;
  const rij = g.rijen[Math.floor(y / cel)];
  if (!rij) return 0;
  const i = Math.floor(x / cel) - rij[0];
  if (i < 0 || i >= rij[1].length) return 0;
  return rij[1].charCodeAt(i) - 48;
}

// Met halo: de data is schaars (alleen records onder een open licentie), dus een cel naast een cel van klasse 4 krijgt hoogstens 2.
// faunaPlan gebruikt deze; faunaKlasse blijft de kale cel.
export function faunaKlasseHalo(groep, x, y) {
  const k = faunaKlasse(groep, x, y);
  if (k >= 4) return k;
  const c = (DATA && DATA.celMeter) || FAUNA_CEL_M;
  let buur = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) buur = Math.max(buur, faunaKlasse(groep, x + dx * c, y + dy * c));
  return Math.max(k, buur - 2);
}

// Laagwater op de Waddenzee, 0 (hoogwater) tot 1 (laagste laagwater). De bron is verwisselbaar: het getij (getij.js, getijHoogte)
// sluit hier aan met setZeeLaagwaterBron((speeldag, uur) => 0..1). Tot dan een gelijkmatig getij van 12,42 uur, zodat zeehonden al
// een ritme hebben; de waarde hangt alleen van de gedeelde speeltijd af, dus alle spelers zien hetzelfde.
let laagBron = (speeldag, uur) => 0.5 + 0.5 * Math.cos(((speeldag * 24 + uur) / 12.42) * Math.PI * 2);
export function setZeeLaagwaterBron(fn) { if (typeof fn === 'function') laagBron = fn; }
export const zeeLaagwaterNu = (speeldag, uur) => Math.max(0, Math.min(1, laagBron(speeldag, uur)));

// De klassen van alle groepen op een plek, handig voor een foutenzoeker of een debugscherm.
export function faunaKlassen(x, y) {
  const o = {};
  for (const id of FAUNA_GROEP_IDS) o[id] = faunaKlasse(id, x, y);
  return o;
}

function hash32(a, b, c, d) {
  let h = 2166136261;
  for (const v of [a, b, c, d]) {
    h ^= (v | 0) >>> 0;
    h = Math.imul(h, 16777619) >>> 0;
    h ^= h >>> 13;
    h = Math.imul(h, 0x5bd1e995) >>> 0;
  }
  return (h ^ (h >>> 15)) >>> 0;
}

const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// Is dit uur binnen het venster van de groep? uren [van, tot) mag boven 24 doorlopen (21..29 = 21 tot 05 uur).
export function uurActief(uren, uur) {
  if (!uren) return true;
  const u = ((uur % 24) + 24) % 24;
  return (u >= uren[0] && u < uren[1]) || (u + 24 >= uren[0] && u + 24 < uren[1]);
}

// Welke dieren staan er bij (x, y)?
//   habitat: een habitat of lijst habitats die op deze plek voorkomen (zie HABITATS).
//   speeldag: geheel getal (de gedeelde speeldag); verandert de dag, dan verschuiven de groepen.
//   opties: { uur (0..24, standaard 12), zeeLaagwater (0..1; 1 = laagste laagwater, ontbreekt = 0, dus geen zeehonden),
//             isBlocked(x, y) -> bool (gebouw, weg, water waar het dier niet kan), habitatAt(x, y) -> habitat | lijst,
//             maxDieren, bezet (al getekend), kijker {x, y}, lodVol, lodVer, slaapAfstand, slaap (true = alles slaapt),
//             spreiding, plekM }
// Geeft [{ groep, soort, x, y, lod: 'vol' | 'ver', klasse }], hoogstens maxDieren - bezet, dichtstbij eerst.
export function faunaPlan(x, y, habitat, speeldag, opties = {}) {
  const o = { ...FAUNA_STANDAARD, ...opties };
  const ruimte = o.maxDieren - (o.bezet || 0);
  if (ruimte <= 0 || o.slaap || !DATA) return [];
  const kijker = o.kijker || null;
  const afstand = kijker ? Math.hypot(x - kijker.x, y - kijker.y) : 0;
  if (afstand > o.slaapAfstand) return [];                       // slaapstand: buiten beeld rekenen we niets uit
  const lod = afstand <= o.lodVol ? 'vol' : 'ver';
  const half = afstand > o.lodVol;
  const hab = Array.isArray(habitat) ? habitat : [habitat];
  const uur = o.uur == null ? 12 : o.uur;
  const laag = o.zeeLaagwater || 0;
  const px = Math.floor(x / o.plekM), py = Math.floor(y / o.plekM);
  const out = [];
  let gi = 0;
  for (const id of FAUNA_GROEP_IDS) {
    const def = FAUNA_GROEPEN[id];
    const idx = gi++;
    if (!def.habitats.some((h) => hab.includes(h))) continue;
    if (!uurActief(def.uren, uur)) continue;
    const klasse = o.halo === false ? faunaKlasse(id, x, y) : faunaKlasseHalo(id, x, y);
    if (klasse <= 0) continue;                                    // alleen waar de data de groep toont
    let kans = def.kans[klasse - 1];
    if (def.laagwater) kans *= smooth(0.45, 0.8, laag);          // zeehonden alleen op de plaat bij laag water
    const rng = mulberry32(hash32(px, py, speeldag | 0, idx + 1));
    const dobbel = rng(), soortRoll = rng(), grootteRoll = rng();
    if (dobbel >= kans) continue;
    const [lo, hi] = def.grootte;
    let n = Math.round(lo + (hi - lo) * ((klasse - 1) / 3) * (0.5 + 0.5 * grootteRoll));
    if (half) n = Math.max(1, Math.ceil(n / 2));
    const soort = def.soorten[Math.min(def.soorten.length - 1, Math.floor(soortRoll * def.soorten.length))];
    for (let k = 0; k < n; k++) {
      const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * o.spreiding;
      const dx = x + Math.cos(a) * r, dy = y + Math.sin(a) * r;
      if (o.isBlocked && o.isBlocked(dx, dy)) continue;
      if (o.habitatAt) {
        const h = o.habitatAt(dx, dy);
        const hl = Array.isArray(h) ? h : [h];
        if (!def.habitats.some((e) => hl.includes(e))) continue;
      }
      out.push({ groep: id, soort, x: dx, y: dy, lod, klasse });
    }
  }
  if (out.length > ruimte) {
    const kx = kijker ? kijker.x : x, ky = kijker ? kijker.y : y;
    out.sort((a, b) => Math.hypot(a.x - kx, a.y - ky) - Math.hypot(b.x - kx, b.y - ky));
    out.length = ruimte;
  }
  return out;
}

// De gedeelde speeltijd zoals het spel hem nu heeft (faunainstances3d.js zet hem eens per scan), voor code die geen wereld in handen heeft.
const klok = { dag: 0, uur: 12 };
export function zetFaunaKlok(dag, uur) { klok.dag = dag | 0; klok.uur = uur; }
export const faunaLaagwaterNu = () => zeeLaagwaterNu(klok.dag, klok.uur);

// Een weegfactor 0..1.5 voor bestaande spawnregels (provinceanimals.js): hoe sterk de data de groep op deze plek toont.
// Zonder data blijft het spel zoals het was (1); met data is een plek zonder waarneming iets minder waarschijnlijk (0.5).
export function faunaGewicht(groep, x, y) {
  if (!DATA) return 1;
  const k = faunaKlasse(groep, x, y);
  return [0.5, 0.8, 1, 1.25, 1.5][k];
}

// --- wat faunainstances3d.js tekent: soort -> { vorm, schaal, kleur (0xRRGGBB, door dsWereld), vliegt } ---------------------
// Alleen groepen waarvoor het spel geen eigen model heeft; gans, meeuw, eend, reiger, zeehond, ree, haas en vos zijn de
// bestaande dieren van wildlife.js (daar stuurt de data alleen de kans, zie provinceanimals.js en wildlife.js).
export const FAUNA_VORMEN = {
  kievit: { vorm: 'kleinvogel', schaal: 0.95, kleur: 0x26332f, vliegt: false },
  grutto: { vorm: 'kleinvogel', schaal: 1.15, kleur: 0xb08a5c, vliegt: false },
  tureluur: { vorm: 'kleinvogel', schaal: 0.95, kleur: 0x8f7258, vliegt: false },
  scholekster: { vorm: 'kleinvogel', schaal: 1.05, kleur: 0x2a2a30, vliegt: false },
  ooievaar: { vorm: 'langpoot', schaal: 1.0, kleur: 0xe9e6dc, vliegt: false },
  lepelaar: { vorm: 'langpoot', schaal: 0.8, kleur: 0xf2f0e8, vliegt: false },
  vlinder: { vorm: 'vlinder', schaal: 1.0, kleur: 0xe8b83c, vliegt: true },
  libel: { vorm: 'libel', schaal: 1.0, kleur: 0x3f8fb8, vliegt: true },
  vleermuis: { vorm: 'vleermuis', schaal: 1.0, kleur: 0x2c2630, vliegt: true },
};

// De plekken (ankers van de plannen) rond een punt: een vast raster van stap meter, dichtstbij eerst. Een vast raster, zodat
// dezelfde plek bij elke scan dezelfde dieren geeft en niets springt als de speler een meter loopt.
export function faunaPlekken(px, py, straal, stap = FAUNA_STANDAARD.plekM) {
  const out = [];
  const i0 = Math.floor((px - straal) / stap), i1 = Math.floor((px + straal) / stap);
  const j0 = Math.floor((py - straal) / stap), j1 = Math.floor((py + straal) / stap);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
    const x = (i + 0.5) * stap, y = (j + 0.5) * stap;
    const d = Math.hypot(x - px, y - py);
    if (d <= straal) out.push({ x, y, d });
  }
  return out.sort((a, b) => a.d - b.d);
}
