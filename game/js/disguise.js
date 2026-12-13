// Vermomming telt (golf4-g2-npc, audit3 pakket A en kleding B6): een ster eraf omdat je je omkleedt gebeurt alleen als er echt iets
// verandert dat de politie ziet. Een ander bovenstuk (shirt of jas) of een hele set telt; een polsbandje, een bril of nieuwe schoenen
// niet. Zwart incognito houdt zijn bonus van twee sterren. Pure regels, Node-safe: shops.js en clothingpanel.js passen ze toe en
// signalement.js onthoudt het bovenstuk dat de politie zag.
//
// Samen spelen: de vraag "hoeveel sterren eraf" gaat zoals altijd naar de host (shops.js shakeWanted, multiplayerwanted.js), de
// regel is voor iedereen gelijk en komt uit je eigen kleren; er is geen hostrecht.
import { SETS, LOOKS, pieceSlot } from './clothingdata.js';

export const COVER_SLOTS = ['top', 'outer'];   // wat de politie van een afstand ziet: shirt of trui, en de jas

// Een korte sleutel van je bovenstuk, voor het signalement: 'outer|top' (leeg als je niets bijzonders aan hebt).
export function outfitSignature(worn) {
  if (!worn) return '';
  return COVER_SLOTS.map((s) => worn[s] || '-').join('|');
}

const wearsAll = (worn, pieces) => !!worn && pieces.every((p) => worn[pieceSlot(p)] === p);
const wholeSet = (worn, ch) => SETS.some((s) => (!ch || s.char === ch) && wearsAll(worn, s.pieces)) || LOOKS.some((l) => wearsAll(worn, l.pieces));

// Het aantal sterren dat een omkleedbeurt wegneemt. before en after zijn de kleren (slot -> stuk) voor en na; ch het personage.
// stealth: de bonus van een set die je nu aan hebt (zwart incognito 2). Geeft 0, 1 of de bonus.
export function disguiseStars(before, after, { ch = null, stealth = 0 } = {}) {
  if (!after) return 0;
  const b = before || {};
  const bovenstukAnders = COVER_SLOTS.some((s) => (b[s] || null) !== (after[s] || null));
  const nieuweSet = wholeSet(after, ch) && !wholeSet(b, ch);
  if (stealth > 0 && (bovenstukAnders || nieuweSet)) return stealth;
  return bovenstukAnders || nieuweSet ? 1 : 0;
}

// Eén stuk dat je aantrekt of uitdoet: telt alleen als het een bovenstuk is.
export const pieceDisguises = (slot) => COVER_SLOTS.includes(slot);
export const DISGUISE_TEXT = 'De politie herkent je niet meer zo goed!';
export const NO_DISGUISE_TEXT = 'Maar dit valt de politie niet op: dat is geen ander bovenstuk.';
