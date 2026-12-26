// De vlootverdeling als data (#1460, 19-12): welke voertuigklasse, kleur en leeftijd het verkeer en de geparkeerde auto's volgen.
// Naslag en onderbouwing: docs/VLOOT-VERDELING.md. Pure data, Node-safe; vehicle_fleet.js rekent ermee en trafficfleet.js, parkedcars.js
// en scripts/fleet_distribution_test.mjs lezen hem. Verhoudingen zijn globale gewichten (ze worden genormaliseerd), geschat op de
// samenstelling van het Nederlandse wagenpark (marktaandelen per carrosserie, kleur en leeftijd) en bijgesteld per wijk: veel kleine
// hatchbacks in de stad, bestelbussen op bedrijventerreinen, SUV's en stationwagens in de villawijken.

// Gewicht per soort verkeer per wijkprofiel (wijkProfileAt in trafficfleet.js). De soortnaam is het model.name van het spel
// (carModel in trafficfleet.js); 'hatch' wordt een stads-, compact- of middenklassemodel (HATCH_MIX), 'wagon' een stationwagen enzovoort.
export const KIND_GEWICHT = {
  standaard: { pickup: 0.35, hatch: 3.4, sedan: 0.9, wagon: 1.2, van: 1, sport: 0.25, suv: 1.9, roestbak: 0.5, taxi: 0.2, delivery: 0.5, truck: 0.15, elektrisch: 0.8, tokkie: 0.35, vuilnis: 0.12, brandweer: 0.02, container: 0.04, oplegger: 0.05, verhuis: 0.04, tankoplegger: 0.03, dieplader: 0.02, koeloplegger: 0.04, zeiloplegger: 0.05 },
  student: { roestbak: 4, hatch: 2.5, sedan: 0.4, wagon: 0.4, van: 0.5, taxi: 0.15, delivery: 0.4, elektrisch: 0.3, tokkie: 0.7, suv: 0.3, vuilnis: 0.1, brandweer: 0.02, container: 0.01, oplegger: 0.005 },
  chic: { suv: 3, sedan: 2, wagon: 2, sport: 1.2, hatch: 0.7, delivery: 0.3, elektrisch: 2, tokkie: 0.05, vuilnis: 0.1, brandweer: 0.02, container: 0.01, oplegger: 0.005 },
  bakfiets: { hatch: 2.5, wagon: 2.5, sedan: 0.8, suv: 0.6, van: 0.6, delivery: 0.6, roestbak: 0.3, elektrisch: 1.2, tokkie: 0.15, vuilnis: 0.15, brandweer: 0.02, container: 0.01, oplegger: 0.005 },
  industrie: { van: 3.5, truck: 2.2, delivery: 1.5, hatch: 1, sedan: 0.4, wagon: 0.4, suv: 0.4, pickup: 0.5, tokkie: 0.25, elektrisch: 0.2, vuilnis: 0.1, brandweer: 0.03, container: 0.7, oplegger: 0.45, verhuis: 0.25, tankoplegger: 0.25, dieplader: 0.2, koeloplegger: 0.35, zeiloplegger: 0.45 },
  centrum: { taxi: 0.9, delivery: 1.6, hatch: 2.2, van: 1, sedan: 0.8, wagon: 0.6, cashvan: 0.08, suv: 0.4, elektrisch: 1, tokkie: 0.2, vuilnis: 0.2, brandweer: 0.03, container: 0.01, oplegger: 0.005 },
};

// Welke hatchback (klasse) per wijkprofiel: in de stad meer stadsauto's, in de villawijken meer middenklasse.
export const HATCH_MIX = {
  standaard: { stad: 0.28, compact: 0.4, midden: 0.32 },
  student: { stad: 0.5, compact: 0.4, midden: 0.1 },
  chic: { stad: 0.1, compact: 0.3, midden: 0.6 },
  bakfiets: { stad: 0.4, compact: 0.4, midden: 0.2 },
  industrie: { stad: 0.2, compact: 0.4, midden: 0.4 },
  centrum: { stad: 0.5, compact: 0.35, midden: 0.15 },
};

// Het kleuraandeel van het Nederlandse wagenpark (familie -> aandeel) en de tinten per familie (zachte, krijtige tinten, nooit een merkkleur).
export const KLEUR_AANDEEL = { grijs: 0.28, zwart: 0.22, wit: 0.17, blauw: 0.13, rood: 0.08, groen: 0.04, beige: 0.04, overig: 0.04 };
export const KLEUR_TINTEN = {
  grijs: ['#c7c9cc', '#8a8d91', '#4a4d52', '#a9b4bf'],
  zwart: ['#23262a', '#1b1c1f'],
  wit: ['#e8e6e0', '#f1efe9'],
  blauw: ['#3f6fa0', '#2f3a52', '#5a7392'],
  rood: ['#b8322a', '#7a1f1f'],
  groen: ['#2e4a34', '#3f8a5a'],
  beige: ['#c9b896', '#b0a080'],
  overig: ['#d98a4e', '#e0c04a', '#6b4a3a'],
};
// Per wijkprofiel een vermenigvuldiger op de families (de studentenwijk rijdt verbleekte tinten, de villawijk zwart en wit).
export const KLEUR_NEIGING = {
  standaard: {},
  student: { beige: 1.8, groen: 1.6, overig: 1.5, zwart: 0.7, wit: 0.8 },
  chic: { zwart: 1.7, wit: 1.2, grijs: 1.1, overig: 0.4, groen: 0.7 },
  bakfiets: { groen: 1.4, blauw: 1.2, beige: 1.3 },
  industrie: { wit: 1.5, grijs: 1.1, rood: 0.6 },
  centrum: {},
};
// Een klasse met een eigen kleurverdeling (een bestelbus is meestal wit, een taxi zwart of wit, een elektrische auto vaak wit of grijs).
export const KLEUR_PER_SOORT = {
  van: { wit: 0.55, grijs: 0.15, blauw: 0.1, zwart: 0.08, rood: 0.04, overig: 0.08 },
  taxi: { zwart: 0.7, wit: 0.3 },
  elektrisch: { wit: 0.3, grijs: 0.25, zwart: 0.2, blauw: 0.15, groen: 0.05, rood: 0.05 },
};

// De leeftijd van de auto: [tot en met jaren, aandeel]; de gemiddelde leeftijd is ruim elf jaar. Gelijkmatig binnen een klasse.
export const LEEFTIJD = [[3, 0.2], [7, 0.22], [12, 0.24], [17, 0.19], [24, 0.15]];

// Geparkeerde auto's: dezelfde verdeling, maar zonder taxi's, bezorg- en vrachtwagens (die rijden); en een vast zwembad per wijkprofiel.
export const PARKEER_UIT = ['taxi', 'delivery', 'truck', 'cashvan', 'newsvan', 'ambulance', 'vuilnis', 'brandweer', 'container', 'oplegger', 'verhuis', 'tankoplegger', 'dieplader', 'koeloplegger', 'zeiloplegger'];
export const PARKEER_POOL = 48; // zoveel verschillende (model, generatie, kleur)-voorbeelden per wijkprofiel: een gebakken voorbeeld kost geheugen (parked3d.js)

// Steekproeftolerantie van de test (procentpunt, absoluut) op 20.000 auto's.
export const TOLERANTIE = { soort: 0.02, kleur: 0.015, leeftijd: 0.02, pool: 0.05 };
