// Mijlpalen per categorie van de prestaties (S12, #1482): de helft en alles van een categorie geven een kledingstuk, voor
// Tammo en Anita allebei. Eerst gaf een prestatie alleen een vinkje; kleding was alleen te koop. Puur, zonder DOM
// (scripts/achievementsmilestones_test.mjs); achievements.js meldt een mijlpaal, clothing.givePiece legt het stuk in de kast.
// Samen spelen: prestaties zijn per speler (dit apparaat), dus de mijlpaal en het stuk ook.
import { parsePiece } from './clothingdata.js';

// Per categorie: [helft, alles]. Bestaande stukken uit de catalogus (clothingdata.js); de test keurt dat elk stuk bestaat.
export const MILESTONE_PIECES = {
  missies: ['stadjerspet.groen', 'kroontje.mosterd'],
  rijden: ['fietshandschoen.zwart', 'horloge.cognac'],
  tevoet: ['hardloopschoen.oranje', 'wandelschoen.olijf'],
  politie: ['zonnebril.zwart', 'colbert.marine'],
  verkennen: ['rugzak.bos', 'platpet.kaki'],
  spoor: ['regenjas.mosterd', 'nekdoek.blauw'],
  sociaal: ['ketting.mosterd', 'overhemd.wit'],
  verzamelen: ['schoudertas.cognac', 'sjaal.mosterd'],
  duif: ['feestoren.grijs', 'krans.wit'],
  bijbaan: ['werkhandschoen.mosterd', 'werkjack.oranje'],
  nahetverhaal: ['strandsjaal.turquoise', 'stadssjaal.groenwit'],
};
export const MILESTONE_LABEL = { half: 'de helft', vol: 'alle' };

// G16 (voortgang 0.70): kleding was geen beloning voor verzamelen en veroveren. Een paar grote verzamelprestaties leggen nu
// zelf een stuk in de kast (voor Tammo en Anita), naast de mijlpalen per categorie. Bestaande stukken, niet dezelfde als
// hierboven (de test keurt dat). Prestaties zijn per speler, dus het stuk ook.
export const ACHIEVEMENT_PIECES = {
  eierbal_alle: 'mutsje.mosterd',
  dorpseierbal_alle: 'krans.geel',
  gebied_gemeente: 'platpet.bruin',
  gebied_provincie: 'stadjerspet.inktzwart',
};
export const achievementPieceText = (title, pieceLabel) => `${title}: in je kast ligt nu ${pieceLabel}.`;

// Welke mijlpalen een categorie nu haalt die nog niet gegeven zijn. done/total: gehaalde en alle prestaties van de categorie.
// given: Set of array met 'cat:half' en 'cat:vol'. Geeft [{ id, cat, level, piece }].
export function newMilestones(cat, done, total, given = []) {
  const g = given instanceof Set ? given : new Set(given || []);
  const pieces = MILESTONE_PIECES[cat];
  if (!pieces || !(total > 0)) return [];
  const out = [];
  if (done * 2 >= total && !g.has(cat + ':half')) out.push({ id: cat + ':half', cat, level: 'half', piece: pieces[0] });
  if (done >= total && !g.has(cat + ':vol')) out.push({ id: cat + ':vol', cat, level: 'vol', piece: pieces[1] });
  return out.filter((m) => parsePiece(m.piece));
}

// De melding bij een mijlpaal: wat je haalde en wat er in je kast ligt.
export function milestoneText(m, catLabel, pieceLabel) {
  return `${m.level === 'vol' ? 'Alle' : 'De helft van de'} prestaties van ${catLabel} gehaald. In je kast ligt nu: ${pieceLabel}.`;
}
