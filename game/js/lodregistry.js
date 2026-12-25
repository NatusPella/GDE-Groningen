// Het centrale LOD-register (besluit eigenaar 23-11: alle modellen krijgen LOD's). Puur (geen three.js): de modelsoorten met hun
// LOD-opgave, de afstandstrap met crossfade en hysterese, het meeschalen met de grafische stand en het register van gebouwde modellen
// voor de audit (scripts/lod_audit_test.mjs). De three.js-kant (vereenvoudigen, crossfade, instancing) staat in lodkit3d.js.
//
// Eén systeem: de opgave en de regels zijn die van lodlevels.js (overgenomen van de tak vettruck-23-11, zelfde bestand): per model
// `lod: { grenzen, band, weg }` (niveau 0 tot grenzen[0], ... ; band: de breedte van de dither-overgang rond elke grens; weg: voorbij die
// afstand niets). Een model in het centrale propregister (propregister.js, PROP_REGISTER[id].lod) en een modelsoort hieronder gebruiken
// dezelfde vorm, dezelfde lodChoice en hetzelfde dither-patroon (lod3d.js DitherLOD voor een los model met eigen materialen; lodkit3d.js
// voor instanced en gedeelde materialen).
//
// Voor de andere agents (personen, voertuigen, dieren, interieur): kies een soort uit LOD_KINDS (of voeg er een toe met een regel uitleg)
// en gebruik lodkit3d.js: makeLodInstanced(kind, naam, geometrie, materiaal, cap) voor een instanced model, makeLodObject(kind, naam, mesh)
// voor een los model, en lodForSkinned(kind, naam, skinnedMesh) voor een gerigd model (LOD1+ in een bevroren pose). Elk model dat zo
// gebouwd wordt, komt vanzelf in dit register en dus in de audit. Een model met een eigen opgave in het propregister houdt die opgave.
import { lodError, lodChoice } from './lodlevels.js';
import { treeHandoffWindow, treeFirstLimit } from './treelod.js';

