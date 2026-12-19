// De zomerkalender van de gewassen (Farming): welke klus hoort bij welk gewas in welk deel van de zomer, met welke machine, en hoe de BRP-gewassen van de
// echte percelen (graan, aardappelen, suikerbieten, zaaiuien, maïs, gras, bloembollen, koolzaad) op de gewassen van het spel vallen.
// Altijd zomer: de speelperiode loopt van juni tot en met begin september ("laat-zomer"), er is geen winter, sneeuw of natuurijs. De klokken van het spel
// blijven zoals ze zijn (verzonnen kalenderdagen); deze kalender is een gids voor de klus-tips, het dagritme en de kaartlaag Land. Puur: geen DOM, geen klok.
import { GEWASSEN } from './boerderij.js';

export const PERIODES = Object.freeze(['juni', 'juli', 'augustus', 'laat-zomer']);
export const PERIOD_NAME = Object.freeze({ juni: 'Juni', juli: 'Juli', augustus: 'Augustus', 'laat-zomer': 'Begin september' });

// BRP-naam (gewascategorie uit de Basisregistratie Gewaspercelen, zoals bezit-percelen.json hem kent, in kleine letters zonder accenten) naar een
// gewas van het spel en een variant. variant: de naam die de speler ziet; factor: relatieve opbrengst en prijs ten opzichte van het basisgewas.
export const BRP_CROP = Object.freeze({
  aardappelen: { gewas: 'aardappelen', variant: 'Aardappelen', factor: 1 },
  consumptieaardappelen: { gewas: 'aardappelen', variant: 'Consumptieaardappelen', factor: 1 },
  pootaardappelen: { gewas: 'aardappelen', variant: 'Pootaardappelen', factor: 1.15 },
  zetmeelaardappelen: { gewas: 'aardappelen', variant: 'Zetmeelaardappelen', factor: 0.8 },
  suikerbieten: { gewas: 'bieten', variant: 'Suikerbieten', factor: 1 },
  zaaiuien: { gewas: 'uien', variant: 'Zaaiuien', factor: 1 },
  uien: { gewas: 'uien', variant: 'Uien', factor: 1 },
  wintertarwe: { gewas: 'graan', variant: 'Tarwe', factor: 1 },
  zomertarwe: { gewas: 'graan', variant: 'Tarwe', factor: 1 },
  tarwe: { gewas: 'graan', variant: 'Tarwe', factor: 1 },
  wintergerst: { gewas: 'graan', variant: 'Gerst', factor: 0.95 },
  zomergerst: { gewas: 'graan', variant: 'Gerst', factor: 0.95 },
  gerst: { gewas: 'graan', variant: 'Gerst', factor: 0.95 },
  haver: { gewas: 'graan', variant: 'Haver', factor: 0.9 },
  mais: { gewas: 'graan', variant: 'Maïs', factor: 1.25, kuil: true },
  snijmais: { gewas: 'graan', variant: 'Snijmaïs', factor: 1.25, kuil: true },
  koolzaad: { gewas: 'graan', variant: 'Koolzaad', factor: 1.1, zeldzaam: true },
  grasland: { gewas: 'gras', variant: 'Grasland', factor: 1 },
  gras: { gewas: 'gras', variant: 'Gras', factor: 1 },
  tijdelijkgrasland: { gewas: 'gras', variant: 'Kuilgras', factor: 1.05, kuil: true },
  bloembollen: { gewas: 'uien', variant: 'Bloembollen', factor: 1.2, zeldzaam: true, oostGroningen: true },
  fruit: { gewas: 'fruit', variant: 'Fruit', factor: 1 },
});
const normKey = (label) => String(label || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '');
export function brpToCrop(label) { return BRP_CROP[normKey(label)] || null; }

