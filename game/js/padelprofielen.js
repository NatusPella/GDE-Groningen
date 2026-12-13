// Padel: the pair that waits on a court, and how well it plays (pure data and rules, no three.js, no DOM;
// scripts/padelprofielen_test.mjs). Every court has its own regulars: the pair is chosen from the id of the court, so the
// same court always has the same two faces, and a court somewhere else plays differently. A pair has a style (who stands
// at the net, how often they lob or smash, how often they miss) and the difficulty of the player's own game scales it.
// Samen spelen: the pair belongs to the court, the difficulty to the player who plays against it; in a match between
// players (padelmatch.js) only the empty seats use a profile, the same one for both teams.
//
// All names are made up. The lines are Dutch (owner, 29-11: no Gronings in new lines); their recordings are listed in
// scripts/tts_jobs_golf4-g3-balsport.json and are not made yet: until then a line is a bubble without a voice.

// miss: the chance to let a reachable ball go; err: an unforced error; smash: the chance to punish a weak ball;
// speed: m/s; pace: flight time of an ordinary shot (lower is faster); lob: the chance of a lob; net: how many of the two
// stand at the net (0: both back, 1: one up, 2: both up).
export const PADEL_STIJLEN = Object.freeze({
  allround: { miss: 0.03, err: 0.05, smash: 0.4, speed: 4.3, pace: 1.4, lob: 0.2, net: 1 },
  lobbers: { miss: 0.035, err: 0.04, smash: 0.2, speed: 4.1, pace: 1.5, lob: 0.55, net: 0 },
  netspelers: { miss: 0.05, err: 0.06, smash: 0.7, speed: 4.6, pace: 1.25, lob: 0.08, net: 2 },
  muur: { miss: 0.012, err: 0.02, smash: 0.1, speed: 4.0, pace: 1.6, lob: 0.3, net: 0 },
  meppers: { miss: 0.04, err: 0.11, smash: 0.75, speed: 4.5, pace: 1.15, lob: 0.05, net: 1 },
  tweeling: { miss: 0.025, err: 0.025, smash: 0.55, speed: 4.6, pace: 1.3, lob: 0.2, net: 1 },
});

// the partner of a human (a seat the computer plays next to a player): steady, never the star
export const MAATJE = Object.freeze({ miss: 0.03, err: 0.05, smash: 0.4, speed: 3.2, pace: 1.4, lob: 0.2, net: 1 });

const L = (shirt, skin, hair, variant, pants, hairStyle, seed) => ({ shirt, skin, hair, variant, pants, shoes: 0xf2f0ea, hairStyle, seed, look: { age: 'adult', hat: null, bag: null, umbrella: null } });

// The six pairs. id 'vaste' are Hinderk and Grietje (their lines and voices live in padellines.js).
export const PADEL_PAREN = Object.freeze([
  { id: 'vaste', stijl: 'allround', titel: 'de vaste gasten', namen: ['Hinderk', 'Grietje'], vrouw: [false, true] },
  { id: 'lobbers', stijl: 'lobbers', titel: 'de lobbers', namen: ['Jannes', 'Fenna'], vrouw: [false, true],
    looks: [L(0x3a7bd5, 0xe2b48c, 0x6b4a2e, 'male', 0x26262a, 'short', 4111), L(0xf08a24, 0xd9a57c, 0xb9873c, 'female', 0xf2f0ea, 'long', 4112)] },
  { id: 'netspelers', stijl: 'netspelers', titel: 'de netspelers', namen: ['Menno', 'Sietske'], vrouw: [false, true],
    looks: [L(0x2e9e6b, 0xc98f66, 0x1e1a17, 'male', 0xf2f0ea, 'short', 4121), L(0x7a4fd0, 0xe6bd9a, 0x2a1d14, 'female', 0x26262a, 'long', 4122)] },
  { id: 'muur', stijl: 'muur', titel: 'de muur', namen: ['Harm', 'Roelf'], vrouw: [false, false],
    looks: [L(0x8a8f96, 0xe2b48c, 0x9a958e, 'male', 0x26262a, 'short', 4131), L(0x5c6670, 0xd9a57c, 0x8a8580, 'male', 0x26262a, 'short', 4132)] },
  { id: 'meppers', stijl: 'meppers', titel: 'de meppers', namen: ['Anje', 'Wiebke'], vrouw: [true, true],
    looks: [L(0xd0342c, 0xe6bd9a, 0x8a2f1c, 'female', 0x26262a, 'long', 4141), L(0x1f8fb0, 0xc98f66, 0x3a2a1c, 'female', 0xf2f0ea, 'long', 4142)] },
  { id: 'dorp', stijl: 'allround', titel: 'het dorpspaar', namen: ['Eppo', 'Trijn'], vrouw: [false, true],
    looks: [L(0x4c7a2a, 0xe2b48c, 0x5a3d26, 'male', 0x3a3f4a, 'short', 4151), L(0xe8c53a, 0xd9a57c, 0x9a958e, 'female', 0x3a3f4a, 'long', 4152)] },
]);
export const PADEL_TWEELING = Object.freeze({ id: 'tweeling', stijl: 'tweeling', titel: 'Durk en Douwe', namen: ['Durk', 'Douwe'], vrouw: [false, false] });

