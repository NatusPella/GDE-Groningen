// Wat je draagt, hoort de straat (golf4-g2-npc, audit3 pakket A en C): voorbijgangers reageren in hun groet op de set of de look
// die de speler aan heeft, en wie zwart incognito draagt wordt 's nachts nagekeken in plaats van gegroet. Pure regels, Node-safe,
// zonder wereld: pedestrians.js (greetWalkingPlayer) en de gastgroet (straatpraat_lokaal.js) roepen ze aan.
//
// Alleen wie een HELE set of look draagt krijgt een reactie: één los stuk is geen uitspraak. Zomerzinnen, geen merken, geen echte personen.
// Samen spelen: lokaal per speler, uit de eigen outfit (effectiveWorn); niets over het net. Een gast krijgt dezelfde reacties van
// zijn eigen gastgroet; wat een medespeler aan heeft zie je aan zijn figuur (de outfitcode in coopplayers.js), niet in tekst.
import { SETS, LOOKS, pieceSlot } from './clothingdata.js';
import { CAT_LOOKS } from './kledingcatalogus.js';

// Per set (op sleutel, voor Tammo en Tessa gelijk) en per look (op id): drie zinnen die een passant kan zeggen.
export const OUTFIT_LINES = {
  'set:stadjer': ['Mooie pet, die oranje.', 'Een echte Stadjer, dat zie je zo.', 'Die pet ken ik van de markt.'],
  'set:groenwit': ['Tot in de kist!', 'Groen-wit! Wie wint er zondag?', 'Mooie kleuren, hoor.'],
  'set:boer': ['Boer op zondag, zie ik.', 'Moet je naar het Hogeland?', 'Mooi olijfgroen, dat jack.'],
  'set:keuning': ['Oranje boven!', 'Het is toch geen april?', 'Mooi oranje, hoor.'],
  'set:corps': ['Dat is een net colbert.', 'Mooie pet, bij dat colbert.', 'Netjes, zo van top tot teen.'],
  'set:incognito': ['Zo onopvallend dat je opvalt.', 'Helemaal in het zwart, in deze warmte?', 'Heb je het niet warm, zo in het zwart?'],
  'set:classic': ['Mooie rode jas.', 'Rood staat je goed.', 'Die jas zie je van ver.'],
  'set:noorderzon': ['Die gele jas, festivalproof!', 'Ga je naar het festival kijken?', 'Zo geel, daar word ik vrolijk van.'],
  'set:pastel': ['Wat zachte kleuren.', 'Lente op de Vismarkt, zeg maar.', 'Mooi roze, die jas.'],
  'set:wadloper': ['Naar het wad, met die laarzen?', 'Pas op voor de modder!', 'Zeeblauw, dat past bij de kust.'],
  'look:strandmiddag': ['Strandmiddag, hè? Lekker.', 'Mooie zonnebril!', 'Nog een ijsje erbij?'],
  'look:festivalgast': ['Mooie krans! Op weg naar het festival?', 'Dat bandje ken ik. Goeie dagen.', 'Feest, zie ik!'],
  'look:regenmiddag': ['Een regenjas bij dit weer?', 'Jij bent overal op voorbereid.', 'Een zomerbui? Jij hebt gelijk.'],
  'look:kantoordag': ['Een afspraak, zo te zien.', 'Mooi colbert, heb je een vergadering?', 'Netjes hoor, zo.'],
  'look:sportdag': ['Sportief hoor!', 'Ga je fietsen?', 'Mooi shirt. Wie speelt er vandaag?'],
  'look:werkpak': ['Zo, aan het werk?', 'Een klusje, zie ik.', 'Dat is een echte werker.'],
  'look:zomeravond': ['Een mooie avond voor deze look.', 'Een lange zomeravond, hè?', 'Die ketting staat je goed.'],
  'look:tuindag': ['Tuinieren, zeker?', 'De buren kijken mee, hè?', 'Jij hebt groene vingers, zie ik.'],
  // herkenbare outfits (#1151, outfitdefs.js): een passant ziet aan je kleren wat je bent, of wat je speelt
  'look:agent': ['Is dat een echt uniform? Dat lijkt me niet.', 'Agent? Laat maar eens een legitimatie zien.', 'Dat is een verkleedpak, hè? Pas maar op.'],
  'look:supporter': ['Groen-wit! Tot in de kist!', 'Mooi wapen op die borst. Wie wint er zondag?', 'Een echte Stadjers-fan, zie ik.'],
  'look:brandweer': ['Brandweer? Waar is de brand?', 'Mooie helm, hoor.', 'Gelukkig, de brandweer is er.'],
  'look:ambulance': ['Haast je je naar iemand toe?', 'Prettig dat jullie er zijn.', 'Mooie jas, die gele.'],
  'look:gemeente': ['Fijn dat de stad schoon blijft.', 'Aan het werk, zie ik. Goed zo.', 'Dat oranje zie je van ver.'],
  'look:bouwvakker': ['Veilig werken, hè?', 'Helm op, goed zo.', 'Waar wordt er gebouwd?'],
  'look:schipper': ['Een schipper! Ga je het Reitdiep op?', 'Mooie gele jas, en het regent niet eens.', 'Goede vaart!'],
  'look:loonwerker': ['Loonwerker? Het gras moet gemaaid.', 'Mooie overall, hoor.', 'Veel werk op het land?'],
  'look:horeca': ['Mag ik een bestelling doen?', 'Gezellig, jouw terras.', 'Netjes, die schort.'],
  'look:toerist': ['Zoek je de Martinitoren? Rechtdoor!', 'Mooie hoed, daar word je blij van.', 'Welkom in Grunn!'],
  'look:wielrenner': ['Lekker aan het fietsen?', 'Mooi shirt, dat gele.', 'Veel snelheid, maar let op de fietspaden.'],
  'look:festivalband': ['Mooi shirt! Ken ik die band?', 'Op weg naar het festival?', 'Zing je straks mee?'],
  'look:student': ['Op weg naar college?', 'Hoodie en rugzak, een echte student.', 'Fiets je naar de campus?'],
  'look:zomerdag': ['Heerlijk weer, hè?', 'Zonnebril op, zo hoort het.', 'Zomer in Grunn, daar doen we het voor.'],
};
// de nieuwe looks (kledingcatalogus.js): een paar lichte zinnen per groep
const CAT_LINES = {
  stud_: ['Mooie outfit voor een college!', 'Studentenlook, zie ik. Wat studeer je?', 'Lekker comfortabel zo.'],
  bad_: ['Lekker, een dagje aan het water!', 'Vergeet de zonnebrand niet.', 'Het is er het weer voor.'],
  oud_: ['Netjes gekleed, hoor.', 'Goedemiddag! Mooi weer voor een wandeling.', 'Dat staat u goed.'],
  sport_: ['Sportief hoor!', 'Ga je trainen?', 'Veel plezier en niet te hard.'],
};
for (const l of CAT_LOOKS) { const g = Object.keys(CAT_LINES).find((k) => l.id.startsWith(k)); if (g && !OUTFIT_LINES['look:' + l.id]) OUTFIT_LINES['look:' + l.id] = CAT_LINES[g]; }