// Per soort: `lod` de opgave bij Ultra (lodlevels.js-vorm); `minCut` hoeveel driehoeken LOD1 en LOD2 minstens schelen ten opzichte van
// LOD0 (de audit); `wie` waar de modellen vandaan komen.
export const LOD_KINDS = {
  prop: { lod: { grenzen: [28, 60], band: 6, weg: 150 }, minCut: [0.35, 0.6], wie: 'klein straatmeubilair en losse props (streetfurniture3d.js): bankjes, afvalbakken, paaltjes' },
  propfar: { lod: { grenzen: [60, 160], band: 10, weg: 700 }, minCut: [0.35, 0.6], wie: 'lange of hoge straatelementen die je van ver ziet (vangrails, geluidsschermen, portalen, borden): hun eigen tekenafstand blijft de grens' },
  tree: { lod: { grenzen: [130, 170], band: 12 }, minCut: [0.35, 0.6], wie: 'bomen (scene3d.js): de hele boom, voorbij de nabije straal alleen de kroon, verder een grove kroon' },
  treecrown: { lod: { grenzen: [170, 260], band: 12, weg: 700 }, minCut: [0.6, 0.9], grensMin: [treeFirstLimit()], eersteIn: treeHandoffWindow(), wie: 'de verre boomkroon van bossen en parken (scene3d.js): de fijne kroon, voorbij 170 m de grove, voorbij 260 m een billboard (impostor) tot de weg-afstand (begrensd door de zichtafstand)' },
  boat: { lod: { grenzen: [40, 120], band: 8, weg: 600 }, minCut: [0.3, 0.55], wie: 'boten (models3d_vehicles.js buildBoatMesh)' },
  train: { lod: { grenzen: [60, 160], band: 10, weg: 820 }, minCut: [0.35, 0.6], wie: 'treinen (railway3d.js): per wagen' },
  // 19-12 (eigenaar: 'eigenlijk alles in de wereld zou idealiter ca. 3-4 LOD's hebben'; docs/LOD-GEBOUWEN.md): vier niveaus. N0 het
  // detailgebouw tot de detailring (viewdist.js DETAIL_DIST: 140/160/170 m; ADR 0079: nooit onder 140 m), N1 massa met dakvorm, N2 het
  // blok, N3 HLOD per blok (workers/farmesh.js). grenzen[0] is de detailring zelf (de verre laag leest uLodDetailR); grenzen[1] en [2]
  // zijn de wissels in de verre laag, met dither op het gebouwmiddelpunt (buildingfade.js GLSL_FAR_LEVEL_VERT). ?perfoff=gebouwlod: 2 niveaus.
  building: { lod: { grenzen: [170, 250, 600], band: 20 }, minCut: [0.6, 0.65, 0.7], grensMin: [140, 200, 450], fade: 'dither', wie: 'gebouwen: N0 detail (scene3d.js) tot de detailring, N1 massa met dak, N2 blok, N3 HLOD per blok (farlod.js, workers/farmesh.js)' },
  // Gebouwen met een eigen model (ownBuildingModel): harde wissel met hysterese, geen dither (ADR 0077: de gedeelde landmarkmaterialen
  // zouden per materiaal een eigen programma krijgen). De afstanden zijn die van de code; dit register beschrijft ze en de audit toetst ze.
  landmark: { lod: { grenzen: [170, 430], band: 14 }, minCut: [0.15, 0.3], fade: 'hard', wie: 'benoemde stadslandmarks zonder heromodel (landmarks3d.js LANDMARK_LOD_DIST, THREE.LOD); daarna het silhouet in de verre laag' },
  hero: { lod: { grenzen: [180, 400, 1500], band: 14 }, minCut: [0.6, 0.9, 0.95], fade: 'hard', wie: 'heromodellen (ADR 0077, landmarks/herolod.js op de hero-takken): hero, massa, silhouet, ver; 8% hysterese, Midden 80 m en Hoog 160 m voor N0' },
  kit: { lod: { grenzen: [320, 1100], band: 20 }, minCut: [0.4, 0.8], fade: 'hard', wie: 'provinciekits (landmarkkit.js LOD_FULL/LOD_MASS/LOD_SKY, landmarklayer3d.js): kerken, molens, borgen, boerderijen, silo\'s' },
  // De TOP 5000 (agent v077-x-top5000, nog niet in deze tak): drie niveaus met driehoekbudgetten per niveau (tris: [min, max] per niveau,
  // de audit toetst ze). Registreren met registerLodModel('building5000', naam, [n0, n1, n2]); zie docs/LOD-GEBOUWEN.md.
  building5000: { lod: { grenzen: [170, 600], band: 20 }, minCut: [0.6, 0.9], grensMin: [140, 450], fade: 'dither', tris: [[1500, 6000], [200, 800], [0, 100]], wie: 'de TOP 5000 eigen gebouwmodellen: dichtbij, op afstand, silhouet (daarna de verre laag van farlod.js)' },
  person: { lod: { grenzen: [12, 30, 80], band: 4, weg: 200 }, minCut: [0.25, 0.7, 0.95], wie: 'personen met vier niveaus (19-12): L0 tot ~12 m alle details, L1 tot ~30 m, L2 tot ~80 m een samengevoegd kledingvolume, L3 tot 200 m een blokfiguur van 68 driehoeken (personlod.js); voorbij ~85 m tekent farcrowd3d.js ze als instances; modularpeople.js geometryFor' },
  animal: { lod: { grenzen: [25, 70], band: 6, weg: 160 }, minCut: [0.35, 0.6], wie: 'dieren (agent dieren): lodForSkinned of makeLodInstanced' },
  vehicle: { lod: { grenzen: [50, 105], band: 8, weg: 450, schermMin: 1 }, minCut: [0.35, 0.6], wie: 'auto\'s, bussen, de vet-truck (agent voertuigen): DitherLOD (lod3d.js) of makeLodObject' },
  interior: { lod: { grenzen: [10, 22], band: 3, weg: 40 }, minCut: [0.35, 0.6], wie: 'interieurprops (agent interieur): makeLodInstanced' },
};
// voor de audit en de afstandsfuncties: heeft de soort een weg-afstand (verdwijnt het model voorbij de laatste afstand)?
const culls = (kind) => LOD_KINDS[kind].lod.weg != null;

