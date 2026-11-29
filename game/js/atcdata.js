// Air traffic control lines (29-11): what the towers say while the player flies. Pure data, no DOM, no audio.
// The planner is atcflow.js, the glue (state of the world -> events -> voice or subtitle) is atc.js, the test is scripts/atc_test.mjs.
//
// Two fixed tower voices, both fictional people (no real person, no real airline): Verkeersleider Wessel is "Groningen Toren" (Eelde)
// and the heli stations, Verkeersleidster Marit is "Groningen Informatie" (en route), the unmanned grass strips and the balloon.
// Callsigns of other traffic are invented: Noordwind Een-Twee, Kiezel Zeven, Zeelucht Vier-Drie, Wierde Negen.
// A line is recorded under exactly "speaker|text" (linevoice.js); never edit the text after the recording. Without a recording the
// player gets the subtitle and a short beep (atc.js): never an error or silence without a hint.
// Samen spelen: local per player; every flying player hears his own tower.

export const WESSEL = 'Verkeersleider Wessel';
export const MARIT = 'Verkeersleidster Marit';

// The places with a tower, a grass strip or a heli spot. r: the radius of the ground operations in m, approach: from where the
// approach is announced. The coordinates come at runtime (atc.js): vliegplekken.json (w.planeVelden), the helipads and heliplan.ROOSTER.
export const STATIONS = [
  { id: 'eelde', name: 'Groningen Airport Eelde', kind: 'toren', crafts: ['plane', 'heli'], r: 900, approach: 2200, home: true },
  { id: 'neerwold', name: 'Zweefveld Neerwold', kind: 'veld', crafts: ['plane'], r: 420, approach: 1200, veld: 'Neerwold' },
  { id: 'glimmen', name: 'Strip Glimmen', kind: 'veld', crafts: ['plane'], r: 420, approach: 1200, veld: 'Glimmen' },
  { id: 'tupi', name: 'Strip Tupi', kind: 'veld', crafts: ['plane'], r: 420, approach: 1200, veld: 'Tupi' },
  { id: 'noordlaren', name: 'Strip Noordlaren', kind: 'veld', crafts: ['plane'], r: 420, approach: 1200, veld: 'Noordlaren' },
  { id: 'lauwersoog', name: 'Heliplek Lauwersoog', kind: 'heli', crafts: ['heli'], r: 140, approach: 600 },
  { id: 'eemshaven', name: 'Heliplek Eemshaven', kind: 'heli', crafts: ['heli'], r: 140, approach: 600 },
  { id: 'umcg', name: 'UMCG-helidek', kind: 'heli', crafts: ['heli'], r: 90, approach: 600 },
];

// prio: 'routine' (waits its turn, is cut off by every other voice) or 'emergency' (goes first, may cut a routine line).
// tone: the style for the recording. lines: 3 to 6 variants, never the same two in a row (atcflow.js).
const T_RUST = 'rustig en vriendelijk, als een ontspannen verkeersleider op de radio';
const T_DROOG = 'droog, met een knipoog, als een verkeersleider op de radio';
const T_URGENT = 'dringend en scherp, maar beheerst, als een verkeersleider in nood';
const T_INFO = 'zakelijk en warm, als een verkeersleidster die verkeersinformatie geeft';
const T_VELD = 'luchtig en kort, als een automatische veldmelding met een glimlach';

