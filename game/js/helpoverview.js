// Hulpoverzicht (#201): the "Hulp" tab under Besturing in the pause menu. Plain
// text topics for what a new player asks in the first hours; no voice. The
// topics are data, helpHtml() turns them into markup with the caller's glyph
// renderer ({E} becomes the player's own key or controller button).
// Pure: scripts/hintkit_test.mjs checks it.

export const HELP_TOPICS = [
  { id: 'doel', title: 'Waar moet ik heen?', lines: [
    'Bovenin, in het midden, staat je doel. Volg de gele route op de minimap tot in de gele marker.',
    'Open de kaart met {M}, kies een plek of missie en de route gaat erheen. Het verhaal wacht zolang.',
    'Liever meteen op een plek staan? Zet bij {ESC} › Instellingen › Spelregels "Verplaatsen met de kaart" aan: dan zet {SHIFT} + {LMB} je daar neer (niet tijdens een missie, met de politie achter je aan of in Samen spelen).',
  ] },
  { id: 'kaart', title: 'De kaart: routepunt en reizen', lines: [
    'Klik op een plek of een icoon op de kaart en kies uit drie dingen: Zet routepunt, Reis erheen (met de kosten en de duur) of Info. Met een controller kies je een plek met {ENTER} onder het kruisje.',
    'Er is één routepunt tegelijk, met een lijn en de afstand op de kaart en een baken in de wereld. Klik er nog eens op of kies Haal weg om het te wissen ({DELETE}).',
    'De knop Lagen rechtsboven opent de legenda; elk icoon staat er met zijn naam en je zet lagen daar aan of uit.',
    'Reis erheen laat je met de trein, de bus, de taxi of de boot reizen: dat kost tijd en geld en je staat er na een korte rit. Zet routepunt is zelf gaan: je rijdt of loopt zelf langs de lijn. Bij het station kies je zelf de trein besturen of als passagier meegaan.',
    'In Samen spelen kan een gast een routepunt zetten. Reizen kan alleen in je eigen spel.',
  ] },
  { id: 'kaartsignalen', title: 'Rand, pling en pijlen rond de kaart', lines: [
    'Gele rand om de minikaart met een zacht pling: je hebt een nieuwe streek ontdekt. De naam staat er even bij en komt op je kaart.',
    'Roze rand: de politie zoekt je. Rode rand die klopt: ze zitten achter je aan. Een gele lijn is je route.',
    'Alles staat met uitleg onder {ESC} › Instellingen › Interface & hints › Kaartsignalen.',
  ] },
  { id: 'eerstedag', title: 'Je eerste dag in Grunn', lines: [
    'Bovenin staat je eerste bijbaan; volg de gele route. Daarna kun je zelf kiezen wat je doet.',
    'Kleding wisselen kan in je thuis of in een kledingwinkel; met de politie op je hielen kan een andere outfit of de spuiterij je uit de nest helpen.',
    'Je garage repareert, spuit en levert je eigen voertuigen af; op de kaart zie je welke garage bij je in de buurt is.',
    'Met {5} zet je een routepunt naar je eigen doel en met de kaart kun je ook een taxi nemen of met bus en trein reizen.',
    'Uitkijkpunten in de provincie onthullen een streek; kom je er zelf, dan gaat dat ook.',
  ] },
  { id: 'streekuitdaging', title: 'Streekuitdaging: de Hogelandrit', lines: [
    'Rij met een voertuig naar Warffum (Pastorieweg) en druk daar in de buurt op {E}.',
    'De rit gaat via Usquert naar Uithuizen; de volgende etappe staat als routepunt. De klok loopt, dus snelheid loont.',
    'Uitstappen of {BACKSPACE} beëindigt de rit, en na een kwartier stopt hij vanzelf; je kunt hem daarna opnieuw starten. Brons vraagt 5:30, goud 3:00.',
  ] },
  { id: 'todo', title: 'Wat kan ik nog meer?', lines: [
    '{ESC} › Activiteiten laat zien wat er te doen is: klussen, minigames en evenementen. Bijbanen staan onder Loopbanen. Kies iets en de route gaat erheen.',
  ] },
  { id: 'geld', title: 'Geld en winkels', lines: [
    'Geld verdien je met missies en bijbaantjes; je saldo staat rechtsboven.',
    'Een winkel staat op de kaart: loop naar binnen en druk {E}.',
  ] },
  { id: 'telefoon', title: 'Berichten', lines: [
    'Berichten komen als kaartje binnen. Bellen en contacten vind je onder {ESC} › Verhaal › Personages: het laatste bericht van iemand staat bij die persoon.',
  ] },
  { id: 'opslaan', title: 'Opslaan', lines: [
    'Het spel slaat zelf op na een missie en als je naar bed gaat. Je hoeft er niets voor te doen.',
  ] },
  { id: 'voertuigen', title: 'Voertuigen', lines: [
    'Stap in met {E}, uit met {E}. Elk voertuig geeft de eerste keer een korte uitleg.',
    'Achterom kijken met {Q}, toeteren met {H}, handrem met {SPACE}.',
    'Op de trekker laat {T} de hef zakken en weer omhoog; dat is de knop voor de ploeg. {E} koppelt een werktuig, {X} lost het en {G} zet de aftakas aan. In de bijbaan op het land werkt de machine vanzelf.',
  ] },
  { id: 'vastgelopen', title: 'Vastgelopen?', lines: [
    '{ESC} › Spel › Overzicht heeft "Vastgelopen? Zet me vrij" en, tijdens een missie, "Missie stoppen" (je krijgt eerst een vraag).',
  ] },
  // #1279: de uitleg over Samen spelen staat in het Samen-spelen-scherm zelf (SAMEN_HULP, samenpanel.js); hier alleen de weg erheen
  { id: 'samen', title: 'Samen spelen', lines: [
    'Alles over Samen spelen (een spel openen, meedoen met een kamercode, Verbinding testen) staat onder {ESC} › Spel › Samen spelen.',
  ] },
  { id: 'toetsen', title: 'Toetsen en controller', lines: [
    'Alles staat bij elkaar onder Besturing: muis en toetsenbord, controller en aanraken. Het Toetsenoverzicht zet de besturing per situatie bij elkaar: te voet, vervoer, vechten, duif, samen spelen en het menu.',
    'Toetsen en knoppen kun je zelf anders zetten, voor toetsenbord en controller. Gevoeligheid en camera staan onder Instellingen › Camera & besturing.',
    'Zet de uitleg uit onder Instellingen › Interface & hints.',
  ] },
  { id: 'geluid', title: 'Geluid uit of weer aan', lines: [
    'Staat het geluid uit, dan staat linksboven in beeld een luidspreker met een streep erdoor, met de toets erbij. Druk op {U} om het weer aan te zetten.',
    'Zie je dat teken en hoor je niets, dan is er niets kapot: het geluid staat gewoon uit. Onder {ESC} › Instellingen › Geluid staan de volumeschuiven.',
    'Tik op {N} voor de volgende zender en houd {N} vast voor het radiowiel; met {SHIFT} erbij gaat de radio aan of uit. Het volume van muziek, effecten en stemmen stel je in onder {ESC} › Instellingen › Geluid.',
    'Met een controller is de D-pad omhoog te voet de volgende zender (vasthouden: het radiowiel); in een voertuig staat de radio in het acties-wiel (houd Overzicht ingedrukt). Op een aanraakscherm staan Radio en Zenders achter Meer: in het zenderwiel tik je een zender of Uit.',
  ] },
];

