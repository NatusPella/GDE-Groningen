// De typologiebibliotheek van de top 5000 herkenbare gebouwen (docs/TOP5000-GEBOUWEN.md): per type 2 tot 5 varianten als DATA, met
// eigen gevelritme (traveebreedte, raambreedte, raamhoogte), plint, kroonlijst, lisenen, banden, raamomlijsting, risaliet met bekroning,
// entreepartij, dakbekroning (toren, dakruiter, lantaarn, schoorsteen, opbouw), gevelvlak (galerij, balkon, erker) en de gevel- en
// daksoort als er geen gemeten kleur of dakvorm is. top5000.js tekent het; scripts/world/top5000_selectie.mjs kiest de panden.
// Puur: geen DOM, geen three.js, geen opslag. De keuze van de variant hangt alleen af van het pand-id en het bouwjaar, dus elke speler
// (Samen spelen) bouwt hetzelfde pand zonder dat er iets gestuurd wordt.

export const TYPES = ['kerk', 'kapel', 'school', 'zorg', 'kantoor', 'flat', 'winkel', 'horeca', 'fabriek', 'boerderij', 'villa', 'raadhuis', 'cultuur', 'sport', 'ov',
  'kasteel', 'molen', 'dienst', 'parkeergarage'];
// Nederlandse namen voor de documentatie en de galerij
export const TYPE_NAMES = {
  kerk: 'kerk', kapel: 'kapel of aula (ook op een begraafplaats)', school: 'school', zorg: 'ziekenhuis of zorggebouw', kantoor: 'kantoor', flat: 'flat of woontoren',
  winkel: 'winkelpand of -complex', horeca: 'café, restaurant of hotel', fabriek: 'fabriek, silo of pakhuis', boerderij: 'boerderij of stolp', villa: 'villa of herenhuis',
  raadhuis: 'gemeentehuis of raadhuis', cultuur: 'theater, museum of bibliotheek', sport: 'sporthal of zwembad', ov: 'station of OV-gebouw', kasteel: 'kasteel of borg', molen: 'molen',
  dienst: 'brandweer, politie of post', parkeergarage: 'parkeergarage',
};
// Bronvlaggen per pand (bitmasker in de lijst)
export const FLAGS = { rijksmonument: 1, erfgoed: 2, historisch: 4, wikidata: 8, wikipedia: 16, naam: 32, gevelkleur: 64, centrum: 128, plein: 256, kruispunt: 512, water: 1024, skyline: 2048, vorm: 4096, dak3dbag: 8192 };

// Een variant. Maten in meters. jaar: [van, tot] waar de variant bij past (de keuze geeft voorrang aan een passende variant).
// rhythm: het gevelritme voor de gevelgenerator (models3d_buildings.js style: w raambreedte, bay traveebreedte, hRatio raamhoogte per laag).
// hal: een hoge ruimte (kerk, hal): een enkele laag met hoge ramen. wand/dak: de gevel- en dakklasse als de data niets weet.
// dakkapel: dakkapellen op een schuin dak (de meeste oude woon-, winkel- en dienstpanden in de straatbeelden hadden ze).
const V = (o) => ({ jaar: [0, 9999], hal: false, plint: null, kroon: null, lisenen: null, banden: false, omlijsting: null, risaliet: null, entree: null, kroning: null,
  schoorstenen: 0, gevelvlak: null, dakkapel: false, wand: null, dak: null, ...o });

