// De vier leeftijdscategorieën van de figuren (besluit eigenaar 19-12, #1460), pure module zonder three of DOM:
//   kind       Kind/Tiener, één categorie met een leeftijdsmaat t 0..1 (ongeveer 6 tot 17 jaar): kind 1,15-1,45 m, tiener 1,50-1,78 m
//   student    18 tot 27 jaar (ook Tammo en Tessa, 24: ze blijven jongvolwassen volgens hun dossier)
//   volwassen  28 tot 64 jaar
//   bejaard    65 jaar en ouder
// Eén bron voor: lengtebereik, proporties, gang en tempo, kapsel- en haarkleurverdeling, gezichtsdetail, bril- en hoedenkans, rekwisieten, stemgroep
// en de kledingpools (de `leeftijden`-sleutel voor clothingdata.js). De oude waarden 'young' | 'adult' | 'old' (en 'child') blijven werken:
// migreerLeeftijd zet ze om en `legacyVan` geeft de oude naam terug voor code die er nog op vergelijkt (torsoshape, modularlooks, vehiclehit).
// Samen spelen: een NPC krijgt zijn categorie uit zijn zaad (deterministisch); de gastheer stuurt de categorie mee in het uiterlijkbericht (coopextra.js)
// zodat een gast hetzelfde ziet, ook als de verdeling van zijn plek en tijd anders uitvalt. De maat t van een kind volgt altijd uit het zaad.

export const CATEGORIEEN = Object.freeze(['kind', 'student', 'volwassen', 'bejaard']);
export const STANDAARD_VERDELING = Object.freeze({ kind: 0.12, student: 0.16, volwassen: 0.56, bejaard: 0.16 });

const LEGACY = { kind: 'child', student: 'young', volwassen: 'adult', bejaard: 'old' };
const NAAR_CAT = {
  kind: 'kind', tiener: 'kind', child: 'kind', kid: 'kind', minor: 'kind', toddler: 'kind',
  student: 'student', young: 'student', jong: 'student',
  volwassen: 'volwassen', adult: 'volwassen',
  bejaard: 'bejaard', old: 'bejaard', oud: 'bejaard', senior: 'bejaard',
};

// Oude en nieuwe namen -> een categorie. Een onbekende of ontbrekende waarde wordt 'volwassen' (saves, looks en dossiers blijven werken).
export function migreerLeeftijd(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? (v >= 65 ? 'bejaard' : v >= 28 ? 'volwassen' : v >= 18 ? 'student' : 'kind') : 'volwassen';   // leeftijd in jaren (een dossier)
  if (typeof v !== 'string') return 'volwassen';
  return NAAR_CAT[v.trim().toLowerCase()] || 'volwassen';
}
// De oude naam voor code die nog 'child' | 'young' | 'adult' | 'old' verwacht.
export function legacyVan(cat) { return LEGACY[migreerLeeftijd(cat)]; }
// Leeftijd in jaren (dossier) -> categorie. 17 en jonger is kind/tiener.
export function leeftijdVanJaren(jaren) {
  const a = Number(jaren);
  if (!Number.isFinite(a)) return 'volwassen';
  return a >= 65 ? 'bejaard' : a >= 28 ? 'volwassen' : a >= 18 ? 'student' : 'kind';
}