const SET_KEYS = [...new Set(SETS.map((s) => s.key))];
export const OUTFIT_KEYS = [...SET_KEYS.map((k) => 'set:' + k), ...LOOKS.map((l) => 'look:' + l.id)];

const wearsAll = (worn, pieces) => !!worn && pieces.every((p) => worn[pieceSlot(p)] === p);

// De sleutel van wat er nu aan is ('set:corps', 'look:werkpak') of null: alleen een hele set of look telt. Sets gaan voor looks.
// ch (optioneel) beperkt de sets tot die van het personage, zoals setBonus doet.
export function outfitKey(worn, ch = null) {
  if (!worn) return null;
  for (const s of SETS) { if (ch && s.char !== ch) continue; if (wearsAll(worn, s.pieces)) return 'set:' + s.key; }
  for (const l of LOOKS) if (wearsAll(worn, l.pieces)) return 'look:' + l.id;
  return null;
}

// Een zin voor deze outfit (roll 0..1 kiest), of null als de speler geen hele set of look aan heeft.
export function outfitLine(worn, roll = 0, ch = null) {
  const k = outfitKey(worn, ch);
  const list = k ? OUTFIT_LINES[k] : null;
  if (!list || !list.length) return null;
  const r = Number.isFinite(roll) ? Math.max(0, Math.min(0.999999, roll)) : 0;
  return list[Math.floor(r * list.length)];
}

// Zwart incognito 's nachts: de kans dat iemand je nakijkt in plaats van groet (pedgreet greetOrStare 'stare').
const NIGHT_FROM = 21, NIGHT_TO = 5;
const INCOGNITO_STARE = 0.4;
export const isNightHour = (h) => Number.isFinite(h) && (h >= NIGHT_FROM || h < NIGHT_TO);
// Een nepuniform valt op, op elk uur: passanten kijken je na, en zeggen het ook (OUTFIT_LINES look:agent). De politie zelf reageert via de vermomming (disguise.js).
const NEPUNIFORM_STARE = 0.5;
export function outfitStare(worn, hour, ch = null) {
  const k = outfitKey(worn, ch);
  if (k === 'look:agent') return NEPUNIFORM_STARE;
  return k === 'set:incognito' && isNightHour(hour) ? INCOGNITO_STARE : 0;
}

// Hoe vaak een groet over de outfit gaat als er een is (de rest blijft "Moi!").
const OUTFIT_GREET_SHARE = 0.55;
export const outfitSpeaks = (roll) => Number.isFinite(roll) && roll < OUTFIT_GREET_SHARE;
