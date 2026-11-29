// De reclamespots van de radiozenders (29-11): korte jingle-achtige spots (8 tot 15 seconden) voor bedrijven die in de wereld van het spel
// bestaan. Alleen data: radioflow.js kiest, radio.js speelt. Elke firma staat hier met de plek in de broncode waar de naam al in het spel
// zit (`bron`), elke spot noemt een echte plek uit de game. De test (scripts/radioflow_test.mjs) controleert dat beide kloppen.
//
// Regels: Nederlands, geen echte merken, bedrijven of personen (constitution 2), altijd zomer, satire zonder leed. Geen reclame voor wapens,
// tabak of gaswinning (constitution 6, zorgvuldig met gevoelige onderwerpen). De spots hebben nog GEEN opname (zie
// docs/verhaal/TTS-NIEUW-29-11-radio.md); zonder opname toont de radio de spot als ondertitel met een zacht gemurmel en de jingle van de zender.
// Een id is stabiel; nieuwe spots komen ACHTERAAN, een bestaande tekst verandert niet (de opname hangt aan de tekst).
//
// De zendertoon: elke spot heeft een toon; welke zender welke tonen draait staat in TONE_BY_PROFILE (het profiel is dat van radionewsdata.js).

export const FIRMS = {
  hap: { name: 'Hap & Rap', bron: 'game/js/deliveryteam.js' },
  poen: { name: 'Poen Express', bron: 'game/js/cashvan.js' },
  pakkie: { name: 'Pakkie Nou', bron: 'game/js/shopdata.js' },
  pand: { name: 'Pand & Poen', bron: 'game/js/shopdata.js' },
  stoer: { name: 'Stoer & Stads', bron: 'game/js/shopdata.js' },
  knip: { name: 'Knip & Kuif', bron: 'game/js/shopdata.js' },
  nait: { name: 'Nait Duur', bron: 'game/js/shopdata.js' },
  frituur: { name: 'Frituur Vet & Lekker', bron: 'game/js/shopdata.js' },
  trap: { name: 'Trap & Toeter', bron: 'game/js/shopdata.js' },
  spaak: { name: 'Spaak & Band', bron: 'game/js/shopdata.js' },
  harm: { name: 'Ome Harm Occasions', bron: 'game/js/shopdata.js' },
  knal: { name: 'Knal & Kolder Tuning', bron: 'game/js/shopdata.js' },
  bootje: { name: 'Bootje Huren', bron: 'game/js/shopdata.js' },
  spuit: { name: 'Spuit & Klaar', bron: 'game/js/shopdata.js' },
  rotor: { name: 'Rotor Roelf', bron: 'game/js/shopdata.js' },
  spoor: { name: 'Noorderspoor', bron: 'game/js/boatcareer.js' },
  noordnieuws: { name: 'Noord-Nieuws', bron: 'game/js/vehiclenames.js' },
  dorpshuis: { name: 'Dorpshuis Noord', bron: 'game/js/stadmissies.js' },
  kiekdoar: { name: 'Kiekdoar', bron: 'game/js/attention.js' },
  tamtes: { name: 'Tam & Tes', bron: 'game/js/cutscenesfx.js' },
  wiebel: { name: 'Wiebelwerk', bron: 'game/js/akte34_beats.js' },
  zachte: { name: 'Fietsen De Zachte Band', bron: 'game/js/citystate.js' },
};

// toon -> de profielen (radionewsdata.js NEWS_PROFILES) waarop de spot past
export const TONE_BY_PROFILE = {
  stad: ['bombast', 'warm', 'droog', 'jong'],
  nacht: ['warm', 'zacht', 'droog'],
  land: ['warm', 'droog', 'zacht'],
  jong: ['jong', 'bombast', 'stoer'],
  zwaar: ['stoer', 'droog'],
};

export const AD_VOICES = { Z: 'Reclamestem Zonnetje', B: 'Reclamestem Bas' };