// Per gewas de klussen per periode: taak (veldwerk.KETEN of verzorging), machine uit percelen.MACHINE_CATALOGUS en een korte tip. Een taak kan in meer periodes staan.
const K = (task, machine, tip) => ({ taak: task, machine, tip });
export const KALENDER = Object.freeze({
  aardappelen: {
    juni: [K('spuiten', 'spuit', 'Spuit tegen de ziekte en houd het onkruid weg.'), K('irrigatie', null, 'Een droge juni vraagt water.')],
    juli: [K('spuiten', 'spuit', 'Nog een keer spuiten voor het gewas dichtgroeit.')],
    augustus: [K('oogsten', 'maaidorser', 'Begin met rooien zodra het loof afsterft.')],
    'laat-zomer': [K('oogsten', 'maaidorser', 'Rooi de rest en lever af voor de prijs zakt.'), K('afleveren', 'aanhanger', 'Breng de lading naar de Coöperatie.')],
  },
  bieten: {
    juni: [K('spuiten', 'spuit', 'Onkruid tussen de bieten: spuiten.')],
    juli: [K('spuiten', 'spuit', 'Een late gift tegen de bladziekte.'), K('irrigatie', null, 'Bieten vragen in een droge zomer water.')],
    augustus: [K('verzorgen', null, 'De bieten groeien nog: dit is het deel waar de suiker bijkomt.')],
    'laat-zomer': [K('oogsten', 'maaidorser', 'Roo de eerste bieten: de campagne begint.'), K('afleveren', 'aanhanger', 'Naar de Suikerhal Hoogkerk.')],
  },
  uien: {
    juni: [K('spuiten', 'spuit', 'Spuit tegen onkruid en meeldauw.')],
    juli: [K('irrigatie', null, 'Zaaiuien willen een gelijkmatige bodem.'), K('spuiten', 'spuit', 'Spuit tegen schimmel.')],
    augustus: [K('oogsten', 'maaidorser', 'Het loof ligt om: rooien en laten drogen.'), K('laden', 'laadmachine', 'Laad de uien op de kar.')],
    'laat-zomer': [K('afleveren', 'aanhanger', 'Uienloods De Kleihoek neemt af.')],
  },
  graan: {
    juni: [K('spuiten', 'spuit', 'Spuit het graan tegen onkruid, daarna met rust laten.')],
    juli: [K('verzorgen', null, 'Het graan kleurt goudgeel.')],
    augustus: [K('oogsten', 'maaidorser', 'Maaidorsen: het graan is droog genoeg.'), K('laden', 'laadmachine', 'Laad de tarwe.'), K('afleveren', 'aanhanger', 'Graanzolder Noorderveld.')],
    'laat-zomer': [K('ploegen', 'ploeg-3', 'Stoppel ploegen of cultiveren voor de volgende teelt.')],
  },
  gras: {
    juni: [K('oogsten', 'maaier', 'Eerste snede: maaien voor kuilgras of hooi.'), K('laden', 'laadmachine', 'Balen laden.')],
    juli: [K('oogsten', 'maaier', 'Tweede snede: hooien bij droog weer.'), K('afleveren', 'aanhanger', 'Naar de Hooimarkt Reitdiep.')],
    augustus: [K('oogsten', 'maaier', 'Derde snede.')],
    'laat-zomer': [K('verzorgen', null, 'Laat het gras staan voor de weidegang.')],
  },
  fruit: {
    juni: [K('verzorgen', null, 'Dun de bomen uit.')],
    juli: [K('verzorgen', null, 'Het fruit kleurt.')],
    augustus: [K('oogsten', null, 'Plukken: kistjes vol naar de veiling.')],
    'laat-zomer': [K('afleveren', 'aanhanger', 'Fruitveiling De Bongerd.')],
  },
});

// Het deel van de zomer bij een dag van het boekjaar (100 speldagen): de periodes zijn even lang.
export function periodeVan(dag) {
  const d = Math.max(0, Math.floor(Number(dag) || 0)) % 100;
  return PERIODES[Math.min(PERIODES.length - 1, Math.floor(d / 25))];
}
// De klussen van een gewas nu, voor tips en het dagritme. Een onbekend gewas heeft er geen.
export function klussen(gewas, dag) { const k = KALENDER[gewas]; return k ? k[periodeVan(dag)] || [] : []; }
// De machine die bij een taak hoort in de keten van veldwerk.js, voor het uitlenen en de kaartlaag.
export const MACHINE_BIJ = Object.freeze({ ploegen: 'ploeg-3', cultiveren: 'cultivator', zaaien: 'zaaimachine', spuiten: 'spuit', oogsten: 'maaidorser', maaien: 'maaier', laden: 'laadmachine', afleveren: 'aanhanger' });
export const heeftKalender = (g) => Object.prototype.hasOwnProperty.call(KALENDER, g) && !!GEWASSEN[g];
