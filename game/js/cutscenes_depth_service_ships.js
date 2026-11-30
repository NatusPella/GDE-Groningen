// De regie van de acht scènes van de verhaaldiepte voor H7 (De dienst), H8 (Het water) en H15 (De wagen), 29-11
// (docs/verhaal/nieuw/09-script-diepte-dienst-water.md). Elke scène speelt op een plek die al in de regie van een eerdere stap is gecontroleerd
// (`place` komt rechtstreeks van die stap: de halte in Winsum van D2, het busstation van D1, de steiger van Z1, de kade van Z2, de sluis van Z3,
// de Herestraat van h15-horloge, de loods in Hoogkerk van F2), met het duo naast elkaar, de bijfiguren op een rij en de beats op hun eigen regel.
// Zelfde formaat als cutscenes_u40_loopbanen.js. scripts/regie_diepte_dienst_water_test.mjs bewaakt dat elke beat zijn regel vindt en elke scène een plek heeft.
// Nog niet in beeld bekeken (29-11). Samen spelen: een reisstap is per speler (#429); deze scènes zijn lokaal en staan niet in een save.
import { MORE_SPECS as S } from './cutscenes_akte1.js';
import './cutscenes_akte5.js';
import './cutscenes_h4h6.js';
import './cutscenes_h7h10.js';
import './cutscenes_h11h16.js';

const GEST = ['talk', 'nod', 'hips', 'point', 'shrug'];
const POS = [[2.6, 0.9, 180], [3.6, -1.8, 170], [5.2, 2.4, 190]];
const WIDE = (from, to, look) => ({ from, to, look, fov: 48, until: 1 });
const FIT = { radii: [4, 7, 10] };

// spec(basisstap, sprekers, beats, titel): de plek van een bestaande scène, het duo, de sprekers als rij en de beats
function spec(base, cast, beats, titel, extra = {}) {
  const b = S[base];
  const out = {
    place: b.place,
    coverage: 'ots',
    fit: FIT,
    fx: [{ t: 1.0, fx: 'naam', text: titel, dur: 2.2 }],
    duo: { tammo: { at: [-0.3, 0.8], face: 0, anim: 'idle' }, tessa: { at: [-0.2, -0.7], face: 0, anim: 'idle' } },
    cast: {},
    props: {},
    open: [{ actor: cast[0], face: 'actor:tessa' }],
    beats,
    shots: [],
    // de afsluiter komt 1,5 s na het begin van de laatste regel: wie die regel met de rug naar het slotbeeld spreekt, is dan korter dan de helft van zijn regel van achteren te zien (CS-C13)
    closeGap: 1.5,
    wide: WIDE([-4.6, -3.4, 2.4], [-3.4, -2.6, 2.0], `mid:tammo,${cast[0]}@1.3`),
    ...extra,
  };
  if (b.light) out.light = b.light;
  cast.forEach((k, i) => { out.cast[k] = { key: k, at: [POS[i][0], POS[i][1]], face: POS[i][2], anim: 'idle', gest: [...GEST] }; });
  return out;
}

// H7: mevrouw Wassink wil op tijd in Baflo zijn
S['d7x-wassink'] = spec('D2', ['wassink', 'dries'], [
  { on: 'Dries, ik moet voor zessen', actor: 'wassink', anim: 'talk' },
  { on: 'De bus gaat om vijf voor zes', actor: 'dries', anim: 'shrug' },
  { on: 'Dan moet iemand sneller', actor: 'wassink', anim: 'point' },
  { on: 'Wij rijden', actor: 'tessa', anim: 'nod' },
  { on: 'Eerst de gewone lijn', actor: 'dries', anim: 'talk' },
  { on: 'Zonder te schudden', actor: 'tammo', anim: 'nod' },
  { on: 'Mijn zus is een lastige', actor: 'wassink', anim: 'hips' },
  { on: 'En daarna naar de klok', actor: 'dries', anim: 'nod' },
], 'De laatste bus voor mevrouw Wassink');

// H7: Wiebe en zijn megafoon, de struikelpartij (Z1 in H8 gaat daarna verder)
S['d7x-megafoon'] = spec('Z1', ['wiebe'], [
  { on: 'Hoort u mij', actor: 'wiebe', anim: 'point' },
  { on: 'Zit er iemand in de boot', actor: 'tessa', anim: 'look' },
  { on: 'Ik praat tegen de brug', actor: 'wiebe', anim: 'talk' },
  { on: 'Moet dat met een megafoon', actor: 'tammo', anim: 'shrug' },
  { on: 'Een stem zonder megafoon', actor: 'wiebe', anim: 'point' },
  { on: 'De steiger is nat', actor: 'wiebe', anim: 'hips' },
  { on: 'Niks aan de hand', actor: 'wiebe', anim: 'shrug' },
  { on: 'Je zit op de grond', actor: 'tessa', anim: 'look' },
  { on: 'Dat is een bewuste keuze', actor: 'wiebe', anim: 'talk' },
], 'Een stem op de Diepenring');

