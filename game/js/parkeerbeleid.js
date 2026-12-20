// Parkeerbeleid van de gemeente Groningen in het spel (docs/ECHTE-DATA-PARKEREN.md). Puur: geen kaart, geen three.js, geen geld; parkeerbon.js
// roept dit aan met wat het van de wereld weet en offences.js haalt het bedrag van de speler af.
//
// Wat uit de echte data komt (game/data/parkeren_groningen.json.gz, CC BY 4.0): de zones, het tarief per uur (ook "eerste 90 minuten EUR 0,50"),
// de maximale parkeertijd, de betaaltijden per dag (ma-za 09-19, zondag 12-17, 's avonds tot 24 uur, gratis daarbuiten), de dagkaart en de automaten.
// Wat BENADERD is (de bron geeft het niet als open data; kleine bedragen, bewust laag, geen echte tarieven): de toeslag bij een naheffing
// en de bedragen van een boete (BENADERD hieronder), en de tarieven van parkeerterreinen, garages en P+R (OSM kent alleen "fee=yes").
// Samen spelen: de regels zijn voor iedereen gelijk; bon en betaald bedrag zijn per speler (de eigenaar van het voertuig betaalt, #429).
export const BENADERD = ['toeslag naheffing', 'boete pasplek', 'boete laden en lossen', 'boete vergunninghouders', 'tarief parkeerterrein', 'tarief garage', 'tarief P+R', 'blauwe zone', 'boete blauwe zone'];
export const TOESLAG_CENT = 1500;       // benaderd: een naheffing is de tariefstap van een uur plus deze toeslag, afgerond op hele euro's
export const LADEN_MAX_MIN = 20;        // laden en lossen: zo lang mag een auto er staan (spelminuten) voor het een boete wordt
export const PAUZE_MIN = 60;            // spelminuten voor de bon: gelijk aan BON_NA_S van parkeerbon.js (een spelminuut = een seconde)

// Per soort bon: het bedrag (hele euro's) en de tekst. De sleutels gaan als reeks achteraan OFFENCE_FINE (offences.js): de volgorde ligt vast.
export const BON_SOORTEN = {
  parkeerNaheffingHoog: [20, 'Naheffing parkeerbelasting: niet betaald in een betaald parkeergebied'],
  parkeerNaheffingLaag: [18, 'Naheffing parkeerbelasting: niet betaald in een betaald parkeergebied'],
  parkeerInvalide: [50, 'Boete van de parkeerwacht: geparkeerd op een plek voor pashouders zonder pas'],
  parkeerLaden: [35, 'Boete van de parkeerwacht: te lang op een plek voor laden en lossen'],
  parkeerVergunning: [40, 'Boete van de parkeerwacht: geparkeerd op een plek voor vergunninghouders'],
  parkeerTerrein2: [2, 'Parkeerterrein: uitrijden betaald'],
  parkeerTerrein4: [4, 'Parkeerterrein: uitrijden betaald'],
  parkeerTerrein6: [6, 'Parkeergarage: uitrijden betaald'],
  parkeerTerrein9: [9, 'Parkeergarage: uitrijden betaald'],
  parkeerTerrein12: [12, 'Parkeergarage: uitrijden betaald'],
  parkeerTerrein18: [18, 'Parkeergarage: dagtarief bij het uitrijden betaald'],
  parkeerBlauw: [15, 'Boete van de parkeerwacht: te lang geparkeerd in de blauwe zone, zonder parkeerschijf'],
};
export const BON_KINDS = Object.keys(BON_SOORTEN);
export const TERREIN_STAPPEN = [2, 4, 6, 9, 12, 18];

// speldag (JS: 0 = zondag) naar de dagindex van de data (0 = maandag ... 6 = zondag)
export const dagIndex = (jsDag) => (((jsDag | 0) + 6) % 7 + 7) % 7;

// Is er op dit uur (0..24) van deze dag betaald parkeren in de zone? Zonder tijden (of een lege dag) is het gratis.
export function betaaldNu(zone, jsDag, uur) {
  if (!zone || !(zone.cent > 0) || !zone.tijden) return false;
  const t = zone.tijden[dagIndex(jsDag)];
  if (!t) return false;
  const h = ((uur % 24) + 24) % 24;
  return h >= t[0] && h < t[1];
}

// Kosten in centen voor `minuten` parkeren in de zone: het tarief per uur naar rato (per begonnen 5 minuten), met de inloopregel
// (eerste N minuten voor een vast bedrag) en de dagkaart (maximum per dag).
export function kostenCent(zone, minuten) {
  if (!zone || !(zone.cent > 0) || !(minuten > 0)) return 0;
  const stap = Math.ceil(minuten / 5) * 5;
  let c;
  if (zone.introMin > 0) {
    c = stap <= zone.introMin ? zone.introCent : zone.introCent + Math.ceil(((stap - zone.introMin) * zone.cent) / 60);
  } else c = Math.ceil((stap * zone.cent) / 60);
  return zone.dagMax > 0 ? Math.min(c, zone.dagMax) : c;
}

