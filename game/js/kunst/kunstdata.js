// Kunstwerken in de openbare ruimte (v077-x-kunst, docs/KUNST-ONTWERP.md): de tabellen en pure regels. Geen three, geen kaart.
// Gebruikt door scripts/world/top_kunstwerken.mjs (indeling van de bronnen) en door de speellaag (kunst3d.js, kunstboek.js).
//
// Speltekst en persoonsnamen (constitution 2 en 4): een kunstwerk heet zoals zijn titel; een beeld van een historisch persoon krijgt GEEN persoonsnaam
// maar 'Standbeeld in het centrum van Groningen'. Kunstenaars worden niet opgeslagen. Alles hier is deterministisch (gezaaid): iedere speler
// van een Samen-spelen-sessie ziet dezelfde statische beelden.

// De soorten (bouwbibliotheek kunstmodels.js) en hun sub-soorten.
export const SOORTEN = ['staand', 'zittend', 'ruiter', 'dier', 'buste', 'zuil', 'fontein', 'abstract', 'poort', 'stele', 'muur', 'kinetisch'];
export const SUBS = {
  staand: ['man', 'vrouw', 'kind', 'groep'], zittend: ['zit', 'lig'], ruiter: ['ruiter'], dier: ['paard', 'koe', 'schaap', 'zeehond', 'vis', 'vogel', 'olifant'],
  buste: ['buste'], zuil: ['obelisk', 'zuil'], fontein: ['schaal', 'zuil'], abstract: ['boog', 'ring', 'kubus', 'golf', 'spiraal', 'ruit', 'bollen'],
  poort: ['poort'], stele: ['stele', 'plaat'], muur: ['muur'], kinetisch: ['kinetisch'],
};
export const MATERIALEN = ['brons', 'patina', 'staal', 'corten', 'steen', 'marmer', 'beton', 'glas', 'kleurig', 'hout'];

// Kleuren per materiaal: [hoofd, donker, licht] (vertexkleuren; geen nieuw materiaal of shader).
export const MATERIAAL_KLEUR = {
  brons: [0x5c4b3a, 0x3a3128, 0x7d6a52], patina: [0x4f7f6f, 0x2f4f46, 0x7fae9a], staal: [0x8d949b, 0x5b6269, 0xb9c0c6], corten: [0x8a4a2a, 0x5e301c, 0xb8683a],
  steen: [0xaaa393, 0x7d776a, 0xcfc8b8], marmer: [0xe6e2da, 0xbdb8ae, 0xf6f3ec], beton: [0x9a9a96, 0x6f6f6c, 0xbcbcb8], glas: [0x8fc4c8, 0x4f7f86, 0xcfeeee],
  kleurig: [0xc2523b, 0x2f6f9a, 0xe0b23c], hout: [0x7a5a3a, 0x4f3a24, 0xa88458],
};
// Het palet van een muurschildering: gekleurde vlakken (zomers).
export const MUUR_PALET = [[0xd9503a, 0xf2b53c, 0x2f7fa6, 0x3f9a62], [0xe86f9a, 0x4fb8c8, 0xf6d86a, 0x7a4fa6], [0x2f7fa6, 0xf2b53c, 0xe8e2d0, 0xc2523b]];

// Afstanden en budgetten (ADR 0074/0075: stabiel 30 fps; alles gedeeld en geïnstanced).
export const KUNST_BUDGET = {
  zichtGroot: 250, zichtKlein: 120,   // m: tot waar een beeld getekend wordt (klein: h < 1.6 m)
  lod1: 70, lod2: 160,                // m: overgang LOD0 -> LOD1 -> LOD2 (klein beeld: 40 en 90)
  driehoekenPerScherm: 40000,         // extra driehoeken die alle beelden samen hooguit opleveren
  drawCallsPerZone: 6,                // meshes per zone (gedeelde archetypegeometrie, één mesh per soort+LOD-groep)
  maxZichtbaar: 28,                   // beelden tegelijk in beeld
  bouwM: 330,                         // een beeld wordt gebouwd binnen zichtGroot + 80 m van de speler
  heroLod0: [2000, 8000], heroLod1: 400, heroLod2: 80, gewoonLod0: [300, 1500],
};
export const KLEIN_H = 1.6;
export const LOD_DRIEHOEKEN = {
  // [LOD0 max, LOD1 max, LOD2 max] per soort (gewone beelden); heroes staan in HERO_LOD
  staand: [1500, 720, 80], zittend: [1500, 400, 80], ruiter: [1500, 500, 80], dier: [1400, 380, 80], buste: [900, 300, 60], zuil: [900, 320, 40], fontein: [1200, 350, 70],
  abstract: [900, 360, 50], poort: [900, 260, 50], stele: [500, 150, 30], muur: [1500, 220, 30], kinetisch: [1000, 300, 60],
};
export const HERO_LOD = [8000, 400, 80];
export const HERO_AANTAL = 15;

