// Werkkleding (golf4-g2-npc, audit3 kleding B4): bij het begin van een dienst trek je automatisch de kleren van het vak aan, bij het
// einde heb je je eigen kleren weer. Het mechanisme is dat van het clubtenue (clothing.js setKit): een tijdelijke laag over je eigen
// outfit die niet in de save staat, dus een crash of een afgebroken dienst kost niets. De eigen kleding in de kast blijft onaangeraakt.
//
// Samen spelen: lokaal per speler, uit de eigen kleding; de laag zit in de outfitcode (clothing.js localOutfitCode), dus de anderen zien je
// in je werkpak zonder extra bericht. Alleen de dienst van wie het spel opende draait hier: de dienst van een gast loopt op de host en kan
// de kleren van de gast niet aanraken (nog open: een gast krijgt zijn werkkleding pas als zijn eigen scherm de dienst meldt).
import { vakVanBaan } from './loopbaan.js';
import { setKit, kitActive, kitExtrasOf } from './clothing.js';
import { ITEM_BY_ID } from './clothingdata.js';

const DIENST = ['uniformjas.marine', 'overhemd.wit', 'pantalon.zwart', 'nette_schoenen.schoenzwart'];
export const WERKKLEDING = {
  bus: { label: 'Dienstkleding', worn: DIENST },
  taxi: { label: 'Taxikleding', worn: ['overhemd.wit', 'pantalon.zwart', 'nette_schoenen.schoenzwart'] },
  bezorg: { label: 'Bezorgkleding', worn: ['pet.rood', 'polo.rood', 'chino.marine', 'gympen.wit'] },
  vracht: { label: 'Chauffeurskleding', worn: ['polo.marine', 'werkbroek.marine', 'veiligheidsschoen.schoenzwart'] },
  water: { label: 'Kapiteinskleding', worn: ['pet.marine', 'polo.wit', 'pantalon.marine', 'gympen.wit'] },
  handhaving: { label: 'Dienstkleding', worn: DIENST },
  kantoor: { label: 'Kantoorkleding', worn: ['colbert.marine', 'overhemd.wit', 'chino.zand', 'instappers.cognac'] },
  horeca: { label: 'Horecakleding', worn: ['schort.wit', 'pantalon.zwart', 'nette_schoenen.schoenzwart'] },
  landbouw: { label: 'Boerenkleding', worn: ['werkjack.olijf', 'werkbroek.bruin', 'laarzen.donkerbruin', 'werkhandschoen.mosterd'] },
  klus: { label: 'Werkpak', worn: ['veiligheidsjas.oranje', 'werkbroek.olijf', 'veiligheidsschoen.donkerbruin', 'werkhandschoen.mosterd'] },
};
// Vakken die hun eigen kostuum hebben (podium, kermis) of geen kleren nodig hebben (race, golf, ...) krijgen niets.
export const heeftWerkkleding = (jobId) => !!WERKKLEDING[vakVanBaan(jobId)];

// De kledingmap (slot -> stuk) voor een baan, of null. Een stuk dat niet bestaat valt weg (clothing.js setKit controleert elk stuk).
export function werkWornVoor(jobId, slotOf) {
  const def = WERKKLEDING[vakVanBaan(jobId)];
  if (!def) return null;
  const worn = {};
  for (const p of def.worn) { const s = slotOf(p); if (s) worn[s] = p; }
  return { label: def.label, worn };
}
const slotOfPiece = (p) => { const m = /^([a-z_]+)./.exec(p); return m && ITEM_BY_ID[m[1]] ? ITEM_BY_ID[m[1]].slot : null; };

// Aan bij het begin van de dienst: alleen als er niet al een tenue (voetbal) over je kleren ligt. Geeft de naam van de kleding of null.
export function werkkledingAan(ch, jobId) {
  if (!ch || kitActive(ch)) return null;
  const def = werkWornVoor(jobId, (p) => slotOfPiece(p));
  if (!def || !Object.keys(def.worn).length) return null;
  return setKit(ch, { worn: def.worn, extras: { werk: jobId } }) ? def.label : null;
}
// Uit bij het einde van de dienst: alleen een laag die deze module zette (een clubtenue blijft staan).
export function werkkledingUit(ch) {
  const ex = kitExtrasOf(ch);
  if (!ex || !ex.werk) return false;
  return setKit(ch, null);
}
export const draagtWerkkleding = (ch) => { const ex = kitExtrasOf(ch); return !!(ex && ex.werk); };