// Hoe ver de trap reikt per grafische stand (de sleutels van gfxprofile.js): een lichtere stand wisselt eerder naar een lichter niveau.
export const LOD_SCALE = { laag: 0.6, middel: 0.8, vlot: 0.9, hoog: 1 };
export const lodScaleFor = (preset) => LOD_SCALE[preset] || LOD_SCALE.vlot;

// De opgave (lodlevels.js-vorm) van een soort voor een model met n echte niveaus, geschaald met de stand. Een model met minder niveaus
// dan de soort (een al eenvoudig model) houdt zijn laatste niveau tot de weg-afstand: het verdwijnt niet al bij de afstand van LOD1.
// gecachet: lodLevelsForFade loopt per instance bij elke herbouw (straatmeubilair, bomen), en een nieuw object per aanroep was afval voor de GC.
// Het teruggegeven object is gedeeld: niet aanpassen.
const specCache = new Map();
export function lodSpec(kind, n = 3, scale = 1) {
  const key = `${kind}|${n}|${scale}`;
  let out = specCache.get(key);
  if (out) return out;
  const k = LOD_KINDS[kind];
  if (!k) throw new Error(`onbekende LOD-soort: ${kind}`);
  const { grenzen, band, weg } = k.lod;
  // grensMin: een vloer per grens (m), ook bij een lichte stand (de verre boomkroon begint pas na de uitdoof van de hele boom, treelod.js)
  out = { grenzen: grenzen.slice(0, Math.max(0, n - 1)).map((g, i) => Math.max(g * scale, k.grensMin && k.grensMin[i] || 0)), band };
  if (weg != null) out.weg = weg * scale;
  if (k.lod.schermMin) out.schermMin = k.lod.schermMin; // #1548: ondergrens van de schermfactor (lodlevels.js lodEdgeFactor)
  specCache.set(key, Object.freeze(out));
  return out;
}
// De vensters van niveau L (van n) voor de crossfade-shader (lodkit3d.js): [x, y] waarin het opkomt (de band rond grens L-1), [z, w] waarin het
// uitdooft (de band rond grens L, of rond weg). Zonder in-rand: -2..-1 (altijd vol); zonder uit-rand: 1e9. `eersteIn` van de soort
// vervangt de in-rand van niveau 0 (de verre boomkroon komt in waar de hele boom uitdooft: aanvullend, dezelfde afstanden).
export function lodBandWindows(kind, L, n, scale = 1) {
  const s = lodSpec(kind, n, scale), h = s.band / 2, g = s.grenzen;
  const inEdge = L > 0 ? g[L - 1] : null;
  const outEdge = L < g.length ? g[L] : s.weg != null ? s.weg : null;
  const first = L === 0 && LOD_KINDS[kind].eersteIn;
  const a = first ? first[0] : inEdge === null ? -2 : inEdge - h, b = first ? first[1] : inEdge === null ? -1 : inEdge + h;
  return [a, b, outEdge === null ? 1e9 : outEdge - h, outEdge === null ? 1e9 + 1 : outEdge + h];
}

export const lodSpecError = (kind) => lodError(LOD_KINDS[kind].lod);
// de grenzen van een soort bij een stand (zonder weg)
export const lodDistances = (kind, scale = 1) => lodSpec(kind, 99, scale).grenzen;