// firma, stem (Z of B), toon, plek (staat in de tekst), tekst
const ROWS = [
  ['hap', 'Z', 'jong', 'Paddepoel', 'Honger in Paddepoel? Hap & Rap brengt het warm aan de deur. Hap, rap, klaar. En de fatbike heeft zijn eigen deuntje.'],
  ['hap', 'B', 'bombast', 'Stad', 'Hap en Rap! De snelste bezorgers van Stad. Uw eten komt warm, uw fooi komt vanzelf. Bel nu, de fatbike staat al te trappelen.'],
  ['hap', 'Z', 'warm', 'Winsum', 'Ook in Winsum bezorgt Hap & Rap. Warm eten, vriendelijk gezicht en een groet aan uw hond. Hap, rap, smakelijk.'],
  ['poen', 'B', 'droog', 'Stad', 'Poen Express vervoert uw geld veilig door Stad. Ook uw kleingeld, uw kluisje en uw oude spaarvarken. Wij rijden en wij zwijgen.'],
  ['poen', 'Z', 'bombast', 'Grote Markt', 'Poen Express! Van de Grote Markt naar de bank, en terug. Uw poen in goede handen, in een grote, stevige wagen.'],
  ['pakkie', 'B', 'droog', 'Helpman', 'Pakkie Nou haalt uw pakje op in Helpman. En brengt het naar wie het wil, en soms ook naar wie het niet wil. Pakkie Nou: nu!'],
  ['pakkie', 'Z', 'jong', 'Zernike', 'Pakje onderweg? Pakkie Nou bezorgt het op de Zernike, voor de lunch. Zeg niet te laat, zeg Pakkie Nou.'],
  ['pand', 'B', 'droog', 'Vismarkt', 'Pand & Poen aan de Vismarkt koopt alles wat u kwijt wilt. Uw fiets, uw horloge, uw oude tennisracket dat nooit gebruikt werd. Wij zeggen nooit nee, alleen: tot gauw.'],
  ['pand', 'Z', 'warm', 'Oosterpark', 'Pand & Poen in Oosterpark: een tweede leven voor wat u niet meer nodig heeft. Eerlijke prijzen, een kopje thee en een goed gesprek.'],
  ['pand', 'B', 'bombast', 'Stad', 'Alles moet weg bij Pand & Poen! Ook de lamp die u vorige week hebt weggegeven. Stad weet de weg, Poen weet de prijs.'],
  ['stoer', 'Z', 'jong', 'Diepenring', 'Stoer & Stads aan de Diepenring: de nieuwste zomermode voor wie wil opvallen zonder te schreeuwen. Of juist schreeuwend.'],
  ['stoer', 'B', 'bombast', 'Grote Markt', 'Stoer & Stads! Kleding voor de Stadjer met smaak. Kom naar de Grote Markt en loop eruit als een nieuw mens met een nieuwe broek.'],
  ['stoer', 'Z', 'droog', 'Helpman', 'Bij Stoer & Stads in Helpman past alles, behalve de pasmuur. Die klopt nooit, dus kijk goed in de spiegel en vertrouw op uw eigen goede smaak.'],
  ['knip', 'Z', 'warm', 'Paddepoel', 'Knip & Kuif in Paddepoel: een kapsalon, ook zonder afspraak. Wij knippen kort en praten lang. Een koffie krijgt u erbij.'],
  ['knip', 'B', 'jong', 'Stad', 'Nieuwe look? Knip & Kuif in Stad regelt het. Een kuif die recht staat, ook als de wind niet meewerkt.'],
  ['nait', 'B', 'droog', 'Korreweg', 'Nait Duur aan de Korreweg: open tot laat, goedkoop tot op de cent. Als het niet in de schappen ligt, kijkt u niet goed.'],
  ['nait', 'Z', 'jong', 'Stad', 'Late zin in chips? Nait Duur in Stad is open, ook als u dat niet had verwacht. Goedkoop, gezellig en nooit helemaal netjes.'],
  ['frituur', 'B', 'bombast', 'Oosterpark', 'Frituur Vet & Lekker in Oosterpark! Vers uit het vet, met of zonder. Een kroket die gaat, een patatje dat blijft.'],
  ['frituur', 'Z', 'warm', 'Grote Markt', 'Frituur Vet & Lekker op de Grote Markt: knapperig, warm en een tikje te veel. Net zoals een goed gesprek.'],
  ['frituur', 'B', 'stoer', 'Stad', 'Frituur Vet & Lekker. Voor als u honger heeft, en voor als u dat denkt. De grootste kroket van Stad, nu met extra saus.'],
  ['trap', 'Z', 'jong', 'Noorderplantsoen', 'Trap & Toeter in Stad: fietsen, bakfietsen, e-steps en brommers. Het Noorderplantsoen wacht op je, en je bel ook.'],
  ['trap', 'B', 'stoer', 'Hereweg', 'Trap & Toeter. Een snelle fatbike voor de Hereweg, een stevige bel voor onderweg. Trappen maar, en toeteren als het moet.'],
  ['spaak', 'Z', 'warm', 'Zuidhorn', 'Lekke band in Zuidhorn? Spaak & Band plakt hem terwijl u wacht. Koffie erbij, en een goed verhaal gratis.'],
  ['spaak', 'B', 'droog', 'Diepenring', 'Spaak & Band aan de Diepenring. Uw band is leeg, uw humeur ook. Wij pompen er allebei weer vol.'],
  ['harm', 'B', 'droog', 'Leek', 'Ome Harm Occasions in Leek: nait zeuren, gewoon rijden. Een auto met een verleden en een toekomst tot de volgende bocht.'],
  ['harm', 'Z', 'warm', 'Winsum', 'Ome Harm Occasions bij Winsum: u hoeft maar te komen, de koffie staat klaar. De auto ook, met de motorkap open.'],
  ['knal', 'B', 'stoer', 'Eemshaven', 'Knal & Kolder Tuning bij de Eemshaven. Meer vermogen, meer herrie, en nog meer glans. Uw wagen schreeuwt en wij schreeuwen mee.'],
  ['knal', 'Z', 'jong', 'Ringweg', 'Knal & Kolder Tuning! Voor de Ringweg, op maat van uw buurt. Harder, mooier en iets minder legaal, maar altijd gezellig.'],
  ['bootje', 'Z', 'warm', 'Reitdiep', 'Bootje Huren aan het Reitdiep. Een uurtje varen, een eendje naast u en het water voor uzelf. Zomer op de golven.'],
  ['bootje', 'B', 'bombast', 'Stad', 'Stad vanaf het water! Bootje Huren verhuurt alles wat drijft en een paar dingen die dat nog moeten leren. Aan boord, matroos!'],
  ['spuit', 'B', 'droog', 'Paddepoel', 'Spuit & Klaar in Paddepoel: nieuwe kleur, nieuwe kans. Wie vanochtend rood was, rijdt vanmiddag groen. Wij vragen niets.'],
  ['spuit', 'Z', 'jong', 'Ringweg', 'Spuit & Klaar langs de Ringweg: uw auto in een kleur die iedereen opmerkt. Zelfs de duiven nemen een kijkje.'],
  ['rotor', 'B', 'bombast', 'Eelde', 'Rotor Roelf op Eelde! Helikopters met een goed gevoel. Vliegbrevet? Daar doen we hier niet moeilijk over. Instappen en wegwezen.'],
  ['rotor', 'Z', 'droog', 'Lauwersoog', 'Rotor Roelf vliegt naar Lauwersoog, over het water en onder de wolken. Wie boven wil, vraagt gewoon Roelf.'],
  ['spoor', 'Z', 'zacht', 'Stad', 'Noorderspoor brengt u door het Noorden, zonder haast en zonder gedoe. Stad, Groningen, Winsum en terug. Neem uw boek mee.'],
  ['spoor', 'B', 'warm', 'Lauwersoog', 'Noorderspoor vaart, rijdt en brengt u naar Lauwersoog. Met koffie aan boord en de zomer buiten het raam.'],
  ['noordnieuws', 'B', 'droog', 'Grote Markt', 'Noord-Nieuws is erbij. Wij staan op de Grote Markt, bij een optocht en soms al een uur ervoor. Noord-Nieuws: eerst wij.'],
  ['dorpshuis', 'Z', 'zacht', 'Zoutkamp', 'Het Dorpshuis Noord in Zoutkamp staat open. Koffie, kaartspel en een stoel naast een buurman. Kom gerust, het kost niets.'],
  ['dorpshuis', 'Z', 'warm', 'Winsum', 'Dorpshuis Noord in Winsum: de buurt komt samen, de koffie is warm en de stoelen zijn nooit helemaal vrij. Welkom.'],
  ['kiekdoar', 'B', 'bombast', 'Stad', 'Kiekdoar! Het nieuws uit Stad, nog voor het gebeurd is. Lees Kiekdoar, dan weet u het eerder dan de buren.'],
  ['tamtes', 'Z', 'jong', 'Vismarkt', 'Tam en Tes regelen het, bij de Vismarkt. Klusjes, lenen en kleine ritten. Als het kan, kan het bij ons.'],
  ['wiebel', 'B', 'droog', 'Zernike', 'Wiebelwerk op de Zernike. Wij begrijpen uw probleem en maken er een kansrijk traject van. Neem een stoel, een koffie en een offerte.'],
  ['zachte', 'Z', 'warm', 'Paddepoel', 'Fietsen De Zachte Band in Paddepoel. Eerlijk over uw band, eerlijk over de prijs, en we plakken hem terwijl u wacht.'],
  ['zachte', 'B', 'zacht', 'Stad', 'De Zachte Band in Stad: een zachte band is geen schande. Kom langs, een pomp en een praatje, en u rijdt weer verder.'],
  ['frituur', 'Z', 'droog', 'Helpman', 'Frituur Vet & Lekker in Helpman: de beste patat van de wijk. Dat zeggen wij zelf, maar niemand spreekt ons tegen.'],
  ['trap', 'Z', 'warm', 'Warffum', 'Trap & Toeter bij Warffum: een stevige fiets voor het dijkpad. U trapt, de wind duwt, en de koeien kijken mee.'],
  ['knip', 'Z', 'zacht', 'Oosterpark', 'Knip & Kuif in Oosterpark: een zachte hand, een warme handdoek en een knipbeurt die u nog lang voelt. Zomaar, op een avond.'],
  ['nait', 'B', 'stoer', 'Stad', 'Nait Duur in Stad. Voor wie laat thuis komt en iets te eten zoekt. Eén ding is zeker: het is open.'],
];

const mk = (r, i) => ({ id: `sp_${String(i + 1).padStart(3, '0')}`, firm: r[0], voice: AD_VOICES[r[1]], tone: r[2], place: r[3], text: r[4] });
export const SPOTS = ROWS.map(mk);

// de plekken die een spot mag noemen (echte plekken in de wereld van het spel)
export const SPOT_PLACES = ['Paddepoel', 'Stad', 'Winsum', 'Grote Markt', 'Helpman', 'Vismarkt', 'Oosterpark', 'Diepenring', 'Zernike', 'Korreweg', 'Noorderplantsoen', 'Hereweg', 'Zuidhorn', 'Leek', 'Eemshaven', 'Ringweg', 'Reitdiep', 'Eelde', 'Lauwersoog', 'Zoutkamp', 'Warffum'];
