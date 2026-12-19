// Een vliegveld dat eruitziet als een vliegveld (#1635, #1693): baanlampen, drempel- en eindlichten, de PAPI naast de baan, een windzak en
// de naamvlaggetjes van de club. Pure indeling zonder DOM en zonder THREE (scripts/airfield_test.mjs); airfield3d.js tekent hem.
// De PAPI rekent met papi.js (vier lampen, wit boven de glijhoek en rood eronder). Alles volgt uit de baan (planecontrol.js makeStrip) en
// de wind, dus elke speler ziet hetzelfde veld; er gaat niets over het net en niets is een hostrecht (decor is lokaal, per speler).
import { approachAngleDeg, papiLights, papiAdvice } from './papi.js';

export const LAMP_STAP = 30;           // m tussen twee baanlampen langs de rand
export const LAMP_BUITEN = 2.2;        // m buiten de rand van de baan
export const PAPI_ALONG = 0.12;        // deel van de baanlengte vanaf de drempel waar de PAPI staat (de aanvliegzijde)
export const PAPI_ACROSS = 13;         // m links van de rand van de baan
export const PAPI_TUSSEN = 8;          // m tussen de vier lampen
export const NADER_MAX = 1800;         // m: verder dan dit voor de drempel toont de PAPI niets
export const WINDZAK_MIN_KNOOP = 0.5;  // m/s: onder dit is de zak slap

const vlakke = (n) => Math.round(n * 100) / 100;

// Naamvlaggetjes: de verzonnen clubs van het veld (geen echte clubs of merken). Eelde zelf is een echte plek en heet zo.
export const VELD_NAMEN = {
  eelde: { veld: 'Groningen Airport Eelde', club: 'Vliegclub De Windwijzer', vlaggen: ['Moi uit de lucht', 'De Windwijzer', 'Rotor Roelf', 'Kist Kees'] },
  glimmen: { veld: 'Strip Glimmen', club: 'Vliegclub De Kievit', vlaggen: ['De Kievit', 'Welkom aan de grond'] },
  neerwold: { veld: 'Zweefveld Neerwold', club: 'Zweefclub De Thermiek', vlaggen: ['De Thermiek', 'Omhoog met de zon', 'Geen koe op de baan'] },
  tupi: { veld: 'Strip Tupi', club: 'Vliegclub Tupi', vlaggen: ['Tupi', 'Gras en wind'] },
  noordlaren: { veld: 'Strip Noordlaren', club: 'Vliegclub De Zwaluw', vlaggen: ['De Zwaluw', 'Noordlaren'] },
};
// De sleutel van een veld ('veld-2' met naam 'Neerwold' wordt 'neerwold').
export const veldSleutel = (veld) => String((veld && (veld.naam || veld.id)) || '').toLowerCase().replace(/^strip\s+|^zweefveld\s+/, '').replace(/[^a-z]/g, '');
export const veldNamen = (veld) => VELD_NAMEN[veldSleutel(veld)] || { veld: (veld && veld.naam) || 'Veld', club: 'Vliegclub', vlaggen: [(veld && veld.naam) || 'Veld'] };

// De lampen langs de baan: twee rijen langs de rand, groene drempellichten aan het begin (along 0) en rode eindlichten aan het eind.
// Elke lamp: { x, y, kleur: 'wit' | 'groen' | 'rood', rij }.
export function baanLampen(strip, { stap = LAMP_STAP } = {}) {
  if (!strip || !(strip.length > 0)) return [];
  const uit = [], helft = strip.width / 2 + LAMP_BUITEN;
  const n = Math.max(2, Math.round(strip.length / stap));
  for (let i = 0; i <= n; i++) {
    const along = (i / n) * strip.length;
    for (const side of [-1, 1]) {
      const p = strip.point(along, side * helft);
      uit.push({ x: vlakke(p.x), y: vlakke(p.y), kleur: i === 0 ? 'groen' : i === n ? 'rood' : 'wit', rij: side });
    }
  }
  // een dwarsrij groene drempellichten over de baan
  for (let k = -3; k <= 3; k++) { const p = strip.point(-1.5, k * (strip.width / 7)); uit.push({ x: vlakke(p.x), y: vlakke(p.y), kleur: 'groen', rij: 0 }); }
  return uit;
}

// De lijnen op de baan: een gestippelde middellijn (stukken van 12 m om de 24 m) en de baannummers (kompaskoers delen door 10) aan de drempel.
export function baanMarkering(strip) {
  if (!strip || !(strip.length > 60)) return null;
  const stukken = [];
  for (let a = 30; a + 12 < strip.length - 20; a += 24) stukken.push({ van: strip.point(a), tot: strip.point(a + 12) });
  const kompas = (((strip.heading * 180 / Math.PI) + 90) % 360 + 360) % 360;
  const nummer = String(Math.max(1, Math.round(kompas / 10) % 36 || 36)).padStart(2, '0');
  return { stukken, nummer, drempel: strip.point(8), omgekeerd: String(((Math.round(kompas / 10) + 18 - 1) % 36) + 1).padStart(2, '0') };
}