// Zo werkt Samen spelen: de stappen in het Samen-spelen-scherm (samenpanel.js), voordat je een naam en akkoord hebt gegeven (#1278, #1279)
export const SAMEN_HULP = [
  'Eén speler kiest "Een spel openen" en deelt de kamercode; de anderen kiezen "Meedoen" en typen of plakken die code.',
  'Iedereen heeft dezelfde versie van het spel nodig. Staat er "Andere versie", installeer dan allemaal de nieuwste.',
  'Lukt het niet? Verbinding testen zegt in gewone taal wat er mis is en wat je kunt doen.',
  'Windows vraagt de eerste keer of GDE Groningen het netwerk mag gebruiken. Kies Toestaan (privé netwerk).',
  'Valt iemands verbinding weg, dan pauzeert het spel en gaat het vanzelf verder zodra die weer verbonden is.',
];

const KEY_TOKEN = /\{(\w+)\}/g;

// The help as plain text (for search and tests), tokens left out as the key name.
export function helpPlain(topics = HELP_TOPICS) {
  return topics.map((t) => [t.title, ...t.lines.map((l) => l.replace(KEY_TOKEN, '$1'))].join('\n')).join('\n\n');
}

// glyph(token) -> html for a key; esc(text) -> escaped text
export function helpHtml(glyph, esc, topics = HELP_TOPICS) {
  const line = (l) => l.split(KEY_TOKEN).map((part, i) => (i % 2 ? glyph(part) : esc(part))).join('');
  return topics.map((t) => `<section class="pm-cgroup pm-help" data-help="${t.id}"><h3>${esc(t.title)}</h3>${t.lines.map((l) => `<p class="pm-hline">${line(l)}</p>`).join('')}</section>`).join('');
}
