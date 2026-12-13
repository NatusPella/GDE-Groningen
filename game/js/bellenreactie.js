// Contacten reageren (golf4-g2-npc, audit3 pakket A): wie je belt noemt eerst wat er speelt, voor je zaak ter sprake komt: je naam in de stad,
// je wanted en het uur. Pure keuze, Node-safe; phone.js zet de regel voor het antwoord. Geen echte merken of personen, altijd zomer.
//
// Samen spelen: lokaal per speler (eigen reputatie, eigen telefoon, eigen wanted); er verandert niets aan wat een ander ziet of hoort.
const HEAT = {
  mam: 'Er stond een politieauto voor de deur, jongen. Ik zeg niks, maar ik heb de gordijnen dichtgedaan.',
  buddy: 'Zeg, lig je nou weer voor de politie te kruipen? Ik hoor de sirenes door de telefoon.',
  berend: 'De politie zoekt je. Bel me terug als het rustig is, ik wil niet in het dossier.',
  garage: 'Politie achter je aan? Dan zet ik de bak liever pas neer als het rustig is, hè.',
  jelle: 'Hear, de politie zit achter je aan? Dat gaat weer de krant in.',
};
const BERUCHT = {
  mam: 'Buurvrouw zegt dat je naam in de stad niet goed ligt. Heb je weer wat gedaan?',
  buddy: 'Je naam in de stad is niet best, joh. Ze kijken me aan alsof ik het gedaan heb.',
  berend: 'Je naam heeft kreukels. Het is zaak om het een tijdje rustig aan te doen.',
  garage: 'Ik hoor dingen over je in de stad. Ik zeg niks, maar contant is fijn.',
  jelle: 'Ze praten over je in de stad, hear. Niet leuk.',
};
const GELIEFD = {
  mam: 'Iedereen in de straat zegt dat je zo aardig bent. Ik zeg: dat heeft hij van mij.',
  buddy: 'Joh, je bent echt de held van de buurt. Het begint irritant te worden.',
  berend: 'Mensen spreken goed over je. Dat helpt als je zaken doet.',
  garage: 'Ik hoor mooie dingen over je. Voor jou doe ik de bezorging met een knipoog.',
  jelle: 'Ze noemen je Grunn zijn beste, hear. Ik hoor dat liever niet, en toch klopt het.',
};
const NACHT = {
  mam: 'Weet je wel hoe laat het is? Ik lag al in bed.',
  buddy: 'Het is midden in de nacht, man. Dit moet wel goed zijn.',
  berend: 'Op dit uur? Dat is of heel erg goed, of heel erg slecht.',
  garage: 'We zijn dicht, joh. Maar zeg het maar.',
  jelle: 'Midden in de nacht, hear? De koeien slapen al.',
};
// ctx: { wanted, score (0 tot 100), hour (0 tot 24) }. Eén regel of null; wanted gaat voor het uur, het uur voor de naam.
export function phoneReaction(id, { wanted = 0, score = 50, hour = 12 } = {}) {
  if (wanted > 0 && HEAT[id]) return HEAT[id];
  if ((hour >= 0 && hour < 5) && NACHT[id]) return NACHT[id];
  if (score < 20 && BERUCHT[id]) return BERUCHT[id];
  if (score >= 80 && GELIEFD[id]) return GELIEFD[id];
  return null;
}
export const PHONE_REACTION_IDS = Object.keys(HEAT);
export const ALL_PHONE_LINES = [HEAT, BERUCHT, GELIEFD, NACHT].flatMap((o) => Object.values(o));
