// Het geluid van een stadswijk (S10, #1483): elke wijk van de stad heeft een karakter en elk karakter een eigen dagritme van lagen.
// Puur: geen Web Audio, geen kaart. ambience.js geeft de wijknaam (districtat.js) en het uur van de speldag en krijgt per laag een
// doelniveau (0 tot 1) terug; het koppelen aan klankbestanden gebeurt waar de bestaande lagen al hangen (SFX_MAP).
//   binnenstad   terrasgeroezemoes, fietsbellen, klokken; 's avonds vol, 's nachts alleen de laatste terrassen
//   studenten    fietsen, gelach, een feestje in de verte; laat op de avond en in het weekend gevoel van "nog even door"
//   woonwijk     buurtstemmen, een maaier, vogels; rustig na de avond
//   bedrijven    machines en vrachtwagens overdag; 's nachts een lage brom
//   groen        vogels, wind door bomen; bijna geen verkeer
//   water        kabbelend water, een eend, een enkele boot
// Altijd zomer: geen winterklanken. Samen spelen: lokaal per speler, ieders gehoor volgt zijn eigen plek en klok.
// Test: scripts/wijkklank_test.mjs.

export const WIJK_LAGEN = ['terras', 'fietsen', 'buurtstemmen', 'bedrijf', 'vogels', 'water', 'feest'];
export const KARAKTERS = ['binnenstad', 'studenten', 'woonwijk', 'bedrijven', 'groen', 'water'];

// Piek van elke laag per karakter (0 tot 1): hoe aanwezig de laag is op het drukste uur
const PIEK = {
  binnenstad: { terras: 0.9, fietsen: 0.7, buurtstemmen: 0.1, bedrijf: 0.1, vogels: 0.1, water: 0.1, feest: 0.2 },
  studenten:  { terras: 0.5, fietsen: 0.9, buurtstemmen: 0.05, bedrijf: 0, vogels: 0.2, water: 0, feest: 0.8 },
  woonwijk:   { terras: 0.1, fietsen: 0.4, buurtstemmen: 0.8, bedrijf: 0.05, vogels: 0.5, water: 0.05, feest: 0.05 },
  bedrijven:  { terras: 0, fietsen: 0.1, buurtstemmen: 0, bedrijf: 0.9, vogels: 0.1, water: 0.05, feest: 0 },
  groen:      { terras: 0, fietsen: 0.2, buurtstemmen: 0.3, bedrijf: 0, vogels: 0.9, water: 0.2, feest: 0 },
  water:      { terras: 0.1, fietsen: 0.2, buurtstemmen: 0.1, bedrijf: 0.1, vogels: 0.4, water: 0.9, feest: 0 },
};

// Het dagritme per laag als vensters [van, tot, vloeiende rand] in uren van de speldag; het niveau is de grootste van de vensters
const RITME = {
  terras:   [[11, 23, 1.5], [0, 1.5, 0.5, 0.35]],
  fietsen:  [[7, 9.5, 0.75], [12, 13, 0.5, 0.6], [16, 18.5, 0.75], [19, 23, 1, 0.35]],
  buurtstemmen: [[8, 12, 1], [14, 19, 1, 0.9]],
  bedrijf:  [[6.5, 17.5, 0.75], [17.5, 22, 1, 0.25], [22, 30.5, 1, 0.12]],
  vogels:   [[4.5, 10, 1.5], [10, 18, 1.5, 0.45], [18, 21.5, 1.5, 0.7]],
  water:    [[0, 24, 2, 0.6], [10, 20, 2]],
  feest:    [[21, 30, 1.5], [0, 3, 1]],
};

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Het niveau van één venster op uur h (0..24), ook voor vensters die over middernacht lopen (tot > 24)
function venster(h, v) {
  const [van, tot, rand, gewicht = 1] = v;
  let best = 0;
  for (const s of [h, h + 24]) best = Math.max(best, smooth(van - rand, van, s) * (1 - smooth(tot, tot + rand, s)));
  return best * gewicht;
}

export function ritmeNiveau(laag, uur) {
  const r = RITME[laag]; if (!r) return 0;
  const h = ((Number(uur) % 24) + 24) % 24;
  let m = 0; for (const v of r) m = Math.max(m, venster(h, v));
  return m;
}

// Het karakter van elke wijk van de stad (de 66 wijkpunten van stad.json). Wat hier niet staat valt terug op woonwijk.
const lijst = (k, namen) => namen.split('|').map((n) => [n, k]);
export const WIJK_KARAKTER = Object.freeze(Object.fromEntries([
  ...lijst('binnenstad', 'Binnenstad|Binnenstad-Oost|Westerhaven|A-kwartier|Stationsgebied|Bisschopskwartier|Ebbingekwartier|Herewegbuurt'),
  ...lijst('studenten', 'Studentenbuurt|Oosterpoort|Badstratenbuurt|Korrewegwijk|Schuitenschuiverskwartier|Oranjewijk|Professorenbuurt|Bloemenbuurt|Zeeheldenbuurt|Hortusbuurt'),
  ...lijst('woonwijk', 'Bernoullipleinbuurt|Oppenheimbuurt|Oud-Indische buurt|Nieuw-Indische buurt|Kop Indische buurt|West-Indische buurt|Sterrebosbuurt|De Meeuwen|Laanhuizen|Rivierenbuurt|Grunobuurt|De Velden|Vogelbuurt|Gorechtbuurt|Florabuurt|Damsterbuurt|Oosterparkwijk|Het Blauwe Dorp|Paddepoel-Zuid|Paddepoel-Noord|Paddepoel|De Hoogte|Concordiabuurt|Tuinwijk|Selwerd|Schildersbuurt|Kostverloren|Oranjebuurt|Cortinghborg|Davidstraatbuurt|Sledemennerbuurt|Selwerderwijk|Ulgersmaborg|Van Starkenborgh|Damsterkwartier'),
  ...lijst('bedrijven', 'Martini Trade Park|Metalenkwartier|Suikerfabriekterrein|Europapark|Kop van Oost|Peizerweg|Hoendiep'),
  ...lijst('groen', 'Noorderplantsoenbuurt|Zuiderpark|De Linie|Reitdiepswaard'),
  ...lijst('water', 'Damsterdiep|Eemskanaal'),
]));

export const karakterVan = (wijk) => WIJK_KARAKTER[wijk] || 'woonwijk';

// De doelniveaus per laag voor deze wijk op dit uur (0 tot 1), 's zomers; out: een eigen object (elk beeld gevraagd).
// regen (0..1) dempt de buitenlagen, cabine (afgesloten voertuig) dempt alles; zonder wijk (buiten de stad) alles op 0.
export function wijkNiveaus(wijk, uur, { regen = 0, cabine = false } = {}, out = {}) {
  const k = wijk ? karakterVan(wijk) : null;
  const dempt = (cabine ? 0.35 : 1) * (1 - 0.5 * clamp01(regen));
  for (const l of WIJK_LAGEN) out[l] = k ? PIEK[k][l] * ritmeNiveau(l, uur) * dempt : 0;
  if (k) out.vogels *= 1 - 0.6 * clamp01(regen); // bij regen zingen de vogels minder
  return out;
}