// --- indeling -----------------------------------------------------------------------------------------------------------------
export const STAD_BOX = { lat: [53.165, 53.262], lon: [6.485, 6.655] };
export const STAD_CENTRUM = { lat: 53.2194, lon: 6.5665 };
// plaatsen van de provincie (benadering, voor "in <plaats>" en de verdeling stad/provincie)
export const PLAATSEN = [
  ['Groningen', 53.2194, 6.5665], ['Pieterburen', 53.3, 6.4], ['Bourtange', 53.0067, 7.1921], ['Lauwersoog', 53.4036, 6.2142], ['Zoutkamp', 53.3370, 6.3011],
  ['Delfzijl', 53.3334, 6.9212], ['Farmsum', 53.3227, 6.9286], ['Winschoten', 53.1436, 7.0345], ['Veendam', 53.1066, 6.8768], ['Hoogezand', 53.1625, 6.7578],
  ['Sappemeer', 53.1631, 6.7886], ['Slochteren', 53.2188, 6.8062], ['Stadskanaal', 52.9893, 6.9547], ['Appingedam', 53.3205, 6.8587], ['Ter Apel', 52.8764, 7.0653],
  ['Musselkanaal', 52.9381, 7.0236], ['Nieuweschans', 53.1747, 7.2099], ['Leek', 53.1628, 6.3745], ['Zuidhorn', 53.2476, 6.4003], ['Winsum', 53.3306, 6.5164],
  ['Uithuizen', 53.4083, 6.6786], ['Uithuizermeeden', 53.4131, 6.7243], ['Eemshaven', 53.4482, 6.8317], ['Loppersum', 53.3322, 6.7487], ['Bedum', 53.3016, 6.6031],
  ['Haren', 53.1745, 6.6049], ['Ten Boer', 53.2756, 6.6962], ['Warffum', 53.3924, 6.5593], ['Baflo', 53.3615, 6.5137], ['Kollum', 53.2908, 6.1519], ['Marum', 53.1514, 6.2641],
  ['Vlagtwedde', 52.9333, 7.0833], ['Wedde', 53.0397, 7.0508], ['Oude Pekela', 53.1068, 7.0127], ['Nieuwe Pekela', 53.0755, 6.9626], ['Bellingwolde', 53.1181, 7.1704],
  ['Scheemda', 53.1833, 6.9667], ['Zoutkamp', 53.337, 6.301], ['Roodeschool', 53.4244, 6.7677], ['Vries', 53.0739, 6.5775], ['Noordlaren', 53.1395, 6.6427], ['Borgercompagnie', 53.1, 6.97],
  ['Midwolda', 53.1853, 7.0231], ['Oldehove', 53.3041, 6.3943], ['Grootegast', 53.2064, 6.2614], ['Doezum', 53.2005, 6.2481], ['Zuidbroek', 53.1678, 6.8678], ['Harkstede', 53.1932, 6.7183],
  ['Eelde', 53.1578, 6.5742], ['Paterswolde', 53.1431, 6.5778], ['Zuidwolde', 53.0833, 6.4167],
];
const rad = Math.PI / 180;
const afstandM = (la1, lo1, la2, lo2) => Math.hypot((la1 - la2) * 111200, (lo1 - lo2) * 111320 * Math.cos(la1 * rad));
export function plaatsVan(lat, lon) {
  const stad = lat >= STAD_BOX.lat[0] && lat <= STAD_BOX.lat[1] && lon >= STAD_BOX.lon[0] && lon <= STAD_BOX.lon[1];
  if (stad) return { naam: 'Groningen', stad: true };
  let best = null, bd = 1e12;
  for (const [n, la, lo] of PLAATSEN) { const d = afstandM(lat, lon, la, lo); if (d < bd) { bd = d; best = n; } }
  return { naam: best, stad: false };
}