// De wissels N1->N2 en N2->N3 van de verre gebouwlaag (farlod.js) bij een stand en een detailring R: de grenzen van de soort, en N1
// houdt minstens BUILDING_N1_MIN meter (een smalle ring op een drukke machine, viewdist.js DETAIL_WEAK, geeft geen N1 van 5 m).
export const BUILDING_N1_MIN = 40;
export function buildingFarEdges(scale = 1, R = 0) {
  const g = lodDistances('building', scale);
  const g1 = Math.max(g[1], R + BUILDING_N1_MIN), g2 = Math.max(g[2], g1 + LOD_KINDS.building.lod.band * 2);
  return [g1, g2];
}

// Waar elk niveau van een model met n niveaus ophoudt: het MIDDEN van de overgang naar het volgende niveau, of de weg-afstand, of nooit.
export function lodEdges(kind, n = 3, scale = 1) {
  const s = lodSpec(kind, n, scale);
  const out = s.grenzen.slice(0, n - 1);
  while (out.length < n - 1) out.push(Infinity);
  out.push(s.weg != null ? s.weg : Infinity);
  return out;
}

// Het niveau op afstand d (lodChoice: het niveau dat er staat), met hysterese: een model dat op niveau `prev` stond, stapt pas over als het
// `hyst` meter voorbij het midden van de overgang is. Geeft 0..levels-1, of `levels` voor 'weg'.
export function lodLevel(kind, d, { levels = 3, prev = -1, scale = 1, hyst = 4 } = {}) {
  const e = lodEdges(kind, levels, scale);
  let L = 0;
  for (let i = 0; i < e.length; i++) {
    const edge = e[i] + (prev > i ? -hyst : prev >= 0 && prev <= i ? hyst : 0);
    if (d >= edge) L = i + 1;
  }
  return L;
}

// Welke niveaus een instance op afstand d nodig heeft: dezelfde vensters als lodChoice (in de band rond een grens staan beide niveaus),
// met `slack` (m) aan beide kanten: de CPU deelt in op afstand tot de speler, de shader fadet op afstand tot de camera. Leeg: niets.
export function lodLevelsForFade(kind, d, { levels = 3, scale = 1, slack = 12 } = {}) {
  const s = lodSpec(kind, levels, scale);
  const h = s.band / 2, g = s.grenzen;
  const out = [];
  for (let L = 0; L < levels; L++) {
    const from = L === 0 ? -Infinity : g[L - 1] - h - slack;
    const to = L < g.length ? g[L] + h + slack : s.weg != null ? s.weg + h + slack : Infinity;
    if (d >= from && d <= to) out.push(L); // beide kanten erbij, zoals lodChoice
  }
  return out;
}
// zonder slack is lodLevelsForFade precies lodChoice: { a, b } van de opgave (scripts/lod_audit_test.mjs controleert dat)
export const lodChoiceFor = (kind, d, levels = 3, scale = 1) => lodChoice(d, lodSpec(kind, levels, scale));

// --- het register ----------------------------------------------------------------------------------------------------------------
// Elk gebouwd LOD-model: soort, naam en het aantal driehoeken per niveau (LOD0 eerst). 'cull' betekent: voorbij de laatste afstand niets.
const models = new Map();
// silhouette: true = a lighter level stopped where the next one would lose the silhouette (meshlod.js animalLods); for a small model
// (at most SILHOUETTE_SMALL_TRIS) the silhouette wins over minCut: a flat block is worse than a few triangles more (beeldregressie 24-11)
export function registerLodModel(kind, name, tris, { cull = !!(LOD_KINDS[kind] && culls(kind)), silhouette = false } = {}) {
  models.set(`${kind}:${name}`, { kind, name, tris: [...tris], cull, silhouette });
}
export const SILHOUETTE_SMALL_TRIS = 600;
export const lodModels = () => [...models.values()];
export const clearLodModels = () => models.clear();

// Een model met hoogstens zoveel driehoeken is al minimaal: een kleiner niveau wint niets, de cull-afstand is dan zijn LOD.
export const LOD_MIN_TRIS = 48;