// Blauwe zone (BENADERD: de gemeentedata kent het niet): een betaalzone met een maximale parkeertijd is buiten de betaaltijden een zone met parkeerschijf.
// Je mag er gratis staan, hoogstens zo lang als de maximale tijd van de zone; daarna komt de parkeerwacht (soort parkeerBlauw).
export const blauweZone = (zone) => !!zone && zone.cent > 0 && zone.maxMin > 0 && zone.maxMin < 1440 && !zone.vergunning;

export const maxMinuten = (zone) => (zone && zone.maxMin > 0 ? zone.maxMin : 1440);

// Een automaat verkoopt tijd per stap van 30 minuten tot de maximale duur van de zone: wat kost de volgende stap en tot wanneer geldt het?
export function koopStap(zone, nuMin, betaaldTot = 0, stapMin = 30) {
  if (!zone || !(zone.cent > 0)) return null;
  const maxEind = nuMin + maxMinuten(zone);
  const van = Math.max(nuMin, betaaldTot);
  if (van >= maxEind) return null;
  const minuten = Math.min(stapMin, maxEind - van);
  const eind = van + minuten;
  const cent = kostenCent(zone, eind - nuMin) - kostenCent(zone, van - nuMin);
  return { minuten, cent: Math.max(0, cent), eind };
}

// Wat een parkeerterrein (OSM, parkeerdata.terreinOp) kost: centen per uur, een dagmaximum en wat het is. null = gratis of onbekend.
// zone (optioneel): de betaalzone van de gemeente rond het terrein (parkeerdata.zoneNabij). Een terrein zonder fee-tag in OSM (fee 2) is
// betaald als het in een betaalzone ligt en voor iedereen open is, een garage is betaald, al het andere (woonwijk, bedrijf, privé, klanten) gratis (AANNAME).
export const TOEGANG_PRIVE = new Set([4, 5, 6, 7, 8]); // private, permit, no, delivery, destination (parkeerdata ACCESS)
export function terreinTarief(t, zone = null) {
  if (!t) return null;
  const garage = t.type === 2 || t.type === 3 || t.type === 5 || t.type === 7; // multi-storey, underground, garage, rooftop
  if (t.parkRide) return { soort: 'pr', cent: 100, dagMax: 500 };
  const open = !t.prive && !TOEGANG_PRIVE.has(t.toegang);
  const inZone = t.fee === 2 && open && !!zone && zone.cent > 0;
  if (t.fee === 1 || (t.fee === 2 && garage) || inZone) return garage ? { soort: 'garage', cent: 250, dagMax: 1800 } : { soort: 'terrein', cent: 150, dagMax: 900 };
  return null;
}
export function terreinKosten(t, minuten, zone = null) {
  const k = terreinTarief(t, zone);
  if (!k || !(minuten > 0)) return 0;
  return Math.min(Math.ceil(minuten / 60) * k.cent, k.dagMax);
}
// De kleinste bon-soort die het bedrag dekt (de bedragen gaan als soort over de lijn: geen vrij bedrag in een bericht).
export function terreinBon(t, minuten, zone = null) {
  const cent = terreinKosten(t, minuten, zone);
  if (cent <= 0) return null;
  const euro = Math.max(2, cent / 100);
  const stap = TERREIN_STAPPEN.find((s) => s >= euro) || TERREIN_STAPPEN[TERREIN_STAPPEN.length - 1];
  return 'parkeerTerrein' + stap;
}

// De beoordeling van een stilstaand eigen voertuig. ctx: { groep (parkeerdata.GROEPEN), zone, jsDag, uur, minuten (spelminuten stil),
// betaaldTot (spelminuut waarop het betaalde stuk eindigt, 0: niets betaald), nu (spelminuut nu) }. Geeft de soort bon of null.
export function beoordeel(ctx) {
  const { groep = 'betaald', zone = null, jsDag = 3, uur = 12, minuten = 0, betaaldTot = 0, nu = 0 } = ctx;
  if (groep === 'invalide') return minuten >= PAUZE_MIN ? 'parkeerInvalide' : null;
  if (groep === 'laden') return minuten >= LADEN_MAX_MIN ? 'parkeerLaden' : null;
  if (groep === 'vergunning') return minuten >= PAUZE_MIN ? 'parkeerVergunning' : null;
  if (!zone) return null;
  if (zone.vergunning) return minuten >= PAUZE_MIN ? 'parkeerVergunning' : null;
  if (groep !== 'betaald' && groep !== 'overig') return null;
  const soort = zone.cent >= 450 ? 'parkeerNaheffingHoog' : 'parkeerNaheffingLaag';
  if (betaaldNu(zone, jsDag, uur) && nu >= betaaldTot && minuten >= PAUZE_MIN) return soort;
  if (zone.maxMin > 0 && zone.maxMin < 1440 && minuten > zone.maxMin && betaaldNu(zone, jsDag, uur)) return soort; // te lang, ook als er betaald is
  if (blauweZone(zone) && !betaaldNu(zone, jsDag, uur) && minuten > zone.maxMin) return 'parkeerBlauw'; // buiten de betaaltijden geldt de parkeerschijf
  return null;
}