// --- een naam zonder persoon ----------------------------------------------------------------------------------------------------
const SOORT_WOORD = { staand: 'Standbeeld', zittend: 'Beeld', ruiter: 'Ruiterstandbeeld', dier: 'Dierenbeeld', buste: 'Borstbeeld', zuil: 'Monument', fontein: 'Fontein', abstract: 'Kunstwerk', poort: 'Poort', stele: 'Gedenkteken', muur: 'Muurschildering', kinetisch: 'Kinetisch kunstwerk' };
export function naamZonderPersoon(soort, plaats, lat, lon) {
  const w = SOORT_WOORD[soort] || 'Kunstwerk';
  if (plaats && plaats.stad) {
    const dy = (lat - STAD_CENTRUM.lat) * 111200, dx = (lon - STAD_CENTRUM.lon) * 66700;
    if (Math.hypot(dx, dy) < 450) return `${w} in het centrum van Groningen`;
    const dir = Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? 'Noord' : 'Zuid') : (dx > 0 ? 'Oost' : 'West');
    return `${w} in Groningen-${dir}`;
  }
  return `${w} in ${plaats ? plaats.naam : 'de provincie'}`;
}

const ART_WOORDEN = /\b(monument|standbeeld|gedenkteken|gedenkplaat|plaquette|beeld|fontein|grafmonument|oorlogsmonument|verzetsmonument|bevrijdingsmonument|voor|aan|het|de|een)\b/gi;
const TITELS = /kinetisch|kubus|muurschildering|fontein|zonder titel|poort|kunstwerk|provinciaal|armeens|stadsmarkering|ome loeks|sint[ -]maarten|sint-joris|mercurius|neptunus|ceres|christus|madonna|gasmolecule|stadsmarkering|lente, zomer|joods|oorlog|verzet|bevrijding|vrouw met|man in|staand|zittend|knielende|moeder|danspaar|tiggeljongen|vogelvanger|werkmanbrug|het witte paard|hooiruiters|zonder titel/i;
// Is de bronnaam de naam van een (historisch) persoon? Dan komt die naam niet in de speltekst.
export function isPersoonsNaam(naam, klassen = [], soort = '') {
  const n = String(naam || '').trim();
  if (!n || TITELS.test(n)) return false;
  if (!['staand', 'zittend', 'buste', 'ruiter', 'stele', 'zuil', 'abstract'].includes(soort) && soort !== '') return false;
  const kern = n.replace(/\s[–-]\s/g, ' ').replace(/(\p{L})monument\b/giu, '$1').replace(ART_WOORDEN, ' ').replace(/\s+/g, ' ').trim();
  if (!kern) return false;
  const tokens = kern.split(' ');
  const hoofd = tokens.filter((t) => !/^(van|de|der|den|von|het|'t|ten|ter|te|la|le|du)$/i.test(t));
  if (!hoofd.length || hoofd.length > 5) return false;
  if (!hoofd.every((t) => /^[A-Z\u00C0-\u00DE][\p{L}.\-'’]+$/u.test(t))) return false;
  if (hoofd.length >= 2) return true;
  // één woord: alleen een persoon als het een gedenkteken of standbeeld is
  return klassen.some((k) => /gedenkteken|gedenkmonument/i.test(k)) && soort !== 'abstract';
}
// Haal een kunstenaar tussen haakjes weg en maak een bruikbare titel.
export function cleanNaam(naam) {
  let n = String(naam || '').trim();
  n = n.replace(/\s*\([^)]*\)\s*$/, (m) => (/\p{Lu}\p{Ll}+ (?:\p{Lu}\p{Ll}+|van|de)/u.test(m) || /\d{4}/.test(m) ? '' : m));
  return n.trim();
}

// --- indeling op soort -----------------------------------------------------------------------------------------------------
export function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export const pick = (arr, seed) => arr[hash(seed) % arr.length];

const MAT_TAG = [[/corten/i, 'corten'], [/bronze|brass|messing|copper/i, 'brons'], [/marble/i, 'marmer'], [/glass/i, 'glas'], [/ceramic|polyester/i, 'kleurig'], [/steel|iron|metal|alumin/i, 'staal'], [/concrete/i, 'beton'], [/stone|granite|limestone|rock|brick/i, 'steen'], [/wood/i, 'hout']];
export function materiaalUitTag(m) { if (!m) return ''; for (const [re, v] of MAT_TAG) if (re.test(m)) return v; return ''; }

export function classify({ naam = '', klassen = [], tags = {}, persoon = false } = {}) {
  const n = persoon ? '' : String(naam).toLowerCase(), k = klassen.join(' ').toLowerCase();
  const at = String(tags.artwork_type || '').toLowerCase(), mem = String(tags.memorial || '').toLowerCase();
  const all = `${n} ${k} ${at} ${mem}`;
  const seed = naam + (tags.id || '') + String(tags.start_date || '');
  const matTag = materiaalUitTag(tags.material);
  let soort = 'abstract', sub = '', materiaal = '';
  if (/muurschildering|mural|muurplastiek|wandschildering|graffiti/.test(all)) soort = 'muur';
  else if (tags.amenity === 'fountain' || /fontein|fountain/.test(all)) soort = 'fontein';
  else if (/kinetisch|windspel|draaiend/.test(all)) soort = 'kinetisch';
  else if (/hooiruiter/.test(all)) soort = 'abstract';
  else if (/ruiterstandbeeld|\bruiter\b|equestrian|sint-joris|sint joris/.test(all) && !/ruiters?horn/.test(all)) soort = 'ruiter';
  else if (/\b(paard|peerd|veulen|wisent|bizon|koe|koeien|stier|schaap|schapen|herdershond|heideschaap|zeehond|robbe|vis|walvis|vogel|lepelaar|haan|ooievaar|zwaan|eend|duif|raaf|uil|olifant|olifantje|hond|kat)\b/.test(all) && !/vrouw met|man met/.test(all)) {
    soort = 'dier';
    sub = /\b(paard|peerd|veulen)\b/.test(all) ? 'paard' : /\b(wisent|bizon|koe|koeien|stier|olifant|olifantje)\b/.test(all) ? 'koe' : /\b(schaap|schapen|hond|herdershond|heideschaap|kat)\b/.test(all) ? 'schaap' : /\b(zeehond|robbe)\b/.test(all) ? 'zeehond' : /\b(vis|walvis)\b/.test(all) ? 'vis' : 'vogel';
  } else if (/buste|borstbeeld|portret|hoofd/.test(all)) soort = 'buste';
  else if (/zittend|ligstoel|liggend|liggende|\bzit\b/.test(all)) { soort = 'zittend'; sub = /ligg|ligstoel/.test(all) ? 'lig' : 'zit'; }
  else if (/poort|portaal|gate/.test(all)) soort = 'poort';
  else if (/obelisk|\bzuil\b|pilaar|\bbaken\b|\bpaal\b|\btoren\b|zonnewijzer|palen/.test(all) || mem === 'obelisk' || mem === 'pillar') { soort = 'zuil'; sub = /obelisk/.test(all) ? 'obelisk' : 'zuil'; }
  else if (/plaquette|gedenkplaat|plaat\b|stele|gedenkteken|gedenkmonument|monument|herdenking|oorlogs|verzet|bevrijding|joods|memorial|plaque/.test(all) && !/standbeeld|beeld\b/.test(all)) { soort = 'stele'; sub = /plaquette|plaat|plaque/.test(all) ? 'plaat' : 'stele'; }
  else if (/standbeeld|statue|\bman\b|vrouw|jongen|meisje|\bkind\b|moeder|jongeling|wandelaar|danspaar|tiggeljongen|knielende|vogelvanger|loper|werker|travailleur|schoolmeisje|zonaanbidster|madonna|mannetje|mannes|wadloper|torso/.test(all) || /statue|sculpture/.test(at) && /bronze|brons/.test(matTag + 'brons') && matTag === 'brons') {
    soort = 'staand'; sub = /vrouw|meisje|moeder|madonna|zonaanbidster|torso/.test(all) ? 'vrouw' : /kind|jongen|jongeling|tiggeljongen|knielende/.test(all) ? 'kind' : /danspaar|groep|mannes|kloostergroep/.test(all) ? 'groep' : 'man';
  } else {
    soort = 'abstract';
    sub = /kubus/.test(all) ? 'kubus' : /\bruit\b/.test(all) ? 'ruit' : /\bring\b|cirkel|discoid|\bboeg\b/.test(all) ? 'ring' : /molecuul|molecule|\bbol\b|bollen/.test(all) ? 'bollen' : /\bgolf\b|meander|\blint\b|\bram\b/.test(all) ? 'golf' : /boog|brug|pijl|balken/.test(all) ? 'boog' : /spiraal|phyllotaxis|schakels/.test(all) ? 'spiraal' : pick(SUBS.abstract, seed);
  }
  if (!sub) sub = pick(SUBS[soort], seed);
  if (soort === 'abstract' && !SUBS.abstract.includes(sub)) sub = pick(SUBS.abstract, seed);
  const dflt = { staand: 'brons', zittend: 'brons', ruiter: 'brons', dier: 'brons', buste: 'brons', zuil: 'steen', fontein: 'steen', abstract: 'staal', poort: 'staal', stele: 'steen', muur: 'kleurig', kinetisch: 'staal' };
  materiaal = matTag || dflt[soort];
  if (materiaal === 'brons') { const jr = Number(/(\d{4})/.exec(String(tags.start_date || ''))?.[1]) || 0; if ((jr && jr < 1995) || (!jr && hash(seed) % 3 === 0)) materiaal = 'patina'; }
  if (materiaal === 'staal' && /roest|corten/.test(all)) materiaal = 'corten';
  if (soort === 'muur') materiaal = 'kleurig';
  return { soort, sub, materiaal };
}

// afmetingen: h = hoogte van het beeld zelf (m), b = breedte (m); een sokkel komt er apart onder (sokkelHoogte)
const AF = { staand: [1.8, 2.5, 0.8], zittend: [1.1, 1.5, 1.2], ruiter: [3, 3.8, 1.6], dier: [1.2, 2, 1.8], buste: [0.6, 0.8, 0.5], zuil: [3.5, 7, 0.9], fontein: [1.4, 2.4, 3], abstract: [2.4, 5, 2.6], poort: [3.2, 4.2, 4], stele: [1, 1.8, 0.8], muur: [4.5, 8, 9], kinetisch: [3, 5, 2.5] };
export function defaultAfmeting(soort, sub, seed, hWd = 0) {
  const [a, z, w] = AF[soort] || AF.abstract;
  const f = (hash(seed + '|h') % 1000) / 1000;
  let h = a + (z - a) * f;
  if (soort === 'dier') h = { paard: 1.5, koe: 1.3, schaap: 0.8, zeehond: 0.7, vis: 1.2, vogel: 1, olifant: 1.6 }[sub] * (0.85 + 0.4 * f);
  if (hWd > 0.3 && hWd < 30) h = hWd;
  const b = w * (0.8 + 0.5 * ((hash(seed + '|b') % 1000) / 1000));
  return { h: Math.round(h * 100) / 100, b: Math.round(b * 100) / 100 };
}
export const sokkelHoogte = (soort, h) => ({ staand: 0.9, zittend: 0.5, ruiter: 1.6, dier: 0.45, buste: 1.2, zuil: 0.35, fontein: 0, abstract: 0.12, poort: 0, stele: 0.1, muur: 0, kinetisch: 0.2 }[soort] ?? 0.2) * (soort === 'staand' && h > 2.8 ? 1.3 : 1);

// De ontdekkingsregel: kort en neutraal, nooit een persoonsnaam, nooit een grap bij gevoelige onderwerpen.
const DIER_TXT = { olifant: 'een olifant', paard: 'een paard', koe: 'een groot hoefdier', schaap: 'een schaap of herdershond', zeehond: 'een zeehond', vis: 'een vis', vogel: 'een vogel' };
const MAT_TXT = { brons: 'brons', patina: 'groen verweerd brons', staal: 'staal', corten: 'roestbruin staal', steen: 'steen', marmer: 'wit marmer', beton: 'beton', glas: 'glas', kleurig: 'kleurige verf', hout: 'hout' };
export function ontdekTekst(r) {
  const m = MAT_TXT[r.materiaal] || 'steen';
  const plek = r.plaats ? ` in ${r.plaats}` : '';
  switch (r.soort) {
    case 'staand': return r.persoon ? `Je ziet een standbeeld van een historische figuur${plek}, van ${m}, op een sokkel.` : `Je ziet een beeld van een staande figuur${plek}, van ${m}.`;
    case 'zittend': return `Je ziet een ${r.sub === 'lig' ? 'liggend' : 'zittend'} beeld${plek}, van ${m}.`;
    case 'ruiter': return `Je ziet een ruiterstandbeeld${plek}, van ${m}.`;
    case 'dier': return `Je ziet een beeld van ${DIER_TXT[r.sub] || 'een dier'}${plek}, van ${m}.`;
    case 'buste': return `Je ziet een borstbeeld op een sokkel${plek}, van ${m}.`;
    case 'zuil': return `Je ziet een ${r.sub === 'obelisk' ? 'obelisk' : 'zuil'}${plek}, van ${m}.`;
    case 'fontein': return `Je ziet een fontein${plek}, van ${m}.`;
    case 'poort': return `Je loopt langs een kunstwerk in de vorm van een poort${plek}.`;
    case 'stele': return `Je ziet een gedenkteken${plek}, een stille plek om even bij stil te staan.`;
    case 'muur': return `Je ziet een muurschildering${plek}, vol kleurvlakken.`;
    case 'kinetisch': return `Je ziet een kunstwerk dat langzaam draait${plek}.`;
    default: return `Je ziet een abstract kunstwerk${plek}, van ${m}.`;
  }
}