const hash = (seed, k) => { const x = Math.sin(Number(seed) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---- kinderen: de leeftijdsmaat t 0..1 (6 tot 17 jaar) ----
export function kindMaatVanSeed(seed) { return clamp(hash(seed, 301), 0, 1); }
export function kindMaat(t) {
  t = clamp(Number.isFinite(t) ? t : 0.5, 0, 1);
  const tiener = t >= 0.5;
  const jaren = lerp(6, 17, t);
  const lengte = tiener ? lerp(1.5, 1.78, (t - 0.5) / 0.5) : lerp(1.15, 1.45, t / 0.5);   // m (kind 1,15-1,45; tiener 1,50-1,78)
  const hoofd = lerp(1 / 5.3, 1 / 7.2, t);                                                  // hoofdhoogte / lichaamslengte (volwassen ca. 1/7,5)
  return {
    t, tiener, jaren, lengte, hoofd,
    hoofdSchaal: hoofd / (1 / 7.5),                       // vergroting van het hoofdbot ten opzichte van een volwassene (kind ca. 1,4, tiener ca. 1,05)
    beenSchaal: lerp(0.86, 0.99, t),                      // kortere ledematen
    schouder: lerp(0.72, 0.92, t),                        // smallere schouders (breedte t.o.v. volwassen)
    gang: lerp(1.2, 1.05, t),                             // kinderen lopen en rennen sneller (tempo van de animatie)
  };
}

// ---- het profiel per categorie ----
// lengte: [min, max] in m per geslacht; proporties: schaal ten opzichte van een volwassene (hoofd, been, schouder, breedte);
// gang: animatietempo en loopsnelheid (1 = volwassene); kapsels: kans per kapsel (de namen van models3d_hair.js / npcLook: short, buzz, bald, curly, afro, long, bun, ponytail, bob);
// haarkleur: kansen op natuurlijk, geverfd (felle kleuren), grijs, wit; gezicht: rimpels, sproeten; bril, hoed; rekwisiet (stok, rollator: in overleg met animatie);
// stem: hoogte van kreten (1 = volwassen, hoger is lichter); kleding: de pool-sleutel voor clothingdata.js (`leeftijden` op een stuk of rol).
export const PROFIEL = Object.freeze({
  kind: {
    legacy: 'child', jaren: [6, 17], lengte: { man: [1.15, 1.78], vrouw: [1.15, 1.78] },
    proporties: { hoofd: 1.4, been: 0.86, schouder: 0.72, breedte: 0.9 }, stoep: 0, gang: 1.2, tempo: 1.2, loopSnelheid: 1.15,
    kapsels: { man: { short: 0.4, buzz: 0.1, curly: 0.14, afro: 0.06, long: 0.1, ponytail: 0.1, bun: 0.02, bald: 0, bob: 0.08 }, vrouw: { long: 0.3, ponytail: 0.25, bob: 0.14, short: 0.1, curly: 0.1, bun: 0.06, afro: 0.05 } },
    haarkleur: { natuurlijk: 0.97, geverfd: 0.03, grijs: 0, wit: 0 }, gezicht: { rimpels: 0, sproeten: 0.28 },
    bril: 0.1, hoed: 0.06, rekwisiet: null, stem: { toonhoogte: 1.45 },
    kleding: { sleutel: 'kind', rol: 'voetganger', vast: { top: 'tee', bottom: 'shorts' }, badkleding: ['badshort_uv', 'badpak_mouw'] },
    mood: [[0, 0.35], [1, 0.55], [2, 0.1]],
  },
  student: {
    legacy: 'young', jaren: [18, 27], lengte: { man: [1.70, 1.93], vrouw: [1.58, 1.79] },
    proporties: { hoofd: 1, been: 1, schouder: 1, breedte: 0.98 }, stoep: 0, gang: 1.05, tempo: 1.05, loopSnelheid: 1.05,
    kapsels: { man: { short: 0.36, buzz: 0.12, bald: 0.04, curly: 0.14, afro: 0.06, long: 0.12, bun: 0.08, ponytail: 0.08 }, vrouw: { long: 0.3, ponytail: 0.2, bun: 0.14, bob: 0.14, curly: 0.1, afro: 0.05, short: 0.07 } },
    haarkleur: { natuurlijk: 0.86, geverfd: 0.14, grijs: 0, wit: 0 }, gezicht: { rimpels: 0, sproeten: 0.1 },
    bril: 0.12, hoed: 0.12, rekwisiet: null, stem: { toonhoogte: 1.03 },
    kleding: { sleutel: 'student', rol: 'student', vast: null },
    mood: [[0, 0.5], [1, 0.38], [2, 0.12]],
  },
  volwassen: {
    legacy: 'adult', jaren: [28, 64], lengte: { man: [1.70, 1.93], vrouw: [1.58, 1.79] },
    proporties: { hoofd: 1, been: 1, schouder: 1, breedte: 1 }, stoep: 0, gang: 1, tempo: 1, loopSnelheid: 1,
    kapsels: { man: { short: 0.42, buzz: 0.16, bald: 0.1, curly: 0.12, afro: 0.05, long: 0.05, bun: 0.05, ponytail: 0.05 }, vrouw: { long: 0.3, ponytail: 0.2, bun: 0.14, bob: 0.14, curly: 0.1, afro: 0.05, short: 0.07 } },
    haarkleur: { natuurlijk: 0.93, geverfd: 0.02, grijs: 0.05, wit: 0 }, gezicht: { rimpels: 0.1, sproeten: 0.06 },
    bril: 0.16, hoed: 0.14, rekwisiet: null, stem: { toonhoogte: 1 },
    kleding: { sleutel: 'volwassen', rol: null, vast: null },
    mood: [[0, 0.5], [1, 0.35], [2, 0.15]],
  },
  bejaard: {
    legacy: 'old', jaren: [65, 95], lengte: { man: [1.64, 1.86], vrouw: [1.52, 1.72] },
    proporties: { hoofd: 1, been: 0.98, schouder: 0.94, breedte: 1.02 }, stoep: 0.12, gang: 0.8, tempo: 0.8, loopSnelheid: 0.7,
    kapsels: { man: { bald: 0.4, short: 0.38, buzz: 0.22 }, vrouw: { bob: 0.45, bun: 0.3, short: 0.25 } },
    haarkleur: { natuurlijk: 0.1, geverfd: 0, grijs: 0.62, wit: 0.28 }, gezicht: { rimpels: 1, sproeten: 0 },
    bril: 0.45, hoed: 0.3, rekwisiet: { stok: 0.18, rollator: 0.07 }, stem: { toonhoogte: 0.9 },
    kleding: { sleutel: 'bejaard', rol: null, vast: null },
    mood: [[0, 0.4], [1, 0.25], [2, 0.35]],
  },
});

export const profielVan = (cat) => PROFIEL[migreerLeeftijd(cat)];

// Het uitgangspunt voor `leeftijdVan` zonder plek: alle categorieën in de standaardverhouding.
function kiesUitVerdeling(r, gewichten) {
  const w = gewichten || STANDAARD_VERDELING;
  let tot = 0;
  for (const c of CATEGORIEEN) tot += Math.max(0, w[c] || 0);
  if (!(tot > 0)) return 'volwassen';
  let acc = 0;
  const x = r * tot;
  for (const c of CATEGORIEEN) { acc += Math.max(0, w[c] || 0); if (x < acc) return c; }
  return 'volwassen';
}

// Deterministisch: dezelfde seed en dezelfde plekContext geven dezelfde categorie.
// plekContext: { gewichten } (uit leeftijdVerdeling(...)), of { cat } om te forceren (agenten, personages).
// Geeft { cat, t, legacy }: t is de leeftijdsmaat 0..1 van een kind (anders null).
export function leeftijdVan(seed, plekContext = null) {
  const ctx = plekContext || {};
  const cat = ctx.cat ? migreerLeeftijd(ctx.cat) : kiesUitVerdeling(hash(seed, 300), ctx.gewichten);
  return { cat, t: cat === 'kind' ? kindMaatVanSeed(seed) : null, legacy: LEGACY[cat] };
}

// De lengte in m uit het zaad, de categorie en het geslacht (deterministisch, iedereen rekent hetzelfde).
export function lengteVan(seed, cat, vrouw, t = null) {
  cat = migreerLeeftijd(cat);
  if (cat === 'kind') return clamp(kindMaat(t ?? kindMaatVanSeed(seed)).lengte * (0.97 + 0.06 * hash(seed, 302)), 1.15, 1.78);
  const [lo, hi] = PROFIEL[cat].lengte[vrouw ? 'vrouw' : 'man'];
  // iets klokvormig: de meesten rond het gemiddelde
  const z = (hash(seed, 303) + hash(seed, 304) + hash(seed, 305)) / 3;
  return lo + (hi - lo) * z;
}

// De lengteschaal voor het lichaam: 1 is de nominale volwassene van 1,80 m (de schaal van het rig is dan rig.man.schaal).
export const NOMINALE_LENGTE = 1.8;
export function lengteSchaal(seed, cat, vrouw, t = null) { return lengteVan(seed, cat, vrouw, t) / NOMINALE_LENGTE; }

// Het haar: { stijl, kleur: 'natuurlijk'|'geverfd'|'grijs'|'wit' } uit de verdelingen van het profiel (stijl alleen als hij niet is opgegeven).
export function haarKeuze(seed, cat, vrouw) {
  const p = profielVan(cat);
  const tabel = Object.entries(p.kapsels[vrouw ? 'vrouw' : 'man']);
  const tot = tabel.reduce((a, e) => a + e[1], 0);
  let x = hash(seed, 310) * tot, stijl = tabel[tabel.length - 1][0];
  for (const [k, w] of tabel) { x -= w; if (x < 0) { stijl = k; break; } }
  const hk = Object.entries(p.haarkleur);
  let y = hash(seed, 311) * hk.reduce((a, e) => a + e[1], 0), kleur = 'natuurlijk';
  for (const [k, w] of hk) { y -= w; if (y < 0) { kleur = k; break; } }
  return { stijl, kleur };
}

// Alles wat een figuurbouwer van een categorie wil weten, op één plek (de poppetjesmaker en de kleding-agent lezen dit).
export function leeftijdsVorm(seed, cat, vrouw, t = null) {
  cat = migreerLeeftijd(cat);
  const p = PROFIEL[cat];
  const k = cat === 'kind' ? kindMaat(t ?? kindMaatVanSeed(seed)) : null;
  const prop = k ? { hoofd: k.hoofdSchaal, been: k.beenSchaal, schouder: k.schouder, breedte: lerp(0.86, 0.96, k.t) } : p.proporties;
  return {
    cat, legacy: p.legacy, t: k ? k.t : null, tiener: k ? k.tiener : false, jaren: k ? k.jaren : null,
    lengte: lengteVan(seed, cat, vrouw, k ? k.t : null), schaal: lengteSchaal(seed, cat, vrouw, k ? k.t : null), proporties: prop,
    stoep: p.stoep, gang: k ? k.gang : p.gang, tempo: k ? k.gang : p.tempo, loopSnelheid: k ? lerp(1.15, 1.05, k.t) : p.loopSnelheid,
    rimpels: p.gezicht.rimpels, sproeten: hash(seed, 312) < p.gezicht.sproeten,
    bril: hash(seed, 313) < p.bril, hoed: hash(seed, 314) < p.hoed,
    rekwisiet: rekwisietKeuze(seed, p), stem: p.stem.toonhoogte,
  };
}
function rekwisietKeuze(seed, p) { return p.rekwisiet ? hulpmiddelVan(seed, 1) : null; }
// Het hulpmiddel van een bejaarde: 'stok' | 'rollator' | null, deterministisch uit het zaad. factor > 1 bij een zorgcentrum (daar lopen er meer met een rollator).
// Wie een hulpmiddel gebruikt is een kwetsbare voetganger (kindveilig.js pedBeschermd): nooit slachtoffer van geweld of verkeer.
export function hulpmiddelVan(seed, factor = 1) {
  const w = PROFIEL.bejaard.rekwisiet, f = Math.max(0, factor);
  let x = hash(seed, 315);
  for (const [k, kans] of Object.entries(w)) { if (x < Math.min(0.9, kans * f)) return k; x -= Math.min(0.9, kans * f); }
  return null;
}
// De code van een voetganger in het uiterlijkbericht (coopextra.js): 1 tot 4 is de categorie, 5 en 6 een bejaarde met stok of rollator, 0 onbekend.
export function leeftijdCodeVan(e) {
  const cat = e && e.ageCat ? migreerLeeftijd(e.ageCat) : null;
  if (!cat) return 0;
  if (cat === 'bejaard' && e.hulpmiddel) return e.hulpmiddel === 'rollator' ? 6 : 5;
  return CATEGORIEEN.indexOf(cat) + 1;
}
export function leeftijdVanCode(code) {
  if (code >= 1 && code <= 4) return { cat: CATEGORIEEN[code - 1], hulpmiddel: null };
  if (code === 5 || code === 6) return { cat: 'bejaard', hulpmiddel: code === 6 ? 'rollator' : 'stok' };
  return null;
}

// De leeftijdscategorie van een voorwerp met een leeftijd: een ped (ageCat), een look (age: oud of nieuw), een figuur met een vlag.
export function categorieVan(e) {
  if (!e) return 'volwassen';
  if (typeof e === 'string') return migreerLeeftijd(e);
  if (e.ageCat) return migreerLeeftijd(e.ageCat);
  if (e.child || e.minor || e.kid) return 'kind';
  const a = e.age ?? (e.look && e.look.age);
  if (a != null) return migreerLeeftijd(a);
  return 'volwassen';
}
// Is dit een kind of een tiener? (voor elke veiligheidsregel: de enige plek die het beslist, zie kindveilig.js)
export const isKindCat = (e) => categorieVan(e) === 'kind';

// De clothingdata.js-kant: het advies per stuk is `advies: { kind, student, volwassen, bejaard }` (gewichten van de kleding-agent); zonder veld geldt het standaardadvies van leeftijdkleding.js.
// Alle kleding past op elke leeftijd; het advies is een kans voor NPC's, geen filter. De kind-guard staat in kindveilig.js.
export function stukVoorLeeftijd(item, cat) {
  const a = item && item.advies && item.advies[migreerLeeftijd(cat)];
  return Number.isFinite(a) ? a > 0 : true;
}