export const VARIANTS = {
  kerk: [
    V({ key: 'neogotisch', jaar: [1850, 1935], hal: true, rhythm: { bay: 4.2, w: 1.6, hRatio: 0.62 }, plint: { h: 0.9, out: 0.12, tone: 'steen' }, lisenen: { every: 1, w: 0.55, out: 0.35, tone: 'wand' },
      omlijsting: 'boog', entree: { kind: 'portaal', w: 3.2, d: 1.6 }, kroning: { kind: 'toren', pos: 'voor', size: 0.32, spits: 'naald' }, wand: 'baksteen-rood', dak: 'gable' }),
    V({ key: 'romaans-dorps', jaar: [0, 1600], hal: true, rhythm: { bay: 5.5, w: 1.2, hRatio: 0.42 }, plint: { h: 0.7, out: 0.1, tone: 'steen' }, lisenen: { every: 1, w: 0.45, out: 0.15, tone: 'wand' },
      kroon: { h: 0.35, out: 0.12, tand: true, tone: 'wand' }, omlijsting: 'boog', entree: { kind: 'portaal', w: 2.4, d: 1.2 }, kroning: { kind: 'toren', pos: 'voor', size: 0.38, spits: 'zadel' }, wand: 'baksteen-rood', dak: 'gable' }),
    V({ key: 'zaalkerk', jaar: [1600, 1900], hal: true, rhythm: { bay: 4.6, w: 1.5, hRatio: 0.55 }, plint: { h: 0.6, out: 0.08, tone: 'steen' }, kroon: { h: 0.4, out: 0.2, tone: 'licht' },
      omlijsting: 'boog', risaliet: { w: 0.34, out: 0.45, rise: 2.2, crown: 'fronton' }, entree: { kind: 'trap', w: 2.2, d: 1.4 }, kroning: { kind: 'dakruiter', pos: 'voor', size: 0.18 }, wand: 'baksteen-bruin', dak: 'hip' }),
    V({ key: 'wederopbouw', jaar: [1945, 1975], hal: true, rhythm: { bay: 3.4, w: 1.0, hRatio: 0.78 }, plint: { h: 0.5, out: 0.06, tone: 'donker' }, omlijsting: 'strak',
      entree: { kind: 'luifel', w: 4.5, d: 2.2 }, kroning: { kind: 'toren', pos: 'hoek', size: 0.22, spits: 'plat' }, wand: 'baksteen-geel', dak: 'gable' }),
  ],
  kapel: [
    V({ key: 'kapel-baksteen', hal: true, rhythm: { bay: 3.2, w: 1.0, hRatio: 0.6 }, plint: { h: 0.5, out: 0.08, tone: 'steen' }, lisenen: { every: 1, w: 0.5, out: 0.3, tone: 'wand' }, banden: true, omlijsting: 'boog', entree: { kind: 'portaal', w: 1.8, d: 1.0 },
      kroning: { kind: 'dakruiter', pos: 'voor', size: 0.16 }, wand: 'baksteen-rood', dak: 'gable' }),
    V({ key: 'aula-modern', jaar: [1950, 9999], hal: true, rhythm: { bay: 2.6, w: 1.6, hRatio: 0.7 }, plint: { h: 0.35, out: 0.05, tone: 'donker' }, kroon: { h: 0.45, out: 0.35, tone: 'donker' },
      lisenen: { every: 1, w: 0.3, out: 0.12, tone: 'donker' },
      omlijsting: 'strak', entree: { kind: 'luifel', w: 4, d: 2.5 }, wand: 'baksteen-bruin', dak: 'flat' }),
  ],
  school: [
    V({ key: 'schoolgebouw-1910', dakkapel: true, jaar: [1880, 1940], rhythm: { bay: 3.4, w: 1.9, hRatio: 0.62 }, plint: { h: 0.9, out: 0.1, tone: 'steen' }, banden: true, kroon: { h: 0.3, out: 0.25, tone: 'licht' },
      omlijsting: 'klassiek', risaliet: { w: 0.22, out: 0.5, rise: 2.5, crown: 'topgevel' }, entree: { kind: 'portaal', w: 2.6, d: 1.4 }, kroning: { kind: 'dakruiter', pos: 'midden', size: 0.14 }, schoorstenen: 2, wand: 'baksteen-rood', dak: 'hip' }),
    V({ key: 'amsterdamse-school', jaar: [1915, 1945], rhythm: { bay: 2.8, w: 1.6, hRatio: 0.58 }, plint: { h: 1.0, out: 0.08, tone: 'donker' }, lisenen: { every: 2, w: 0.4, out: 0.18, tone: 'wand' },
      kroon: { h: 0.6, out: 0.15, tone: 'wand' }, omlijsting: 'strak', risaliet: { w: 0.18, out: 0.6, rise: 4.0, crown: 'plat' }, entree: { kind: 'portaal', w: 2.2, d: 1.2 }, wand: 'baksteen-bruin', dak: 'flat' }),
    V({ key: 'wederopbouw-school', jaar: [1945, 1975], rhythm: { bay: 3.0, w: 2.4, hRatio: 0.66 }, plint: { h: 0.6, out: 0.05, tone: 'donker' }, kroon: { h: 0.35, out: 0.3, tone: 'licht' },
      omlijsting: 'strak', entree: { kind: 'luifel', w: 5, d: 2.4 }, wand: 'baksteen-geel', dak: 'flat' }),
    V({ key: 'scholencomplex-nieuw', jaar: [1975, 9999], rhythm: { bay: 2.4, w: 1.8, hRatio: 0.6 }, plint: { h: 0.4, out: 0.04, tone: 'donker' }, kroon: { h: 0.6, out: 0.1, tone: 'donker' },
      omlijsting: 'strak', entree: { kind: 'kap', w: 6, d: 3.5 }, kroning: { kind: 'opbouw', pos: 'midden', size: 0.25 }, wand: 'baksteen-oranje', dak: 'flat' }),
  ],
  zorg: [
    V({ key: 'gasthuis', dakkapel: true, jaar: [0, 1930], rhythm: { bay: 3.0, w: 1.3, hRatio: 0.58 }, plint: { h: 0.8, out: 0.1, tone: 'steen' }, banden: true, omlijsting: 'klassiek', risaliet: { w: 0.2, out: 0.4, rise: 2.0, crown: 'fronton' },
      entree: { kind: 'portaal', w: 2.2, d: 1.2 }, schoorstenen: 2, wand: 'baksteen-rood', dak: 'gable' }),
    V({ key: 'ziekenhuis-paviljoen', jaar: [1930, 1980], rhythm: { bay: 3.6, w: 2.6, hRatio: 0.55 }, plint: { h: 0.5, out: 0.05, tone: 'donker' }, kroon: { h: 0.45, out: 0.3, tone: 'licht' },
      omlijsting: 'strak', gevelvlak: 'balkon', entree: { kind: 'kap', w: 8, d: 4 }, kroning: { kind: 'opbouw', pos: 'midden', size: 0.22 }, wand: 'baksteen-geel', dak: 'flat' }),
    V({ key: 'zorgcentrum-nieuw', jaar: [1980, 9999], rhythm: { bay: 2.8, w: 1.8, hRatio: 0.6 }, plint: { h: 0.4, out: 0.04, tone: 'donker' }, kroon: { h: 0.5, out: 0.12, tone: 'donker' },
      omlijsting: 'strak', gevelvlak: 'loggia', entree: { kind: 'kap', w: 7, d: 3.5 }, wand: 'baksteen-bruin', dak: 'flat' }),
  ],
  kantoor: [
    V({ key: 'bankgebouw-1900', dakkapel: true, jaar: [1860, 1940], rhythm: { bay: 2.9, w: 1.4, hRatio: 0.6 }, plint: { h: 1.6, out: 0.15, tone: 'steen' }, banden: true, kroon: { h: 0.55, out: 0.35, tand: true, tone: 'licht' },
      lisenen: { every: 2, w: 0.5, out: 0.15, tone: 'licht' }, omlijsting: 'klassiek', entree: { kind: 'trap', w: 2.4, d: 1.2 }, kroning: { kind: 'koepel', pos: 'hoek', size: 0.2 }, wand: 'pleister-creme', dak: 'hip' }),
    V({ key: 'kantoor-wederopbouw', jaar: [1945, 1975], rhythm: { bay: 1.8, w: 1.4, hRatio: 0.55 }, plint: { h: 0.9, out: 0.06, tone: 'donker' }, kroon: { h: 0.4, out: 0.4, tone: 'licht' },
      lisenen: { every: 1, w: 0.25, out: 0.12, tone: 'licht' }, omlijsting: 'strak', entree: { kind: 'luifel', w: 5, d: 2.2 }, wand: 'beton', dak: 'flat' }),
    V({ key: 'glaskantoor', jaar: [1975, 9999], rhythm: { bay: 1.5, w: 1.35, hRatio: 0.8 }, plint: { h: 0.3, out: 0.03, tone: 'donker' }, kroon: { h: 0.9, out: 0.05, tone: 'metaal' },
      lisenen: { every: 1, w: 0.12, out: 0.1, tone: 'metaal' }, entree: { kind: 'kap', w: 6, d: 3 }, kroning: { kind: 'opbouw', pos: 'midden', size: 0.3 }, wand: 'glas', dak: 'flat' }),
    V({ key: 'kantoor-baksteen', jaar: [1975, 2005], rhythm: { bay: 2.4, w: 1.6, hRatio: 0.55 }, plint: { h: 0.6, out: 0.05, tone: 'donker' }, banden: true, kroon: { h: 0.6, out: 0.08, tone: 'donker' },
      omlijsting: 'strak', entree: { kind: 'kap', w: 5, d: 2.5 }, wand: 'baksteen-bruin', dak: 'flat' }),
  ],
  flat: [
    V({ key: 'portiekflat', jaar: [1945, 1970], rhythm: { bay: 2.9, w: 1.8, hRatio: 0.52 }, plint: { h: 0.7, out: 0.05, tone: 'donker' }, kroon: { h: 0.35, out: 0.25, tone: 'licht' },
      omlijsting: 'strak', gevelvlak: 'balkon', entree: { kind: 'luifel', w: 2.8, d: 1.4 }, schoorstenen: 2, wand: 'baksteen-geel', dak: 'flat' }),
    V({ key: 'galerijflat', jaar: [1960, 1985], rhythm: { bay: 2.7, w: 1.9, hRatio: 0.5 }, plint: { h: 0.5, out: 0.04, tone: 'donker' }, kroon: { h: 0.45, out: 0.2, tone: 'beton' },
      gevelvlak: 'galerij', entree: { kind: 'luifel', w: 4, d: 2 }, kroning: { kind: 'opbouw', pos: 'hoek', size: 0.18 }, wand: 'beton', dak: 'flat' }),
    V({ key: 'woontoren', jaar: [1985, 9999], rhythm: { bay: 2.4, w: 1.6, hRatio: 0.6 }, plint: { h: 0.6, out: 0.05, tone: 'donker' }, kroon: { h: 1.0, out: 0.06, tone: 'metaal' },
      lisenen: { every: 2, w: 0.3, out: 0.12, tone: 'licht' }, gevelvlak: 'balkon', entree: { kind: 'kap', w: 5, d: 2.5 }, kroning: { kind: 'opbouw', pos: 'midden', size: 0.25 }, wand: 'baksteen-bruin', dak: 'flat' }),
    V({ key: 'stadsblok-1900', dakkapel: true, jaar: [0, 1945], rhythm: { bay: 2.4, w: 1.15, hRatio: 0.58 }, plint: { h: 0.8, out: 0.08, tone: 'steen' }, banden: true, kroon: { h: 0.4, out: 0.3, tand: true, tone: 'licht' },
      omlijsting: 'klassiek', gevelvlak: 'erker', entree: { kind: 'trap', w: 1.4, d: 1.0 }, schoorstenen: 3, wand: 'baksteen-rood', dak: 'gable' }),
  ],
  winkel: [
    V({ key: 'winkelpand-1900', dakkapel: true, jaar: [0, 1940], rhythm: { bay: 2.2, w: 1.05, hRatio: 0.6 }, plint: { h: 0.4, out: 0.06, tone: 'steen' }, banden: true, kroon: { h: 0.4, out: 0.3, tand: true, tone: 'licht' },
      omlijsting: 'klassiek', risaliet: { w: 0.3, out: 0.12, rise: 1.6, crown: 'topgevel' }, entree: { kind: 'luifel', w: 3, d: 1.2 }, schoorstenen: 1, wand: 'baksteen-rood', dak: 'gable' }),
    V({ key: 'warenhuis', jaar: [1900, 1970], rhythm: { bay: 3.6, w: 2.8, hRatio: 0.6 }, plint: { h: 0.4, out: 0.05, tone: 'donker' }, lisenen: { every: 1, w: 0.45, out: 0.2, tone: 'licht' },
      kroon: { h: 0.7, out: 0.35, tone: 'licht' }, entree: { kind: 'luifel', w: 8, d: 2.2 }, kroning: { kind: 'opbouw', pos: 'hoek', size: 0.2 }, wand: 'pleister-creme', dak: 'flat' }),
    V({ key: 'winkelcentrum', jaar: [1965, 9999], rhythm: { bay: 3.0, w: 2.6, hRatio: 0.7 }, plint: { h: 0.3, out: 0.03, tone: 'donker' }, kroon: { h: 1.2, out: 0.15, tone: 'metaal' },
      entree: { kind: 'kap', w: 9, d: 4 }, kroning: { kind: 'lantaarn', pos: 'midden', size: 0.25 }, wand: 'baksteen-bruin', dak: 'flat' }),
  ],
  horeca: [
    V({ key: 'stadscafe', dakkapel: true, jaar: [0, 1945], rhythm: { bay: 2.3, w: 1.2, hRatio: 0.62 }, plint: { h: 0.5, out: 0.06, tone: 'steen' }, kroon: { h: 0.35, out: 0.25, tand: true, tone: 'licht' },
      omlijsting: 'klassiek', entree: { kind: 'luifel', w: 3.5, d: 1.8 }, gevelvlak: 'erker', schoorstenen: 1, wand: 'baksteen-rood', dak: 'gable' }),
    V({ key: 'hotel-1900', dakkapel: true, jaar: [1870, 1940], rhythm: { bay: 2.8, w: 1.3, hRatio: 0.6 }, plint: { h: 1.0, out: 0.1, tone: 'steen' }, banden: true, kroon: { h: 0.5, out: 0.35, tand: true, tone: 'licht' },
      omlijsting: 'klassiek', gevelvlak: 'balkon', entree: { kind: 'trap', w: 2.6, d: 1.4 }, kroning: { kind: 'koepel', pos: 'hoek', size: 0.18 }, wand: 'pleister-wit', dak: 'hip' }),
    V({ key: 'paviljoen', jaar: [1950, 9999], rhythm: { bay: 2.6, w: 2.2, hRatio: 0.75 }, plint: { h: 0.3, out: 0.04, tone: 'donker' }, kroon: { h: 0.4, out: 0.6, tone: 'donker' },
      entree: { kind: 'luifel', w: 5, d: 2.5 }, wand: 'hout', dak: 'flat' }),
  ],
  fabriek: [
    V({ key: 'fabriek-1900', jaar: [0, 1940], rhythm: { bay: 4.0, w: 1.8, hRatio: 0.5 }, plint: { h: 0.8, out: 0.08, tone: 'donker' }, lisenen: { every: 1, w: 0.6, out: 0.25, tone: 'wand' },
      omlijsting: 'boog', kroning: { kind: 'schoorsteen', pos: 'hoek', size: 0.12 }, wand: 'baksteen-rood', dak: 'gable' }),
    V({ key: 'pakhuis', jaar: [0, 1930], rhythm: { bay: 2.8, w: 1.1, hRatio: 0.45 }, plint: { h: 0.5, out: 0.06, tone: 'donker' }, omlijsting: 'boog', risaliet: { w: 0.2, out: 0.08, rise: 1.6, crown: 'trap' },
      entree: { kind: 'luik', w: 1.8, d: 0.4 }, wand: 'baksteen-bruin', dak: 'gable' }),
    V({ key: 'silo', jaar: [1900, 9999], rhythm: { bay: 5.0, w: 0.9, hRatio: 0.3 }, plint: { h: 0.6, out: 0.04, tone: 'beton' }, kroon: { h: 0.5, out: 0.1, tone: 'beton' }, kroning: { kind: 'opbouw', pos: 'midden', size: 0.3 },
      gevelvlak: 'silo', wand: 'beton', dak: 'flat' }),
    V({ key: 'hal-modern', jaar: [1960, 9999], hal: true, rhythm: { bay: 6.0, w: 3.2, hRatio: 0.25 }, plint: { h: 0.9, out: 0.03, tone: 'beton' }, kroon: { h: 0.5, out: 0.08, tone: 'metaal' },
      lisenen: { every: 1, w: 0.3, out: 0.12, tone: 'metaal' }, banden: true,
      entree: { kind: 'kap', w: 5, d: 2.5 }, wand: 'metaal', dak: 'flat' }),
  ],
  boerderij: [
    V({ key: 'kop-hals-romp', rhythm: { bay: 2.6, w: 1.1, hRatio: 0.55 }, plint: { h: 0.5, out: 0.06, tone: 'donker' }, omlijsting: 'klassiek', entree: { kind: 'stoep', w: 1.2, d: 0.9 },
      kroning: { kind: 'schoorsteen', pos: 'voor', size: 0.1 }, schoorstenen: 2, wand: 'baksteen-rood', dak: 'hip' }),
    V({ key: 'stolp', rhythm: { bay: 2.4, w: 1.0, hRatio: 0.5 }, plint: { h: 0.45, out: 0.06, tone: 'donker' }, omlijsting: 'klassiek', entree: { kind: 'stoep', w: 1.2, d: 0.9 }, schoorstenen: 1, wand: 'baksteen-rood', dak: 'hip' }),
    V({ key: 'herenboerderij', dakkapel: true, jaar: [1850, 1930], rhythm: { bay: 2.8, w: 1.2, hRatio: 0.6 }, plint: { h: 0.7, out: 0.08, tone: 'steen' }, kroon: { h: 0.35, out: 0.3, tone: 'licht' }, omlijsting: 'klassiek',
      risaliet: { w: 0.28, out: 0.3, rise: 1.8, crown: 'fronton' }, entree: { kind: 'trap', w: 1.6, d: 1.1 }, schoorstenen: 2, wand: 'baksteen-bruin', dak: 'hip' }),
  ],
  villa: [
    V({ key: 'herenhuis', dakkapel: true, jaar: [1600, 1900], rhythm: { bay: 2.3, w: 1.1, hRatio: 0.62 }, plint: { h: 0.8, out: 0.08, tone: 'steen' }, banden: true, kroon: { h: 0.4, out: 0.35, tand: true, tone: 'licht' },
      omlijsting: 'klassiek', entree: { kind: 'trap', w: 1.4, d: 1.1 }, schoorstenen: 2, wand: 'pleister-wit', dak: 'gable' }),
    V({ key: 'trapgevelhuis', jaar: [0, 1750], rhythm: { bay: 2.1, w: 1.0, hRatio: 0.55 }, plint: { h: 0.6, out: 0.06, tone: 'steen' }, banden: true, omlijsting: 'boog',
      risaliet: { w: 1.0, out: 0.02, rise: 3.0, crown: 'trap' }, entree: { kind: 'stoep', w: 1.2, d: 0.9 }, schoorstenen: 1, wand: 'baksteen-rood', dak: 'gable' }),
    V({ key: 'jugendstilvilla', dakkapel: true, jaar: [1890, 1935], rhythm: { bay: 2.5, w: 1.3, hRatio: 0.58 }, plint: { h: 0.7, out: 0.08, tone: 'donker' }, kroon: { h: 0.3, out: 0.45, tone: 'licht' }, omlijsting: 'boog',
      gevelvlak: 'erker', entree: { kind: 'luifel', w: 2.0, d: 1.2 }, kroning: { kind: 'toren', pos: 'hoek', size: 0.2, spits: 'naald' }, schoorstenen: 2, wand: 'baksteen-oranje', dak: 'hip' }),
    V({ key: 'notabelenvilla', dakkapel: true, jaar: [1850, 1910], rhythm: { bay: 2.6, w: 1.2, hRatio: 0.62 }, plint: { h: 0.8, out: 0.08, tone: 'steen' }, kroon: { h: 0.45, out: 0.4, tand: true, tone: 'licht' },
      omlijsting: 'klassiek', risaliet: { w: 0.33, out: 0.35, rise: 1.4, crown: 'fronton' }, entree: { kind: 'trap', w: 1.8, d: 1.3 }, schoorstenen: 2, wand: 'pleister-creme', dak: 'hip' }),
    V({ key: 'villa-modern', jaar: [1930, 9999], rhythm: { bay: 2.8, w: 2.0, hRatio: 0.6 }, plint: { h: 0.3, out: 0.04, tone: 'donker' }, kroon: { h: 0.3, out: 0.5, tone: 'licht' },
      gevelvlak: 'balkon', entree: { kind: 'luifel', w: 2.4, d: 1.4 }, schoorstenen: 1, wand: 'pleister-wit', dak: 'flat' }),
  ],
  raadhuis: [
    V({ key: 'raadhuis-1900', dakkapel: true, jaar: [0, 1940], rhythm: { bay: 2.8, w: 1.3, hRatio: 0.62 }, plint: { h: 1.0, out: 0.12, tone: 'steen' }, banden: true, kroon: { h: 0.45, out: 0.35, tand: true, tone: 'licht' },
      omlijsting: 'klassiek', risaliet: { w: 0.3, out: 0.6, rise: 3.0, crown: 'trap' }, entree: { kind: 'trap', w: 3.0, d: 1.6 }, kroning: { kind: 'dakruiter', pos: 'midden', size: 0.16 }, schoorstenen: 2, wand: 'baksteen-rood', dak: 'hip' }),
    V({ key: 'gemeentehuis-modern', jaar: [1940, 9999], rhythm: { bay: 2.6, w: 1.9, hRatio: 0.62 }, plint: { h: 0.5, out: 0.05, tone: 'donker' }, kroon: { h: 0.5, out: 0.5, tone: 'licht' },
      omlijsting: 'strak', entree: { kind: 'kap', w: 7, d: 3 }, kroning: { kind: 'toren', pos: 'hoek', size: 0.18, spits: 'plat' }, wand: 'baksteen-bruin', dak: 'flat' }),
  ],
  cultuur: [
    V({ key: 'schouwburg-klassiek', jaar: [0, 1940], rhythm: { bay: 3.0, w: 1.4, hRatio: 0.62 }, plint: { h: 1.0, out: 0.12, tone: 'steen' }, kroon: { h: 0.6, out: 0.4, tand: true, tone: 'licht' },
      lisenen: { every: 1, w: 0.55, out: 0.2, tone: 'licht' }, omlijsting: 'klassiek', risaliet: { w: 0.36, out: 0.8, rise: 2.5, crown: 'fronton' }, entree: { kind: 'trap', w: 4, d: 2 }, wand: 'pleister-creme', dak: 'hip' }),
    V({ key: 'museum-baksteen', jaar: [1880, 1950], rhythm: { bay: 3.2, w: 1.5, hRatio: 0.58 }, plint: { h: 0.9, out: 0.1, tone: 'steen' }, banden: true, kroon: { h: 0.4, out: 0.25, tone: 'licht' },
      omlijsting: 'boog', risaliet: { w: 0.25, out: 0.5, rise: 3.0, crown: 'topgevel' }, entree: { kind: 'portaal', w: 3, d: 1.6 }, kroning: { kind: 'lantaarn', pos: 'midden', size: 0.16 }, wand: 'baksteen-rood', dak: 'gable' }),
    V({ key: 'cultuurhuis-modern', jaar: [1950, 9999], rhythm: { bay: 2.8, w: 2.4, hRatio: 0.75 }, plint: { h: 0.4, out: 0.04, tone: 'donker' }, kroon: { h: 0.9, out: 0.6, tone: 'donker' },
      entree: { kind: 'kap', w: 9, d: 4.5 }, kroning: { kind: 'opbouw', pos: 'voor', size: 0.35 }, wand: 'baksteen-bruin', dak: 'flat' }),
  ],
  sport: [
    V({ key: 'sporthal', jaar: [1960, 9999], hal: true, rhythm: { bay: 5.5, w: 3.5, hRatio: 0.25 }, plint: { h: 1.2, out: 0.04, tone: 'baksteen' }, kroon: { h: 0.6, out: 0.15, tone: 'metaal' },
      lisenen: { every: 1, w: 0.3, out: 0.14, tone: 'metaal' }, banden: true, gevelvlak: 'lamellen',
      entree: { kind: 'kap', w: 6, d: 3 }, wand: 'metaal', dak: 'flat' }),
    V({ key: 'zwembad', jaar: [1960, 9999], hal: true, rhythm: { bay: 4.0, w: 3.2, hRatio: 0.6 }, plint: { h: 0.6, out: 0.04, tone: 'donker' }, kroon: { h: 0.8, out: 0.3, tone: 'licht' },
      lisenen: { every: 1, w: 0.35, out: 0.12, tone: 'licht' }, banden: true,
      entree: { kind: 'kap', w: 7, d: 3.5 }, kroning: { kind: 'lantaarn', pos: 'midden', size: 0.3 }, wand: 'baksteen-geel', dak: 'flat' }),
    V({ key: 'gymzaal-oud', jaar: [0, 1960], hal: true, rhythm: { bay: 3.6, w: 1.6, hRatio: 0.45 }, plint: { h: 0.8, out: 0.08, tone: 'donker' }, lisenen: { every: 1, w: 0.4, out: 0.15, tone: 'wand' },
      omlijsting: 'strak', entree: { kind: 'luifel', w: 2.8, d: 1.4 }, wand: 'baksteen-rood', dak: 'gable' }),
  ],
  ov: [
    V({ key: 'stationsgebouw', dakkapel: true, jaar: [1860, 1940], rhythm: { bay: 3.0, w: 1.5, hRatio: 0.62 }, plint: { h: 0.9, out: 0.1, tone: 'steen' }, banden: true, kroon: { h: 0.4, out: 0.3, tand: true, tone: 'licht' },
      omlijsting: 'boog', risaliet: { w: 0.28, out: 0.4, rise: 2.4, crown: 'topgevel' }, entree: { kind: 'luifel', w: 10, d: 3.5 }, kroning: { kind: 'dakruiter', pos: 'midden', size: 0.12 }, schoorstenen: 2, wand: 'baksteen-rood', dak: 'gable' }),
    V({ key: 'busstation', jaar: [1950, 9999], hal: true, rhythm: { bay: 4.0, w: 3.4, hRatio: 0.7 }, plint: { h: 0.3, out: 0.03, tone: 'donker' }, kroon: { h: 0.5, out: 1.2, tone: 'metaal' },
      lisenen: { every: 1, w: 0.25, out: 0.1, tone: 'metaal' },
      entree: { kind: 'kap', w: 12, d: 5 }, wand: 'glas', dak: 'flat' }),
  ],
  kasteel: [
    V({ key: 'borg', jaar: [0, 1850], rhythm: { bay: 2.8, w: 1.2, hRatio: 0.62 }, plint: { h: 1.0, out: 0.12, tone: 'steen' }, banden: true, kroon: { h: 0.4, out: 0.3, tone: 'licht' },
      omlijsting: 'klassiek', risaliet: { w: 0.3, out: 0.3, rise: 3, crown: 'trap' }, entree: { kind: 'trap', w: 2.4, d: 1.8 }, kroning: { kind: 'toren', pos: 'hoek', size: 0.22, spits: 'naald' }, schoorstenen: 3, wand: 'baksteen-rood', dak: 'hip' }),
    V({ key: 'havezate', dakkapel: true, jaar: [0, 1900], rhythm: { bay: 2.6, w: 1.1, hRatio: 0.6 }, plint: { h: 0.8, out: 0.1, tone: 'steen' }, kroon: { h: 0.35, out: 0.3, tone: 'licht' }, omlijsting: 'klassiek',
      entree: { kind: 'trap', w: 2.0, d: 1.4 }, kroning: { kind: 'koepel', pos: 'midden', size: 0.14 }, schoorstenen: 2, wand: 'pleister-wit', dak: 'hip' }),
  ],
  molen: [
    V({ key: 'molenromp', hal: true, rhythm: { bay: 3.0, w: 0.8, hRatio: 0.3 }, plint: { h: 0.6, out: 0.08, tone: 'donker' }, banden: true, lisenen: { every: 1, w: 0.3, out: 0.1, tone: 'donker' }, entree: { kind: 'stoep', w: 1.2, d: 0.9 }, kroning: { kind: 'kap', pos: 'midden', size: 0.6 },
      wand: 'baksteen-donker', dak: 'flat' }),
    V({ key: 'molenschuur', rhythm: { bay: 3.0, w: 1.0, hRatio: 0.45 }, plint: { h: 0.5, out: 0.06, tone: 'donker' }, entree: { kind: 'luik', w: 2.0, d: 0.4 }, wand: 'hout', dak: 'gable' }),
  ],
  dienst: [
    V({ key: 'postkantoor-1900', dakkapel: true, jaar: [0, 1940], rhythm: { bay: 2.8, w: 1.4, hRatio: 0.6 }, plint: { h: 1.0, out: 0.12, tone: 'steen' }, banden: true, kroon: { h: 0.45, out: 0.3, tand: true, tone: 'licht' },
      omlijsting: 'klassiek', risaliet: { w: 0.3, out: 0.4, rise: 2.4, crown: 'topgevel' }, entree: { kind: 'trap', w: 2.6, d: 1.4 }, kroning: { kind: 'dakruiter', pos: 'midden', size: 0.12 }, wand: 'baksteen-rood', dak: 'hip' }),
    V({ key: 'brandweerkazerne', jaar: [1940, 9999], rhythm: { bay: 4.2, w: 3.6, hRatio: 0.7 }, plint: { h: 0.4, out: 0.04, tone: 'donker' }, kroon: { h: 0.5, out: 0.3, tone: 'licht' },
      entree: { kind: 'luifel', w: 4, d: 1.8 }, kroning: { kind: 'toren', pos: 'hoek', size: 0.16, spits: 'plat' }, wand: 'baksteen-bruin', dak: 'flat' }),
    V({ key: 'politiebureau', jaar: [1960, 9999], rhythm: { bay: 2.4, w: 1.6, hRatio: 0.55 }, plint: { h: 0.6, out: 0.05, tone: 'donker' }, kroon: { h: 0.5, out: 0.1, tone: 'donker' },
      omlijsting: 'strak', entree: { kind: 'kap', w: 5, d: 2.5 }, wand: 'baksteen-bruin', dak: 'flat' }),
  ],
  parkeergarage: [
    V({ key: 'garage-open', jaar: [1960, 9999], rhythm: { bay: 5.0, w: 4.6, hRatio: 0.45 }, plint: { h: 0.9, out: 0.05, tone: 'beton' }, banden: true, kroon: { h: 1.0, out: 0.05, tone: 'beton' },
      gevelvlak: 'lamellen', entree: { kind: 'kap', w: 7, d: 3 }, kroning: { kind: 'opbouw', pos: 'hoek', size: 0.15 }, wand: 'beton', dak: 'flat' }),
    V({ key: 'garage-gesloten', jaar: [1990, 9999], rhythm: { bay: 3.0, w: 2.2, hRatio: 0.35 }, plint: { h: 0.6, out: 0.05, tone: 'donker' }, banden: true, kroon: { h: 0.8, out: 0.08, tone: 'metaal' },
      gevelvlak: 'lamellen', entree: { kind: 'kap', w: 6, d: 3 }, wand: 'baksteen-bruin', dak: 'flat' }),
  ],
};