// De audit: wat er mis is met een geregistreerd model (lege lijst: in orde). Een model heeft LOD's als het minstens twee lichtere
// niveaus heeft (LOD1 en LOD2, of LOD1 en niets voorbij de cull-afstand), elk niveau minstens minCut minder driehoeken dan LOD0.
// Een minimaal model (LOD0 <= LOD_MIN_TRIS) mag met alleen de cull-afstand.
export function auditLodModel(m) {
  const k = LOD_KINDS[m.kind];
  if (!k) return [`${m.kind}:${m.name}: onbekende soort`];
  const t0 = m.tris[0];
  const issues = [];
  if (!(t0 > 0)) return [`${m.kind}:${m.name}: LOD0 heeft geen driehoeken`];
  const lighter = m.tris.length - 1 + (m.cull ? 1 : 0);
  if (t0 <= LOD_MIN_TRIS) {
    if (!m.cull && m.tris.length < 2) issues.push(`${m.kind}:${m.name}: minimaal model (${t0} driehoeken) zonder cull-afstand en zonder LOD1`);
    return issues;
  }
  if (lighter < 2) issues.push(`${m.kind}:${m.name}: ${m.tris.length - 1} lichtere niveaus${m.cull ? ' plus cull' : ''}, minstens 2 nodig`);
  if (m.silhouette && t0 <= SILHOUETTE_SMALL_TRIS) return issues;
  for (let L = 1; L < m.tris.length; L++) {
    const cut = 1 - m.tris[L] / t0;
    const need = k.minCut[Math.min(L - 1, k.minCut.length - 1)];
    if (cut < need - 1e-9) issues.push(`${m.kind}:${m.name}: LOD${L} scheelt ${Math.round(cut * 100)}% driehoeken, minstens ${Math.round(need * 100)}% nodig`);
  }
  // gebouwen en de TOP 5000: elk niveau van de soort bestaat (geen niveau dat stilletjes wegvalt), en binnen het budget per niveau
  if (k.tris || m.kind === 'building') {
    const want = k.lod.grenzen.length + 1;
    if (m.tris.length !== want) issues.push(`${m.kind}:${m.name}: ${m.tris.length} niveaus, de soort heeft er ${want}`);
    if (k.tris) m.tris.forEach((t, L) => { const r = k.tris[L]; if (r && (t < r[0] || t > r[1])) issues.push(`${m.kind}:${m.name}: N${L} heeft ${t} driehoeken, budget ${r[0]}-${r[1]}`); });
  }
  return issues;
}