// H7: Tessa maakt het rooster, haar nummer als noodnummer
S['d7x-rooster'] = spec('D1', ['annemarie'], [
  { on: 'Dries rijdt de vroege', actor: 'annemarie', anim: 'talk' },
  { on: 'Geef het rooster maar', actor: 'tessa', anim: 'point' },
  { on: 'Doe je dat voor niets', actor: 'annemarie', anim: 'shrug' },
  { on: 'Voor een goed koppel', actor: 'tessa', anim: 'talk' },
  { on: 'Dat is het noodnummer', actor: 'tessa', anim: 'point' },
  { on: 'En als jullie niet opnemen', actor: 'annemarie', anim: 'hips' },
  { on: 'Dan nemen we toch op', actor: 'tammo', anim: 'nod' },
  { on: 'Dat is nu het beste rooster', actor: 'annemarie', anim: 'nod' },
], 'Een goed koppel op de lijn');

// H8: Wiebe op de bank, de megafoon aan Tessa
S['d8x-heup'] = spec('Z1', ['wiebe'], [
  { on: 'Een schipper aan de wal', actor: 'wiebe', anim: 'talk' },
  { on: 'Hoe gaat het met je heup', actor: 'tessa', anim: 'look' },
  { on: 'Dat zegt de dokter niet', actor: 'wiebe', anim: 'hips' },
  { on: 'Je schreeuwt altijd', actor: 'tammo', anim: 'shrug' },
  { on: 'Dat is een gewoonte', actor: 'wiebe', anim: 'point' },
  { on: 'Goedemiddag. Dit is de rondvaart', actor: 'tessa', anim: 'talk' },
  { on: 'Hard genoeg', actor: 'wiebe', anim: 'nod' },
  { on: 'Hij blijft van mij', actor: 'wiebe', anim: 'talk' },
], "Wiebe's kruk en de megafoon");

// H8: de eerste vaart met Lammert
S['d8x-eerstevaart'] = spec('Z2', ['schipperlammert'], [
  { on: 'Stap maar aan boord', actor: 'schipperlammert', anim: 'talk' },
  { on: 'Hoe stuur je zoiets', actor: 'tessa', anim: 'look' },
  { on: 'Zacht. Een binnenvaarder', actor: 'schipperlammert', anim: 'nod' },
  { on: 'Een minuut geleden', actor: 'tammo', anim: 'shrug' },
  { on: 'Het schip is traag', actor: 'schipperlammert', anim: 'point' },
  { on: 'Naar de sluis bij Zoutkamp', actor: 'schipperlammert', anim: 'point' },
  { on: 'En als we te vroeg zijn', actor: 'tessa', anim: 'shrug' },
  { on: 'Dan wachten we', actor: 'schipperlammert', anim: 'nod' },
], 'De eerste vaart met de Drie Zusters');

// H8: Dina knoopt het rood-blauwe touwtje om Tessa's pols
S['d8x-touwtje'] = spec('Z3', ['dina'], [
  { on: 'Kom even zitten', actor: 'dina', anim: 'talk' },
  { on: 'Een touwtje', actor: 'tessa', anim: 'look' },
  { on: 'Rood en blauw', actor: 'dina', anim: 'point' },
  { on: 'Niet afdoen tot', actor: 'dina', anim: 'nod' },
  { on: 'En wat zegt Tammo', actor: 'tessa', anim: 'shrug' },
  { on: 'Die ziet het niet', actor: 'dina', anim: 'hips' },
  { on: 'Ik zie het wel', actor: 'tammo', anim: 'nod' },
  { on: 'Ssst', actor: 'tessa', anim: 'point' },
], 'Een touwtje bij de sluis');

// H15: Tammo pandt het horloge van zijn opa bij Sjabbe
S['d15x-pand'] = spec('h15-horloge', ['sjabbe'], [
  { on: 'Een horloge. Wie draagt', actor: 'sjabbe', anim: 'talk' },
  { on: 'Mijn opa', actor: 'tammo', anim: 'nod' },
  { on: 'Het luik, het luik', actor: 'sjabbe', anim: 'hips' },
  { on: 'Wat het luik kost', actor: 'tammo', anim: 'shrug' },
  { on: 'Dat is veel', actor: 'sjabbe', anim: 'point' },
  { on: 'Het ligt in de la', actor: 'sjabbe', anim: 'talk' },
  { on: 'Niemand haalt het', actor: 'tammo', anim: 'shrug' },
  { on: 'Er haalt altijd iemand', actor: 'sjabbe', anim: 'nod' },
], 'Een horloge in de la');

// H15: de naam op het bord van de wagen
S['d15x-tamtes'] = spec('F2', ['henk'], [
  { on: 'De wagen heeft een naam', actor: 'henk', anim: 'talk' },
  { on: 'Wat staat er nu', actor: 'tessa', anim: 'look' },
  { on: 'Tam. Dat is Tammo', actor: 'henk', anim: 'point' },
  { on: 'En Tes', actor: 'tammo', anim: 'look' },
  { on: 'Tes is Tessa', actor: 'henk', anim: 'point' },
  { on: 'Eén koekje', actor: 'henk', anim: 'shrug' },
  { on: 'Wat bedoel je daarmee', actor: 'tessa', anim: 'shrug' },
  { on: 'Niks. Eén koekje', actor: 'henk', anim: 'hips' },
], 'Tam en Tes');
