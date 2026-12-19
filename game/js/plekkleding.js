// Kleding per plek (#1671): elke wijk heeft een stijl, en wat een winkel er verkoopt en wat een passant van je kleren zegt volgt die stijl. Pure regels zonder DOM,
// THREE of klok (scripts/plekkleding_test.mjs). De stijl komt uit de toon van de wijk (wijkstem.js): een deftige wijk verkoopt chic, een sportieve wijk sport.
//  - winkelProfielen: de afdelingen van een winkel in een wijk beginnen met de stijl van de wijk (de zeven afdelingen van clothingdata PROFILES); een winkel buiten elke
//    wijk, of in een wijk zonder stijl, houdt zijn eigen afdelingen zoals altijd (dezelfde stukken, dezelfde prijzen);
//  - past: wie minstens PAST_STUKKEN stukken van de stijl van de wijk draagt, past erbij en hoort af en toe een compliment van een passant (geen straf voor wie anders
//    is gekleed: geen schande, geen geld, geen reputatie);
//  - het aanbod, de prijs en het compliment zijn voor iedereen in de wijk gelijk en per speler lokaal; niets in de snapshot, geen hostrecht.
// Samen spelen: de winkel is voor elke speler dezelfde (dezelfde sleutel geeft hetzelfde aanbod); wat je draagt is van jezelf, het compliment hoort bij wie het draagt.
import { wijkToon } from './wijkstem.js';
import { ITEM_BY_ID } from './clothingdata.js';

const TOON_PROFIEL = {
  druk: 'straat', studentikoos: 'straat', gemoedelijk: 'straat', nuchter: 'werk', bont: 'feest', stads: 'buiten', gezellig: 'feest', modern: 'straat',
  dorps: 'buiten', sportief: 'sport', cultureel: 'chic', rustig: 'buiten', deftig: 'chic', gehaast: 'werk', trots: 'straat', nieuw: 'straat',
};
const NAAM_PROFIEL = { Westerhaven: 'strand', Damsterdiep: 'strand' };   // aan het water: strandkleding
export const PAST_STUKKEN = 2;
export const COMPLIMENT_KANS = 0.25;

export function profielVoorWijk(wijk) {
  if (!wijk) return null;
  if (NAAM_PROFIEL[wijk]) return NAAM_PROFIEL[wijk];
  const toon = wijkToon(wijk);
  return toon ? TOON_PROFIEL[toon] || null : null;
}

// basis: de eigen afdelingen van de winkel (1 of 2 ids). Geeft 1 of 2 ids met de stijl van de wijk vooraan; zonder wijkstijl de basis zelf.
export function winkelProfielen(basis, wijk) {
  const b = Array.isArray(basis) ? basis.filter(Boolean) : [];
  const p = profielVoorWijk(wijk);
  if (!p) return b;
  if (b.length < 2) return [p];
  return [p, b[0] === p ? b[1] : b[0]];
}

// worn: { slot: 'item.kleur' }; geeft hoeveel stukken van de stijl van de wijk je draagt.
export function stukkenInStijl(worn, wijk) {
  const p = profielVoorWijk(wijk);
  if (!p || !worn) return 0;
  let n = 0;
  for (const [slot, piece] of Object.entries(worn)) {
    if (slot === 'hair' || slot === 'body' || typeof piece !== 'string') continue;
    const it = ITEM_BY_ID[piece.split('.')[0]];
    if (it && it.profiles.includes(p)) n++;
  }
  return n;
}
export const pastBijPlek = (worn, wijk) => stukkenInStijl(worn, wijk) >= PAST_STUKKEN;

const COMPLIMENT = {
  straat: 'Mooi, zo dragen wij het hier ook: gewoon en goed.',
  sport: 'Sportief hoor, je past meteen in de wijk.',
  werk: 'Ik zie een doorpakker. Dat staat je goed.',
  chic: 'Wat een verzorgde verschijning. Past precies bij deze buurt.',
  buiten: 'Mooi buitenkleding, dat past bij de wijk.',
  feest: 'Dat is nog eens een outfit! Hier houden we daarvan.',
  strand: 'Heerlijk zomers. Aan het water kan alles.',
};
// roll: een worp 0..1. Geeft de zin of ''.
export function plekCompliment(worn, wijk, roll) {
  const p = profielVoorWijk(wijk);
  if (!p || !pastBijPlek(worn, wijk) || !(roll < COMPLIMENT_KANS)) return '';
  return COMPLIMENT[p] || '';
}