// --- de regel voor alles in de wereld (19-12, docs/LOD-DEKKING-19-12.md) ---------------------------------------------------------
// Elk objecttype dat massaal voorkomt of meer dan LOD_RULE.heavyTris driehoeken heeft, krijgt minstens LOD_RULE.minLevels niveaus.
// Een klein object (hoogstens heavyTris) mag er een minder als het met een weg-afstand verdwijnt; een minimaal object (hoogstens
// LOD_MIN_TRIS) mag met alleen zijn weg-afstand (een kleiner niveau wint niets). Wat daaronder blijft, staat in LOD_EXCEPTIONS met
// een reden en een schatting (S/M/L); scripts/lod_audit_test.mjs geeft rood voor elk ander type onder de regel.
export const LOD_RULE = { minLevels: 3, heavyTris: 300 };
export function ruleShortfall(e) {
  const heavy = e.tris > LOD_RULE.heavyTris;
  if (!e.massaal && !heavy) return null; // niet onder de regel
  if (e.levels >= LOD_RULE.minLevels) return null;
  if (e.weg && e.tris <= LOD_MIN_TRIS) return null;
  if (e.weg && !heavy && e.levels >= LOD_RULE.minLevels - 1) return null;
  return `${e.id}: ${e.levels} niveau(s)${e.weg ? ' plus weg' : ''}, ${e.tris} driehoeken${e.massaal ? ', massaal' : ''}: minstens ${LOD_RULE.minLevels} nodig`;
}
// De inventaris (stand 19-12, uit de code; de bron per regel in docs/LOD-DEKKING-19-12.md). levels: de geometrieniveaus; weg: verdwijnt
// op afstand; tris: LOD0 per exemplaar (benadering); kind: de soort hierboven als het type in het register zit.
export const LOD_COVERAGE = [
  { id: 'gebouw', kind: 'building', levels: 4, weg: false, tris: 600, massaal: true },
  { id: 'landmark', kind: 'landmark', levels: 3, weg: false, tris: 3000, massaal: false },
  { id: 'hero', kind: 'hero', levels: 4, weg: false, tris: 15000, massaal: false },
  { id: 'kit', kind: 'kit', levels: 3, weg: false, tris: 1500, massaal: true },
  { id: 'straatmeubilair', kind: 'prop', levels: 3, weg: true, tris: 380, massaal: true },
  { id: 'fiets-zwart', kind: 'prop', levels: 3, weg: true, tris: 762, massaal: true },
  { id: 'verkeersdrempel', kind: 'prop', levels: 2, weg: true, tris: 36, massaal: false },
  { id: 'hectometerpaal', kind: 'prop', levels: 1, weg: true, tris: 24, massaal: true },
  { id: 'vangrail-scherm-portaal', kind: 'propfar', levels: 1, weg: true, tris: 24, massaal: true },
  { id: 'boom-stad', kind: 'tree', levels: 3, weg: false, tris: 184, massaal: true },
  { id: 'boomkroon-bos', kind: 'treecrown', levels: 3, weg: true, tris: 80, massaal: true },
  { id: 'boot', kind: 'boat', levels: 3, weg: true, tris: 1200, massaal: false },
  { id: 'kano', kind: 'boat', levels: 3, weg: true, tris: 946, massaal: false },
  { id: 'acht-skiff', kind: 'boat', levels: 2, weg: true, tris: 992, massaal: false },
  { id: 'trein', kind: 'train', levels: 3, weg: true, tris: 3000, massaal: false },
  { id: 'voertuig-rijdend', kind: 'vehicle', levels: 3, weg: true, tris: 3000, massaal: true },
  { id: 'persoon', kind: 'person', levels: 3, weg: true, tris: 2000, massaal: true },
  { id: 'dier-wild', kind: 'animal', levels: 3, weg: true, tris: 400, massaal: true },
  { id: 'interieurprop', kind: 'interior', levels: 3, weg: true, tris: 300, massaal: true },
  { id: 'verhaalprop', kind: null, levels: 3, weg: true, tris: 500, massaal: false },
  { id: 'platteland-props', kind: null, levels: 1, weg: true, tris: 262, massaal: true },
  { id: 'boerderij-platteland', kind: null, levels: 1, weg: true, tris: 534, massaal: true },
  { id: 'windmolen-hoogspanning', kind: null, levels: 1, weg: true, tris: 268, massaal: true },
  { id: 'vee-kudde', kind: null, levels: 3, weg: true, tris: 860, massaal: true },
  { id: 'geparkeerde-auto', kind: null, levels: 1, weg: true, tris: 3000, massaal: true },
  { id: 'verkeerslicht', kind: null, levels: 1, weg: false, tris: 200, massaal: true },
  { id: 'lantaarnpaal', kind: null, levels: 1, weg: true, tris: 120, massaal: true },
  { id: 'straatrommel-cel', kind: null, levels: 1, weg: true, tris: 200, massaal: true },
  { id: 'spoor', kind: null, levels: 1, weg: true, tris: 400, massaal: true },
  { id: 'overweg-perron-sein', kind: null, levels: 1, weg: true, tris: 300, massaal: false },
  { id: 'brug-viaduct-tunnelmond', kind: null, levels: 1, weg: true, tris: 800, massaal: true },
  { id: 'beweegbare-brug', kind: null, levels: 1, weg: true, tris: 800, massaal: false },
  { id: 'kademuur-kade', kind: null, levels: 1, weg: true, tris: 400, massaal: true },
  { id: 'steiger-boei', kind: null, levels: 1, weg: true, tris: 24, massaal: false },
  { id: 'struik-heg-gras', kind: null, levels: 1, weg: true, tris: 60, massaal: true },
  { id: 'reclame-straatnaambord', kind: null, levels: 1, weg: true, tris: 40, massaal: false },
  { id: 'luifel', kind: null, levels: 1, weg: false, tris: 60, massaal: false },
];
// Gedocumenteerde uitzonderingen op de regel: waarom nog niet, en de schatting. Elk ander type onder de regel faalt in de audit.
export const LOD_EXCEPTIONS = {
  'platteland-props': { kosten: 'M', reden: 'eigen InstancedMesh per 2x2-tegelblok (countryside.js); de geometrie kan met lodsimplify, de bedrading per niveau en blok is nieuw (de mid-trap bestaat al maar wordt nergens gezet)' },
  'boerderij-platteland': { kosten: 'M', reden: 'zelfde pad als platteland-props (countryside.js)' },
  'windmolen-hoogspanning': { kosten: 'M', reden: 'statische instanced laag tot 5,2 km met eigen hemelshader (farprops.js); een niveau per exemplaar vraagt een splitsing per afstand' },
  'geparkeerde-auto': { kosten: 'M', reden: 'gebakken cellen van 64 m met alleen LOD0 (parked3d.js); de LOD1/LOD2 van vehiclelod3d.js bestaan, er moet een tweede bakset bij' },
  'verkeerslicht': { kosten: 'M', reden: 'geen afstandsculling en geen niveaus (trafficlights.js): eerst culling, dan makeLodInstanced per onderdeel' },
  'lantaarnpaal': { kosten: 'S', reden: 'massaal maar licht; makeLodInstanced(\'prop\') op paal en arm (nightlights3d.js), weg bestaat al (150 m)' },
  'straatrommel-cel': { kosten: 'L', reden: 'samengevoegd per cel van 60 m met een atlastextuur (cityprops.js): de vereenvoudiging slaat getextureerde meshes over (UV\'s)' },
  'spoor': { kosten: 'M', reden: 'lange samengevoegde linten per 250 m (railway3d.js): een ver niveau zonder dwarsliggers is nieuwe bouwcode' },
  'brug-viaduct-tunnelmond': { kosten: 'M', reden: 'per weg samengevoegd in cellen van 48 m (roadstructures3d.js, staticbatch3d.js); een ver niveau zonder leuningen en pijlers is nieuwe bouwcode' },
  'acht-skiff': { kosten: 'S', reden: 'lange smalle romp (models3d_vehicles.js): LOD1 is al 70-78% lichter, de volgende clusterstap verliest het silhouet; een eigen eenvoudige romp (userData.lodRomp) lost het op' },
  'struik-heg-gras': { kosten: 'S', reden: '18 tot 60 driehoeken met een eigen uitdoof op 25-68 m (grass.js): een lichter niveau wint hoogstens 40 driehoeken per exemplaar; de uitdoof is de LOD' },
  'beweegbare-brug': { kosten: 'S', reden: 'enkele exemplaren met eigen meshes en animatie (movablebridges3d.js, weg op 180 m): makeLodObject(\'propfar\') op het dek en de bomen is genoeg' },
  'kademuur-kade': { kosten: 'L', reden: 'getextureerd (baksteen) en per tegel van 256 m samengevoegd (quaywalls.js)' },
};
export const lodRuleIssues = (list = LOD_COVERAGE) => list.map(ruleShortfall).filter((s, i) => s && !LOD_EXCEPTIONS[list[i].id]);
export const auditLod = (list = lodModels()) => list.flatMap(auditLodModel);