// De PAPI: vier kasten naast de baan, loodrecht op de aanvliegrichting, aan de linkerkant van de baan gezien vanuit het vliegtuig.
export function papiPlek(strip) {
  if (!strip) return null;
  const along = strip.length * PAPI_ALONG, rand = strip.width / 2 + PAPI_ACROSS;
  const kasten = [0, 1, 2, 3].map((i) => { const p = strip.point(along, rand + (i - 1.5) * PAPI_TUSSEN); return { x: vlakke(p.x), y: vlakke(p.y) }; });
  return { along, kasten, drempel: strip.point(along) };
}

// Wat de PAPI laat zien voor een vliegtuig op (x, y, hoogte boven de baan): vier waarden (true is wit), de aanbeveling en de hoek.
// Vliegt het vliegtuig vanaf de verkeerde kant of van ver, dan is de PAPI uit (null).
export function papiStand(strip, x, y, hoogte) {
  const pl = papiPlek(strip);
  if (!pl || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(hoogte)) return null;
  const c = Math.cos(strip.heading), s = Math.sin(strip.heading);
  const along = (x - strip.x) * c + (y - strip.y) * s - pl.along, across = -(x - strip.x) * s + (y - strip.y) * c;
  const dist = -along;                                   // meters voor de PAPI (positief = nog onderweg ernaartoe)
  if (!(dist > 20) || dist > NADER_MAX || Math.abs(across) > 220) return null;
  const hoek = approachAngleDeg(hoogte, dist);
  const lampen = papiLights(hoek);
  return { lampen, advies: papiAdvice(lampen), hoek: vlakke(hoek), afstand: Math.round(dist) };
}

// De windzak: richting (waarheen de zak wijst = waarheen de wind waait) en hoeveel hij uitstaat (0 slap .. 1 horizontaal) uit de windsnelheid.
export function windzakStand(wind) {
  const v = wind && Number.isFinite(wind.speed) ? Math.max(0, wind.speed) : 0;
  const dir = wind && Number.isFinite(wind.dir) ? wind.dir : 0;
  const uit = v < WINDZAK_MIN_KNOOP ? 0 : Math.min(1, v / 6);
  return { dir, uit: vlakke(uit), hang: vlakke((1 - uit) * 1.2), flap: vlakke(0.15 + uit * 0.35) };
}
// De plek van de windzak: aan de zijkant van de baan, halverwege, aan de kant van de club.
export function windzakPlek(strip) { return strip ? strip.point(strip.length * 0.5, -(strip.width / 2 + 24)) : null; }

// De naamvlaggetjes: een rij masten bij de ingang van het veld (achter het begin van de baan), elk met een naam, om de 6 m.
export function vlaggetjes(strip, veld) {
  if (!strip) return [];
  const namen = veldNamen(veld).vlaggen;
  const uit = [];
  namen.forEach((naam, i) => { const p = strip.point(-10 - i * 6, -(strip.width / 2 + 40)); uit.push({ x: vlakke(p.x), y: vlakke(p.y), naam, kleur: ['rood', 'geel', 'blauw', 'wit'][i % 4] }); });
  return uit;
}

// Brandt de verlichting? 's avonds en 's nachts (night 0..1 uit dayState); bij schemering al, zodat de lampen te zien zijn bij het landen.
export const lampenBranden = (night) => Number.isFinite(night) && night > 0.15;

// Alles van één veld bij elkaar, voor de tekenlaag.
export function veldInrichting(strip, veld) {
  if (!strip) return null;
  return { lampen: baanLampen(strip), markering: baanMarkering(strip), papi: papiPlek(strip), windzak: windzakPlek(strip), vlaggen: vlaggetjes(strip, veld), namen: veldNamen(veld) };
}

// De aanvlucht (#1635): hoe lang volg je het glijpad van de PAPI op weg naar de baan. Per beeld bijwerken met papiStand; na de landing komt de regel op de landingskaart.
// 'goed' = twee witte lampen, 'bijna' = een of drie. Pas vanaf MIN_AANVLUCHT seconden aan het pad telt het als aanvlucht (een snelle blik erop is geen tocht).
export const MIN_AANVLUCHT = 6;
export const maakAanvlucht = () => ({ t: 0, goed: 0, bijna: 0 });
export function aanvluchtStap(st, stand, dt) {
  if (!st || !stand || !(dt > 0)) return st;
  const wit = stand.lampen.filter(Boolean).length;
  st.t += dt;
  if (wit === 2) st.goed += dt; else if (wit === 1 || wit === 3) st.bijna += dt;
  return st;
}
export const aanvluchtScore = (st) => (st && st.t >= MIN_AANVLUCHT ? Math.round(((st.goed + st.bijna * 0.5) / st.t) * 100) : null);
export function aanvluchtRegel(st) {
  const s = aanvluchtScore(st);
  if (s === null) return '';
  const woord = s >= 80 ? 'precies op het pad' : s >= 50 ? 'een beetje op en neer' : 'ver van het pad';
  return `Aanvlucht ${s}% op het PAPI-pad: ${woord}.`;
}