export const SETS = {
  // --- Groningen Toren (Eelde), vliegtuig ---------------------------------------------------------------------------------------------
  'eelde.klaar': { speaker: WESSEL, prio: 'routine', tone: T_RUST, lines: [
    'Groningen Toren, hallo Kist Kees. Motor goed gehoord. Meld je als je klaar bent voor vertrek.',
    'Kist Kees, Groningen Toren. Wind nul-twee-nul, vijf knopen. Neem de tijd, het gras groeit niet harder.',
    'Hallo Kist Kees, dit is Groningen Toren. Alles rustig, geen ander verkeer. Jij mag als eerste.',
    'Kist Kees, Groningen Toren. Rij rustig naar de baan en houd de neus recht. Koffie staat klaar bij terugkomst.',
    'Groningen Toren voor Kist Kees: ik zie je staan. Luchtruim vrij, de zon schijnt. Zeg het maar.',
  ] },
  'eelde.vrij': { speaker: WESSEL, prio: 'routine', tone: T_RUST, lines: [
    'Kist Kees, wind drie-vijf-nul, zes knopen. Baan twee-drie, vrij voor opstijgen.',
    'Kist Kees, baan nul-vijf, wind uit het oosten, vrij voor opstijgen. Geef gas en trek rustig.',
    'Groningen Toren: baan vrij, geen verkeer. Kist Kees, vrij voor opstijgen. Veel plezier.',
    'Kist Kees, de baan is helemaal van jou. Vrij voor opstijgen, wind zwak en veranderlijk.',
    'Kist Kees, vrij voor opstijgen. Let op de koeien langs de baan: zij hebben voorrang.',
  ] },
  'eelde.opstijgen': { speaker: WESSEL, prio: 'routine', tone: T_RUST, lines: [
    'Kist Kees, ik zie je los van de grond. Houd koers en klim naar duizend voet.',
    'Mooie start, Kist Kees. Klim naar duizend voet en houd de neus rustig omhoog.',
    'Kist Kees, in de lucht. Houd koers en klim naar duizend voet. Eelde wordt al kleiner.',
    'Kist Kees verlaat de baan. Geen verkeer, klim vrij naar duizend voet.',
    'Goed zo, Kist Kees. Even klimmen en dan lekker rondkijken. Groningen ligt aan je voeten.',
  ] },
  'eelde.naderen': { speaker: WESSEL, prio: 'routine', tone: T_RUST, lines: [
    'Kist Kees, Groningen Toren. Je nadert Eelde. Baan twee-drie is in gebruik, meld je op het zijwindbeen.',
    'Kist Kees, welkom bij Eelde. Zakken naar vijfhonderd voet, wind drie-vijf-nul, vijf knopen.',
    'Groningen Toren voor Kist Kees: ik zie je komen. Zak rustig en lijn uit op de baan.',
    'Kist Kees, het luchtruim is vrij. Je mag recht aanvliegen, geen ander verkeer.',
  ] },
  'eelde.landing': { speaker: WESSEL, prio: 'routine', tone: T_RUST, lines: [
    'Kist Kees, baan vrij voor landing. Gas terug en zakken.',
    'Kist Kees, vrij voor landing op baan twee-drie, wind zes knopen. Rustig met de neus.',
    'Baan vrij, Kist Kees. Lijn uit, snelheid eraf, wielen naar de baan.',
    'Kist Kees, landing vrij. Zachtjes, de baan is niet van rubber.',
    'Vrij voor landing, Kist Kees. Houd de lijn en neem de tijd. Ik kijk mee.',
  ] },
  'eelde.afronden': { speaker: WESSEL, prio: 'routine', tone: T_RUST, lines: [
    'Gas terug, Kist Kees. Neus iets op. Rustig. Rustig.',
    'Trek hem recht en laat hem zakken. Nu het gas helemaal terug.',
    'Kist Kees, bijna. Neus op, gas dicht, en laat de baan het werk doen.',
  ] },
  'eelde.geland': { speaker: WESSEL, prio: 'routine', tone: T_DROOG, lines: [
    'Welkom terug, Kist Kees. Verlaat de baan links en rij naar het platform.',
    'Mooie landing, Kist Kees. Verlaat de baan links, de koffie staat klaar.',
    'Kist Kees, goed geland. Baan links verlaten, en nog een mooie dag in Groningen.',
    'Groningen Toren: geland. Dat zag er netjes uit. Rij naar het platform, tot de volgende keer.',
    'Kist Kees, op de grond. Wielen heel, vleugels heel, piloot hopelijk ook. Verlaat de baan links.',
  ] },
  // --- Groningen Toren (Eelde), helikopter ------------------------------------------------------------------------------------------
  'eelde.heli_klaar': { speaker: WESSEL, prio: 'routine', tone: T_RUST, lines: [
    'Heli bij Groningen Toren, ik hoor de rotor. Je staat op het pad bij Eelde. Meld je als je omhoog wilt.',
    'Groningen Toren aan de heli op het platform: luchtruim vrij, wind rustig. Vertrek vrij wanneer je wilt.',
    'Heli, Groningen Toren. Vertrek vanaf het platform toegestaan. Houd de neus naar het noorden.',
    'Heli op het pad: wind nul-twee-nul, vier knopen. Vertrek vrij, klim naar driehonderd voet.',
  ] },
  'eelde.heli_geland': { speaker: WESSEL, prio: 'routine', tone: T_DROOG, lines: [
    'Heli, landing bij Eelde gezien. Zet hem rustig neer, het pad wacht op je.',
    'Heli op het platform. Rotor uit wanneer je klaar bent, en bedankt voor het vliegen.',
    'Goed gedaan, heli. Je staat precies waar je hoort te staan.',
  ] },
  // --- Groningen Informatie, onderweg -------------------------------------------------------------------------------------------------
  'route.koers': { speaker: MARIT, prio: 'routine', tone: T_INFO, lines: [
    'Groningen Informatie. Houd je hoogte rond zeshonderd voet, daar is het lekker rustig.',
    'Kist Kees, je koers wijkt een beetje af. Een kleine bocht en je zit weer goed.',
    'Let op je hoogte. Te laag is vervelend, te hoog is koud. Houd het midden.',
    'Groningen Informatie: alles ziet er goed uit. Rustig vliegen, het is geen race.',
    'Controleer je snelheid en je hoogte. Een goede vlieger kijkt vaak naar zijn meters en nog vaker naar buiten.',
  ] },
  'route.koers_heli': { speaker: MARIT, prio: 'routine', tone: T_INFO, lines: [
    'Heli, Groningen Informatie. Je zit netjes op hoogte. Houd koers en kijk goed om je heen.',
    'Heli, laag vliegen mag, maar let op de hoge gebouwen. Stad heeft veel dakranden.',
    'Groningen Informatie aan de heli: rustig vliegen, geen haast. De daken blijven wel staan.',
  ] },
  'route.weer_goed': { speaker: MARIT, prio: 'routine', tone: T_INFO, lines: [
    'Weer boven Groningen: zicht goed, weinig wind, zon op de rug. Echt vliegweer.',
    'Zicht tien kilometer, wolken hoog en schaars. Een zomerse dag om te vliegen.',
    'Het weer is rustig. Een zacht briesje uit het westen en verder alleen uitzicht.',
    'Zicht ruim, wind licht. Vlieg door en geniet van het landschap.',
  ] },
  'route.weer_buien': { speaker: MARIT, prio: 'routine', tone: T_INFO, lines: [
    'Let op: zomerse buien in het oosten. Zicht daar wisselend, ruim eromheen vliegen kan geen kwaad.',
    'Er trekt een bui over. Het zicht daalt, vliegen kan, maar kijk goed uit.',
    'Buien boven het Hogeland. Wil je droog blijven, vlieg dan naar het zuiden.',
    'Regen op komst. Een vliegtuig heeft er geen last van, de piloot wel.',
  ] },
  'route.verkeer_ballon': { speaker: MARIT, prio: 'routine', tone: T_INFO, lines: [
    'Let op, ballon op drie uur, lage hoogte. Houd ruim afstand.',
    'Verkeer: een ballon vlak voor je, drijvend. Hij kan niet uitwijken, jij wel.',
    'Ballon in de buurt, lage hoogte. Hij gaat waar de wind hem brengt.',
    'Pas op voor de ballon bij je. Mooie mand, maar liever niet aanraken.',
  ] },
  'route.verkeer_heli': { speaker: MARIT, prio: 'routine', tone: T_INFO, lines: [
    'Verkeer: een heli op negen uur, gelijke hoogte. Kijk uit en houd afstand.',
    'Let op, rotorverkeer vlak bij je. Hij heeft het druk, jij ook. Ruim uitwijken.',
    'Heli in de buurt, laag en langzaam. Houd je afstand.',
    'Een helikopter kruist je koers. Houd afstand en blijf kalm.',
  ] },
  'route.verkeer_vliegtuig': { speaker: MARIT, prio: 'routine', tone: T_INFO, lines: [
    'Verkeer: Noordwind Een-Twee, een lichte tweezitter, op twaalf uur. Hij vliegt hoger dan jij.',
    'Let op, Kiezel Zeven kruist van links naar rechts. Houd afstand en kijk goed.',
    'Zeelucht Vier-Drie meldt zich bij Eelde. Geen gevaar, maar wel aandacht graag.',
    'Wierde Negen vliegt in de buurt van het zweefveld. Kijk uit voor langzaam verkeer.',
  ] },
  'route.verlaten': { speaker: MARIT, prio: 'routine', tone: T_RUST, lines: [
    'Je verlaat mijn gebied. Groningen Informatie bedankt, goede vlucht en een veilige terugkomst.',
    'Je gaat uit mijn gebied. Succes, en vergeet niet: Eelde blijft op je wachten.',
    'Tot ziens, je verlaat het luchtruim van Groningen. Voor vragen: Eelde, kanaal één.',
  ] },
  'route.terug': { speaker: MARIT, prio: 'routine', tone: T_RUST, lines: [
    'Welkom terug in het gebied van Groningen. Meld je bij de toren als je naar Eelde wilt.',
    'Groningen Informatie: je bent weer in ons luchtruim. Prettig dat je terug bent.',
    'Je komt Groningen weer binnen. Alles rustig, geen bijzonderheden.',
  ] },
  // --- noodmeldingen ----------------------------------------------------------------------------------------------------------------
  'nood.te_laag': { speaker: WESSEL, prio: 'emergency', tone: T_URGENT, lines: [
    'Te laag! Trek op!',
    'Hoogte, hoogte! Trek omhoog, nu!',
    'Kist Kees, je zit te laag. Neus omhoog, meer gas!',
    'Waarschuwing grond: te laag. Klim direct.',
    'Pas op, de grond komt dichterbij! Trek op!',
  ] },
  'nood.stall': { speaker: WESSEL, prio: 'emergency', tone: T_URGENT, lines: [
    'Overtrek! Neus omlaag en geef gas!',
    'Kist Kees, je snelheid is te laag. Neus omlaag, vol gas!',
    'Je valt uit de lucht. Neus omlaag, gas erop, en vlieg weer!',
    'Snelheid! Je stalt. Duw de neus naar beneden.',
    'Overtrekwaarschuwing! Gas bij en neus omlaag. Rustig blijven.',
  ] },
  'nood.te_snel': { speaker: WESSEL, prio: 'emergency', tone: T_URGENT, lines: [
    'Je vliegt te snel. Gas terug, anders komen de vleugels los.',
    'Kist Kees, snelheid boven de limiet. Haal het gas terug.',
    'Waarschuwing: te hoge snelheid. De vleugels willen graag blijven zitten.',
    'Gas terug, Kist Kees. Dit is geen raceauto.',
  ] },
  'nood.storm': { speaker: MARIT, prio: 'emergency', tone: T_URGENT, lines: [
    'Waarschuwing, onweer vlakbij. Vlieg weg van de wolken en land zo snel mogelijk.',
    'Onweer op je koers. Draai bij en zoek een veld, dit is geen goed idee.',
    'Dringend: zware bui met bliksem. Daal veilig en land bij het eerstvolgende veld.',
    'Onweersbui in aantocht. Ga niet de wolken in. Het gras is veiliger dan de lucht.',
  ] },
  // --- onbemande graslandingsstrips -------------------------------------------------------------------------------------------------
  'neerwold.nadert': { speaker: MARIT, prio: 'routine', tone: T_VELD, lines: [
    'Zweefveld Neerwold: geen toren, meld je zelf. Gras, let op de koeien.',
    'Neerwold, geen verkeersleiding. Wind en baan kies je zelf. Veel zweefvliegers, dus kijk goed.',
    'Je nadert Neerwold, een ongecontroleerd veld. Meld je zelf en land op eigen risico.',
  ] },
  'neerwold.geland': { speaker: MARIT, prio: 'routine', tone: T_VELD, lines: [
    'Geland op Neerwold. Niemand om je uit te zwaaien, behalve een koe.',
    'Neerwold: welkom op het gras. Er is geen toren, maar wel een bankje.',
    'Neerwold: veilig aan de grond. Zeg het niet tegen de koeien, die vonden het spannend.',
  ] },
  'glimmen.nadert': { speaker: MARIT, prio: 'routine', tone: T_VELD, lines: [
    'Glimmen, grasstrip, geen toren. Meld je zelf en kijk goed uit naar ander verkeer.',
    'Je nadert de strip bij Glimmen. Geen verkeersleider, wel een mooie weide.',
    'Glimmen voor je: ongecontroleerd. Zelf melden, zelf beslissen, zelf genieten.',
  ] },
  'glimmen.geland': { speaker: MARIT, prio: 'routine', tone: T_VELD, lines: [
    'Geland op Glimmen. De wind is gelukkig niet boos.',
    'Glimmen: strip gehaald. Zet hem stil, het gras is zacht.',
    'Glimmen aan de grond. Geen toren, geen papierwerk, alleen een prachtig uitzicht.',
  ] },
  'tupi.nadert': { speaker: MARIT, prio: 'routine', tone: T_VELD, lines: [
    'Tupi, grasstrip bij het weiland. Geen toren, meld je zelf.',
    'Strip bij Tupi voor je. Geen verkeersleiding, vlieg op zicht.',
    'Tupi: ongecontroleerd veld, wind wisselend. Kies zelf je kant.',
  ] },
  'tupi.geland': { speaker: MARIT, prio: 'routine', tone: T_VELD, lines: [
    'Geland bij Tupi. Als iemand het vraagt: het ging perfect.',
    'Tupi: gras onder de wielen. Welkom en bedankt.',
    'Tupi: veilig geland. Laat het gas dicht en kijk eens rond.',
  ] },
  'noordlaren.nadert': { speaker: MARIT, prio: 'routine', tone: T_VELD, lines: [
    'Noordlaren, graslandingsstrip. Geen toren, meld je zelf. Houd afstand tot de bomenrij.',
    'Je nadert Noordlaren. Geen verkeersleiding, wel een mooie strip.',
    'Noordlaren voor je: zelf melden en rustig aanvliegen.',
  ] },
  'noordlaren.geland': { speaker: MARIT, prio: 'routine', tone: T_VELD, lines: [
    'Geland op Noordlaren. De bomenrij staat er nog, dat is mooi.',
    'Noordlaren: goed geland. Het gras buigt voor je.',
    'Noordlaren: netjes geland. De wind klapt zachtjes mee.',
  ] },
  'veld.vertrek': { speaker: MARIT, prio: 'routine', tone: T_VELD, lines: [
    'Je vertrekt van een ongecontroleerd veld. Kijk rond, geef gas en meld je zelf.',
    'Geen toren, dus geen toestemming nodig. Kijk goed rond en vlieg weg.',
    'Veld vrij, niemand die je tegenhoudt. Veilige vlucht.',
  ] },
  // --- heli-plekken -------------------------------------------------------------------------------------------------------------------
  'lauwersoog.nadert': { speaker: MARIT, prio: 'routine', tone: T_INFO, lines: [
    'Heli bij Lauwersoog, landingsplek bij de haven. Geen toren, wind uit het noordwesten. Zet hem rustig neer.',
    'Lauwersoog voor je: het platform bij de haven. Houd afstand tot de kade en de meeuwen.',
    'Heli, Lauwersoog is vrij. Zakken op het platform, de zee kijkt mee.',
  ] },
  'lauwersoog.geland': { speaker: MARIT, prio: 'routine', tone: T_DROOG, lines: [
    'Geland bij Lauwersoog. Frisse lucht, zout op de ruiten. Welkom aan de kust.',
    'Heli op het platform van Lauwersoog. Netjes neergezet, de vissers klappen.',
    'Lauwersoog: veilig aan de grond. De zeemeeuwen keuren het goed.',
  ] },
  'lauwersoog.vertrek': { speaker: MARIT, prio: 'routine', tone: T_INFO, lines: [
    'Vertrek vanaf Lauwersoog, geen verkeer. Houd koers en kijk naar de Wadden.',
    'Heli, Lauwersoog vrij voor vertrek. Veilige vlucht langs de kust.',
    'Lauwersoog is vrij. Houd de kust links en geniet van de dijk.',
  ] },
  'eemshaven.nadert': { speaker: MARIT, prio: 'routine', tone: T_INFO, lines: [
    'Eemshaven voor je. De kade is vrij, wind uit het westen. Landen waar de kade breed is.',
    'Heli, Eemshaven vrij voor landing. Let op de kranen, die staan overal.',
    'Eemshaven in zicht: kade vrij. Zakken en zachtjes neerzetten.',
  ] },
  'eemshaven.geland': { speaker: MARIT, prio: 'routine', tone: T_DROOG, lines: [
    'Geland op de kade van de Eemshaven. Bedankt voor de vlucht, rotor uit als je klaar bent.',
    'Heli veilig op de kade. Het was een lange reis, nu even uitrusten.',
    'Eemshaven: kade onder de landingsstoelen. Mooi gedaan.',
  ] },
  'eemshaven.vertrek': { speaker: MARIT, prio: 'routine', tone: T_INFO, lines: [
    'Heli, vertrek vanaf de Eemshaven vrij. Pas op voor de windmolens langs de dijk.',
    'Kade vrij, geen verkeer. Veilige vlucht vanaf de Eemshaven.',
    'Eemshaven vrij. Houd de zee rechts en vlieg rustig verder.',
  ] },
  'umcg.nadert': { speaker: WESSEL, prio: 'routine', tone: T_RUST, lines: [
    'Het UMCG-dek is vrij. Heli, landing toegestaan, wind noordwest, vier knopen.',
    'UMCG, helidek vrij voor landing. Zak rustig en let op de ambulance bij de ingang.',
    'Heli, het UMCG-dek wacht op je. Geen ander verkeer, landing vrij.',
    'Dek vrij bij het UMCG. Zet hem recht boven het kruis en zak rustig.',
  ] },
  'umcg.geland': { speaker: WESSEL, prio: 'routine', tone: T_DROOG, lines: [
    'Geland op het UMCG-dek. Netjes, de dokters zijn er blij mee.',
    'Heli op het UMCG-dek. Laat de rotor rustig uitlopen, en bedankt.',
    'Veilig neergezet op het dek. Welkom bij het UMCG.',
  ] },
  // --- missies met de heli en de ballon ---------------------------------------------------------------------------------------------
  'ballonjacht.start': { speaker: WESSEL, prio: 'routine', tone: T_DROOG, lines: [
    'Er is een ballon los boven de stad. Groningen Toren volgt hem op de radar. Succes met de jacht.',
    'Heli, de ballon drijft langzaam naar het noordoosten. Houd afstand tot de mand.',
    'Ballonjacht gemeld. Al het verkeer is gewaarschuwd. Jij mag erop af.',
    'Groningen Toren aan de heli: ballon op lage hoogte voor je. Vlieg er voorzichtig naartoe.',
  ] },
  'ballonjacht.tijdens': { speaker: WESSEL, prio: 'routine', tone: T_RUST, lines: [
    'De ballon is nog zichtbaar op de radar. Houd koers en blijf in de buurt.',
    'Heli, je zit er goed bij. De ballon drijft rustig verder.',
    'Kijk uit voor de ballon. Een mand is zachter dan een rotor, maar je wilt hem niet raken.',
  ] },
  'ballon.start': { speaker: MARIT, prio: 'routine', tone: T_RUST, lines: [
    'Ballon, Groningen Informatie. Je mag omhoog, de wind is rustig. Laat je maar drijven.',
    'Ballonvaart gemeld. Geen haast, geen verkeer. Geniet van het uitzicht.',
    'Mand vrij voor vertrek. Wind zacht, zicht goed. Een perfecte dag om te zweven.',
  ] },
  'ballon.tijdens': { speaker: MARIT, prio: 'routine', tone: T_RUST, lines: [
    'Groningen Informatie aan de ballon: alles rustig. Je drijft prachtig.',
    'Let op, de wind draait een beetje. Een ballon kiest zijn route niet zelf.',
    'Verkeer in de buurt is gewaarschuwd. Niemand komt in jouw buurt.',
  ] },
};

// Every line as a row with a stable id (atc_<set>_<n>): what the TTS list, the tests and the voice bank use.
export const ATC_LINES = Object.entries(SETS).flatMap(([key, s]) => s.lines.map((text, i) => ({
  id: `atc_${key.replace(/\./g, '_')}_${i + 1}`, key, speaker: s.speaker, text, tone: s.tone, prio: s.prio,
})));

export const ATC_SPEAKERS = [
  { speaker: WESSEL, voice: 'Charon', who: 'rustige mannelijke verkeersleider van de toren, droog en vriendelijk, via een radio' },
  { speaker: MARIT, voice: 'Sulafat', who: 'warme vrouwelijke verkeersleidster van de verkeersinformatie, helder en geruststellend, via een radio' },
];