// 0..1 uit een pand-id (getal of tekst) en een kanaal: dezelfde uitkomst in node en in het spel
export function idUnit(id, k = 0) {
  const s = String(id) + '#' + k;
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
// De variant van een pand: de varianten waar het bouwjaar in valt (zonder jaar: allemaal), daarbinnen een vaste keuze uit het id.
export function variantOf(type, id, year = 0) {
  const vs = VARIANTS[type];
  if (!vs || !vs.length) return 0;
  const fit = [];
  vs.forEach((v, i) => { if (!year || (year >= v.jaar[0] && year < v.jaar[1])) fit.push(i); });
  // geen variant voor dat bouwjaar (een school van 1800 in een lijst die bij 1880 begint): de variant(en) met het dichtstbijzijnde
  // tijdvak, niet een willekeurige (straatbeelden en beeldvergelijking 19-12: een 18e-eeuws pand kreeg zo een scholencomplex van na 1975)
  if (!fit.length && year) {
    const gap = (v) => (year < v.jaar[0] ? v.jaar[0] - year : year - v.jaar[1]);
    const best = Math.min(...vs.map(gap));
    vs.forEach((v, i) => { if (gap(v) === best) fit.push(i); });
  }
  const pool = fit.length ? fit : vs.map((_, i) => i);
  return pool[Math.floor(idUnit(id, 1) * pool.length) % pool.length];
}