// What the new pairs say (the same moments as padellines.js): start, score (they win a point), lose (you win one),
// won (they win the match), lost.
export const PADEL_PAAR_REGELS = Object.freeze({
  Jannes: { female: false, start: ['Wij slaan niet hard. Wij slaan hoog.'], score: ['Over je heen. Het is elke keer raak.', 'Kijk maar omhoog, daar komt hij.'], lose: ['Die was te laag. Mijn fout.'], won: ['Geduld wint. Zeg ik altijd.'], lost: ['Jij keek omhoog. Dat doet bijna niemand.'] },
  Fenna: { female: true, start: ['Neem een pet mee. De zon staat boven de baan.'], score: ['Hoog en diep, en daar sta je dan.', 'Nog een lob. Je raakt eraan gewend.'], lose: ['Hé, die smash was niet de bedoeling.'], won: ['Morgen weer? Wij hebben de tijd.'], lost: ['Goed gesmasht. Dat geef ik toe.'] },
  Menno: { female: false, start: ['Wij staan aan het net. Daar blijven we ook.'], score: ['Dicht bij het net is alles kort.', 'Volley. Klaar.'], lose: ['Over ons heen. Dat is flauw.'], won: ['Het net was van ons vandaag.'], lost: ['Jij lobt te goed. Volgende keer nemen we een trap mee.'] },
  Sietske: { female: true, start: ['Kom maar naar voren. Als je durft.'], score: ['Die zag je niet aankomen.', 'Aan het net beslis je het.'], lose: ['Ik stond te ver naar voren. Alweer.'], won: ['Snel gespeeld, snel klaar.'], lost: ['Goed gezien, die lob. Echt.'] },
  Harm: { female: false, start: ['Wij slaan alles terug. Neem de tijd.'], score: ['Jij sloeg hem uit. Wij deden niks.', 'Gewoon terug. Meer is het niet.'], lose: ['Die was te goed. Dat komt voor.'], won: ['Wij hebben niks gedaan. Dat is de kunst.'], lost: ['Jij had geduld. Dat hadden wij niet verwacht.'] },
  Roelf: { female: false, start: ['Harm slaat terug. Ik sla ook terug.'], score: ['Terug is terug.', 'Rustig aan. Dan breekt het lijntje niet.'], lose: ['Hm. Die ging erlangs.'], won: ['Zo. Koffie.'], lost: ['Netjes. Koffie krijg je toch.'] },
  Anje: { female: true, start: ['Wij slaan hard. Soms ook in.'], score: ['Zag je hem? Ik ook niet.', 'Vol erop. Zo moet het.'], lose: ['Te hard. Het glas was het er niet mee eens.'], won: ['Hard slaan helpt. Zeg het voort.'], lost: ['Wij sloegen onszelf eruit. Jij hielp wel mee.'] },
  Wiebke: { female: true, start: ['Bukken mag. Wegrennen ook.'], score: ['Die lag er lekker voor.', 'Smash. Sorry. Niet sorry.'], lose: ['In het net. Met overtuiging.'], won: ['Mooi potje. Kort, maar mooi.'], lost: ['Volgende keer slaan we zachter. Grapje.'] },
  Eppo: { female: false, start: ['De baan ligt naast het maïs. Een bal eroverheen ben je kwijt.'], score: ['Dat leer je op een dorpsbaan.', 'Met de wind mee, die.'], lose: ['Mooi geslagen. Dat zie je hier niet vaak.'], won: ['De kantine is open. Jij betaalt.'], lost: ['Goed gedaan. Ik haal de koffie.'] },
  Trijn: { female: true, start: ['Wij spelen hier elke avond. Er is verder niks.'], score: ['Punt voor het dorp.', 'Die kende de baan nog niet.'], lose: ['Ho even. Zo hard hoeft dat niet.'], won: ['Kom nog eens langs. Wij zijn er toch.'], lost: ['Nou. De stad kan het dus ook.'] },
});

// A stable number from the id of a court ('padel-3', 'echt-padel-12', a name): the same court, the same pair.
export function plekGetal(id) {
  const s = String(id == null ? '' : id);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

// The pair of a court. The first court of the list (the city hall most players find first) keeps the regulars.
export function paarVoorPlek(id, { eerste = false } = {}) {
  if (eerste) return PADEL_PAREN[0];
  return PADEL_PAREN[plekGetal(id) % PADEL_PAREN.length];
}

// The difficulty of the player's own game: how the numbers of a style shift.
const NIVEAU = Object.freeze({
  ontspannen: { miss: 1.9, missPlus: 0.03, err: 1.6, smash: 0.7, speed: 0.92, pace: 1.08 },
  standaard: { miss: 1, missPlus: 0, err: 1, smash: 1, speed: 1, pace: 1 },
  uitdagend: { miss: 0.55, missPlus: 0, err: 0.6, smash: 1.2, speed: 1.07, pace: 0.94 },
});
export const PADEL_NIVEAUS = Object.freeze(Object.keys(NIVEAU));

const r3 = (x) => Math.round(x * 1000) / 1000;
export function aiProfiel(paar, niveau = 'standaard') {
  const basis = PADEL_STIJLEN[(paar && paar.stijl) || 'allround'] || PADEL_STIJLEN.allround;
  const n = NIVEAU[niveau] || NIVEAU.standaard;
  return {
    miss: r3(Math.min(0.5, basis.miss * n.miss + n.missPlus)), err: r3(Math.min(0.4, basis.err * n.err)), smash: r3(Math.min(0.95, basis.smash * n.smash)),
    speed: r3(basis.speed * n.speed), pace: r3(basis.pace * n.pace), lob: basis.lob, net: basis.net,
  };
}

// One line for the prompt and the start card: who waits here and how they play.
const STIJL_TEKST = Object.freeze({ allround: 'spelen van alles wat', lobbers: 'lobben over je heen', netspelers: 'staan samen aan het net', muur: 'slaan alles terug', meppers: 'slaan hard en soms uit', tweeling: 'zijn groot en overal' });
export const paarTekst = (paar) => `${paar.namen[0]} en ${paar.namen[1]} ${STIJL_TEKST[paar.stijl] || STIJL_TEKST.allround}`;
