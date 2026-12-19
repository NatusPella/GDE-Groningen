// Writes scripts/tts_lines.json: one TTS job per recording that
// voice_coverage.mjs reports missing from the lines manifest (bubbles,
// subtitles, the story lines not in story/manifest.json) and per spoken line of the new
// story (game/storydata/script.json) that is still textOnly, plus every
// recording whose tts.json entry is missing or has a model outside TTS_MODELS
// (re-recorded in place, story/ included). Every job gets a Gemini voice and a
// speech_metadata style (character, delivery tag, accent). Then:
//   node scripts/tts_lines_list.mjs && python3 scripts/tts_lines.py [max_jobs]
// New jobs for the story/jobs manifests are recorded into the lines manifest
// (missionstory.js falls back to it); the jobs manifest has its own pipeline.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { collect, isVoiced, missingKeys, manifest, BUBBLE, NARRATOR, REPO } from './voicelines_collect.mjs';
import { ACCENT, GRO_ACCENT, DUO, TTS_MODELS, TTS_LANG, langOf, styleOf } from './tts_cast.mjs';
import { GRO } from '../game/js/subtitles.js';

const GRO_WORDS = /\b(mien|nait|moar|mor|goud|kiek|joe|doar|noar|hoes|ain|hail|mout|stoet|wicht|oet|veur|zain|laven|dij|wies|lopst|rieden)\b/i;
const isGronings = (t) => t in GRO || GRO_WORDS.test(t);
// Fixed cast; Tammo and Tessa match the story/job recordings.
const CAST = {
  Tammo: { ...DUO.Tammo, pool: ['droog, laconiek', 'sarcastisch, zuchtend', 'deadpan, licht verbaasd', 'mompelend, stiekem trots', 'droog, met een stille grijns'] },
  Anita: { ...DUO.Anita, pool: ['lacherig, ad rem', 'plagend, zelfverzekerd', 'enthousiast, snel', 'ongeduldig, bazig', 'warm, grinnikend'] },
  Sjabbe: { voice: 'Rasalgethi', who: 'sluwe Groningse heler, hees en zakelijk', pool: ['zakelijk, onder de indruk', 'afdingend, droog', 'samenzweerderig, zacht'] },
  'Duivenmelker Bert': { voice: 'Iapetus', who: 'oude Groningse duivenmelker, zacht en wijs', pool: ['geheimzinnig, rustig', 'grinnikend, wijs', 'plechtig, fluisterend'] },
  'Bommen Berend': { voice: 'Charon', who: 'norse oude Groningse man met een bakkie', pool: ['nors, stiekem trots', 'mopperend, verbaasd'] },
  // the definitive script: Berend Bos plays Bommen Berend in the Ontzet re-enactment
  'Berend Bos': { voice: 'Charon', who: 'Berend Bos, chagrijnige oude Stadjer uit de Schildersbuurt die al veertig jaar Bommen Berend speelt, nors en droog', pool: ['nors, stiekem trots', 'mopperend, droog', 'plechtig, nors'] },
  Torenwachter: { voice: 'Iapetus', who: 'de torenwachter, een hele oude man boven in de Martinitoren, onverstoorbaar en droog, meldt alleen', pool: ['oud, droog, onverstoorbaar, door de telefoon', 'traag, zakelijk, door de telefoon'] },
  Terrasgast: { voice: 'Erinome', who: 'natte, vrolijke Groningse terrasgast op de Grote Markt', pool: ['juichend, lacherig'] },
'Verhuisbedrijf Van Kamer naar Kamer': { voice: 'Sadachbia', who: 'gehaaste Groningse verhuizer, joviaal', pool: ['harried, dramatic', 'fast, instructive', 'sighing, joking'], accent: GRO_ACCENT }, // as in tts_sidejobs_lines.mjs; the KEI-week line says "de Stad" since 22-11 and waits for a take
  Snackbarhouder: { voice: 'Rasalgethi', who: 'oude Groningse snackbarhouder uit de Oosterpoort', pool: ['wanhopig, ontdaan', 'opgetogen, juichend'] },
  Toerist: { voice: 'Pulcherrima', who: 'nieuwsgierige toeriste uit de Randstad op een rondvaartboot', pool: ['nieuwsgierig, vragend'], accent: 'spoken in standard Dutch with an Amsterdam accent' },
  Kind: { voice: 'Leda', who: 'een klein Gronings kind in het publiek op de Grote Markt, roept luid en dapper', pool: ['luid, dapper roepend'] },
  Jelmer: { voice: 'Puck', who: 'jonge Groningse streamer, hyper', pool: ['verbaasd, hardop voorlezend', 'opgewonden, snel'] },
  Sjoerd: { voice: 'Umbriel', who: 'Groningse wedstrijdleider, droog', pool: ['droog, licht verbaasd', 'schamper, mopperend'] },
  Henk: { voice: 'Sadaltager', who: 'gemoedelijke Groningse garagehouder', pool: ['gemoedelijk, rustig'] },
  // het voetbalcommentaar (epic voetbal-uitzending): de verslaggever en de kleurcommentator, gewoon Nederlands met een licht noordelijk accent
  Hilbrand: { voice: 'Sadachbia', who: 'Hilbrand, verslaggever bij een voetbalwedstrijd in de Euroborg, warm, snel en vol vuur', pool: ['opgewonden, snel', 'enthousiast, warm', 'verbaasd, juichend'], accent: 'spoken in clear standard Dutch with a light, warm northern lilt' },
  Roelie: { voice: 'Achird', who: 'Roelie, droge kleurcommentator en oud-spits van het dorpsteam, rustig en laconiek', pool: ['droog, laconiek', 'rustig, met een knipoog', 'plagend, zuchtend'], accent: 'spoken in clear standard Dutch with a light, warm northern lilt' },
  // Rikus: the narrator and the Radio Nachtstreek night DJ, one voice for both
  [NARRATOR]: { voice: 'Schedar', who: 'Rikus, Groningse nacht-dj en verteller, jeugdvriend van Tammo, warm en droog', pool: ['droog, met een knipoog', 'warm, vertellend', 'plagend, laconiek'] },
  Beppe: { voice: 'Aoede', who: 'Tammo\'s Friese beppe (oma), warm, zacht en nuchter, spreekt Fries', pool: ['warm, zacht', 'plagend, liefdevol'], accent: 'spoken in Frisian (Frysk), a warm old Frisian grandmother, slowly and kindly' },
  'Mem Terpstra': { voice: 'Gacrux', who: 'warme, stellige oude Friese moeder, spreekt Nederlands met Friese woorden', pool: ['warm, stellig', 'zacht, samenzweerderig'], accent: 'spoken in Dutch with a warm Frisian accent, the Frisian words said in Frisian (Frysk)' },
  'Jelle Terpstra': { voice: 'Fenrir', who: 'ijdele, charmante Friese ondernemer, spreekt Nederlands met Friese woorden', pool: ['charmant, opschepperig', 'zelfvoldaan, grinnikend', 'plechtig, overdreven trots'], accent: 'spoken in Dutch with a proud Frisian accent, the Frisian words said in Frisian (Frysk)' },
  Durk: { voice: 'Algieba', who: 'grote, trage Friese handlanger, spreekt Nederlands met een zwaar Fries accent', pool: ['dronken, lallend, samenzweerderig', 'traag, verward'], accent: 'spoken in Dutch with a heavy Frisian accent, slow' },
  Douwe: { voice: 'Algenib', who: 'grote, trage Friese handlanger, tweelingbroer van Durk, spreekt Nederlands met een zwaar Fries accent', pool: ['traag, berustend', 'verward, sloom'], accent: 'spoken in Dutch with a heavy Frisian accent, slow' },
  'Dokter Dijkstra': { voice: 'Sadachbia', who: 'nuchtere Groningse traumaarts en helikopterpiloot', pool: ['droog, zakelijk', 'streng, stiekem geamuseerd', 'nuchter, laconiek'] },
  Femke: { voice: 'Leda', who: 'energieke Groningse festivalmaker', pool: ['gehaast, enthousiast', 'opgelucht, vrolijk', 'verontwaardigd, snel'] },
  Harm: { voice: 'Alnilam', who: 'oude Groningse wegwerker, gemoedelijk', pool: ['gemoedelijk, trots', 'samenzweerderig, droog'] },
  // de baas van de rondvaartbijbaan (was Schipper Geert; hernoemd in #1362 omdat Geert de kroegbaas is): dezelfde stem als zijn clips
  'Schipper Lubbert': { voice: 'Algieba', who: 'oude Groningse schipper met rugpijn, bromstem', pool: ['groaning, apologetic'] },
  Geert: { voice: 'Zubenelgenubi', who: 'Groningse kroegbaas, joviaal', pool: ['joviaal, roddelend', 'droog, grinnikend'] },
  Hilly: { voice: 'Despina', who: 'Groningse vrouw op leeftijd, praat plat Gronings, nieuwsgierig', pool: ['kletserig, nieuwsgierig', 'stellig, wijzend'], accent: 'spoken in the Gronings dialect of Groningen, Netherlands' },
  'Oma Trijntje': { voice: 'Sulafat', who: 'oude Groningse oma, warm en stellig', pool: ['warm, ontroerd', 'stellig, liefdevol'] },
  'Kapitein Klaas': { voice: 'Enceladus', who: 'oude Groningse schipper, schor', pool: ['samenzweerderig, schor', 'droog, knipogend'] },
  // the rondvaart chase (rondvaartchase.js SHOUT); the megaphone sound is added in the game
  'Schipper Wiebe': { voice: 'Alnilam', who: 'woedende Groningse rondvaartschipper die zijn boot achterna zit, roept door een megafoon', pool: ['woedend, schreeuwend', 'buiten adem, verontwaardigd roepend'], accent: GRO_ACCENT },
  Verkeersinformatie: { voice: 'Achird', who: 'Groningse radiopresentator van de verkeersinformatie, zakelijk', pool: ['zakelijk, voorlezend, heel licht geamuseerd', 'droog, als een nieuwslezer', 'berustend, professioneel'] },
  Navigatie: { voice: 'Kore', who: 'kalme navigatiestem in een auto', pool: ['kalm, monotoon, heel licht vermoeid', 'vriendelijk, mechanisch, droog'], accent: 'spoken in Gronings dialect (Grunnegs) exactly as written, calm and clear like a car navigation voice' },
  'Koe Aaltje': { voice: 'Zephyr', who: 'een sceptische, droge koe uit het Ommeland', pool: ['droog, laconiek, onder de indruk maar laat het niet merken', 'deadpan, zuchtend'] },
  'Koe Grietje': { voice: 'Autonoe', who: 'een wijze, droge koe uit het Ommeland die alles ziet', pool: ['droog, bedachtzaam', 'deadpan, licht spottend'] },
  // the Ommeland extras (ommelandlines.js): the ends of the world, the villages, Ome Jan
  'Verdwaalde Fries': { voice: 'Puck', who: 'verdwaalde jonge Friese fierljepper met een polsstok, spreekt Nederlands met Friese woorden', pool: ['verward, zoekend'], accent: 'spoken in Dutch with a Frisian accent, the Frisian words said in Frisian (Frysk)' },
  'Boer Hindrik': { voice: 'Enceladus', who: 'oude Groningse boer bij een hek, praat plat Gronings', pool: ['stellig, samenzweerderig'], accent: GRO_ACCENT },
  'Oma Geessien': { voice: 'Vindemiatrix', who: 'oude Groningse vrouw op een bankje, praat Gronings', pool: ['tevreden, warm'], accent: GRO_ACCENT },
  'Verdwaalde toeriste': { voice: 'Pulcherrima', who: 'verdwaalde toeriste uit de Randstad met een rolkoffer', pool: ['verbaasd, een tikje bekakt'], accent: 'spoken in standard Dutch with an Amsterdam accent' },
  'Trainer Bouke': { voice: 'Achird', who: 'enthousiaste tennistrainer uit Haren', pool: ['enthousiast, sportief'] },
  'Kroegbaas Roelf': { voice: 'Zubenelgenubi', who: 'joviale Groningse kroegbaas in Haren, praat Gronings', pool: ['joviaal'], accent: GRO_ACCENT },
  'Schipper Lammert': { voice: 'Iapetus', who: 'oude Groningse schipper van een rondvaartbootje', pool: ['droog, vertellend'] },
  'Kroegbaas Tjakko': { voice: 'Umbriel', who: 'Groningse kroegbaas en quizmaster in Sauwerd, praat Gronings', pool: ['joviaal, plagend'], accent: GRO_ACCENT },
  'Molenaar Fenna': { voice: 'Leda', who: 'Groningse molenaar in Winsum, praat een beetje Gronings', pool: ['trots, warm'], accent: GRO_ACCENT },
  'Koster Egbert': { voice: 'Sadachbia', who: 'oude Groningse koster in Bedum, praat Gronings', pool: ['droog, trots'], accent: GRO_ACCENT },
  'Joost Ensing': { voice: 'Puck', who: 'jonge Groningse man', pool: ['enthousiast'], accent: GRO_ACCENT },
  'Wijkagent Bolhuis': { voice: 'Alnilam', who: 'Groningse wijkagent', pool: ['zakelijk'], accent: GRO_ACCENT },
  'Boerin Geesje': { voice: 'Aoede', who: 'Groningse boerin met een boerderijwinkel, praat Gronings', pool: ['hartelijk, stellig'], accent: GRO_ACCENT },
  'Koster Menno': { voice: 'Rasalgethi', who: 'oude Groningse koster in Loppersum, praat plat Gronings', pool: ['nors maar goedmoedig'], accent: GRO_ACCENT },
  'Kroegbaas Wilma': { voice: 'Erinome', who: 'Groningse kroegbazin in Loppersum, praat Gronings', pool: ['hartelijk, kletserig'], accent: GRO_ACCENT },
  'Strandtent Tineke': { voice: 'Despina', who: 'vrolijke Groningse strandtenthoudster aan het Zuidlaardermeer, praat Gronings', pool: ['zonnig, gezellig'], accent: GRO_ACCENT },
  'Ome Jan': { voice: 'Charon', who: 'oude Groningse melkveeboer bij Ten Boer, praat plat Gronings', pool: ['nuchter, gemoedelijk'], accent: GRO_ACCENT },
  'Koe Geertje': { voice: 'Kore', who: 'een droge, eigenwijze prijskoe uit het Ommeland', pool: ['deadpan, droog'] },
  // the helicopter dealer from Eelde in the demo-flight story step (storyarc.js s-proefvlucht)
  // the carbid farmers in the story step s-carbid (same voices as their carbid.js bubbles)
  // #735: Rotor Roelf heeft al een stem; zijn 2 verhaalregels wachten alleen nog op een Groningse
  // spreektekst (docs/verhaal/GRONINGS-20-SPREEKTEKSTEN.md). Geen dialect hier verzinnen.
  'Boer Roelf': { voice: 'Charon', who: 'oude Groningse boer op zijn erf, praat plat Gronings, nuchter en droog', pool: ['nuchter, droog', 'nors, stiekem onder de indruk'], accent: GRO_ACCENT },
  Hilje: { voice: 'Despina', who: 'Groningse boerin op leeftijd, praat plat Gronings, ad rem', pool: ['ad rem, verbaasd', 'nuchter, plagend'], accent: GRO_ACCENT },
  'Rotor Roelf': { voice: 'Achird', who: 'joviale Groningse helikopterverkoper van vliegveld Eelde, verkoperig, praat een beetje Gronings', pool: ['joviaal, verkoperig', 'gemoedelijk, waarschuwend'], accent: GRO_ACCENT },
  // phone messages read aloud (sms manifest): the Kiekdoar newsreader and the phone's own app voice
  'Kiekdoar-redactie': { voice: 'Achernar', who: 'Groningse nieuwslezeres van nieuwssite Kiekdoar, leest een pushbericht voor', pool: ['als een nieuwslezer, droog, licht ironisch', 'zakelijk voorlezend, met een knipoog'] },
  // Geesje presents Radio Proat, the talk programmes on G-Music (radio.js)
  // #735: de 18 open verhaalregels van Geesje wachten op een Groningse spreektekst, niet op een stem;
  // zie docs/verhaal/GRONINGS-20-SPREEKTEKSTEN.md.
  Geesje: { voice: 'Pulcherrima', who: 'Groningse radiopresentatrice van praatzender Radio Proat, warm en droog', pool: ['warm, ontspannen, als radiopresentatrice', 'droog, met een knipoog, als radiopresentatrice'], accent: GRO_ACCENT },
  Ubbo: { voice: 'Laomedeia', who: 'de vriendelijke stem van de telefoon-app Ubbo', pool: ['vriendelijke, gladde app-stem, kalm', 'behulpzame app-assistent, opgewekt'], accent: 'spoken in Gronings dialect (Grunnegs) exactly as written, clear and friendly like a phone assistant' },
  // De zeventien sprekers van het nieuwe verhaal die op 6-11-2026 een stem kregen (de keuze is op
  // papier gedaan en staat in docs/verhaal/STEMKEUZE-VOORSTEL.md); ze spreken allemaal Gronings,
  // hun spreekteksten staan in docs/verhaal/DIALECT-CONCEPT.md.
  Loketbediende: { voice: 'Autonoe', who: 'loketbediende van de gemeente, vriendelijk en volstrekt onverschillig', pool: ['vlak, ambtelijk', 'vriendelijk, onverschillig', 'dreunend, precies'], accent: GRO_ACCENT },
  'Mevrouw Hoving': { voice: 'Gacrux', who: 'deftige, oudere bewaarder van de Gouden Eierbal, statig en beleefd', pool: ['statig, op leeftijd', 'deftig, vriendelijk', 'plechtig, warm'], accent: GRO_ACCENT },
  Boer: { voice: 'Charon', who: 'boer op het erf, nuchter en kortaf', pool: ['nuchter, boers', 'kortaf, gemoedelijk'], accent: GRO_ACCENT },
  Buschauffeur: { voice: 'Alnilam', who: 'streekbuschauffeur die omroept, zakelijk door de speaker', pool: ['zakelijk, door de speaker', 'kortaf, vriendelijk'], accent: GRO_ACCENT },
  Kustwachter: { voice: 'Achird', who: 'kustwachter die een melding doorgeeft, rustig door de radio', pool: ['rustig, door de radio', 'zakelijk, vriendelijk'], accent: GRO_ACCENT },
  Lammert: { voice: 'Iapetus', who: 'havenmeester van Delfzijl, op leeftijd, vertelt graag', pool: ['droog, vertellend', 'op leeftijd, ironisch', 'kalm, precies'], accent: GRO_ACCENT },
  Deurwaarder: { voice: 'Rasalgethi', who: 'deurwaarder, ambtelijk en formeel', pool: ['vlak, ambtelijk', 'onherroepelijk, formeel'], accent: GRO_ACCENT },
  Roelfien: { voice: 'Laomedeia', who: 'kordate graanboerin en vlieger, vrolijk en praktisch', pool: ['vrolijk, praktisch', 'kordaat, opgewekt', 'droog, daadkrachtig'], accent: GRO_ACCENT },
  Jurylid: { voice: 'Umbriel', who: 'verontwaardigd jurylid van de Snackprijs', pool: ['verontwaardigd, droog', 'ongelovig, schamper', 'eigenwijs, verontwaardigd'], accent: GRO_ACCENT },
  Student: { voice: 'Puck', who: 'aangeschoten student in de kroeg, jong en uitbundig', pool: ['aangeschoten, uitbundig', 'jong, luid'], accent: GRO_ACCENT },
  Kermisexploitant: { voice: 'Erinome', who: 'kermisexploitant die over de kermis heen schreeuwt', pool: ['schreeuwend over de kermis', 'vrolijk, luid'], accent: GRO_ACCENT },
  Wubbo: { voice: 'Sadaltager', who: 'brugwachter met een werkfilosofie, droog en bedachtzaam', pool: ['droog, bedachtzaam', 'praktisch, kalm', 'kortaf, wijs'], accent: GRO_ACCENT },
  Accountmanager: { voice: 'Zubenelgenubi', who: 'gladde verkoper van Wiebelwerk, soepel en gemaakt vriendelijk', pool: ['glad, verkoperig', 'vriendelijk, gemaakt', 'soepel, zakelijk'], accent: GRO_ACCENT },
  Tinus: { voice: 'Enceladus', who: 'oude boer met een trekker uit het Westerkwartier, schor en joviaal', pool: ['joviaal, boers', 'schor, droog', 'gemoedelijk, praktisch'], accent: GRO_ACCENT },
  'Kind in het publiek': { voice: 'Leda', who: 'kind in het publiek op de Grote Markt, roept luid en dapper', pool: ['kind, luid', 'dapper, roepend'], accent: GRO_ACCENT },
  // de begincutscenes van de carrières (careerdebut.js, 22-11): de trainer van de Talentenklasse en de buurman van het eerste perceel
  'Trainer Eppo': { voice: 'Alnilam', who: 'scherpe, droge Groningse voetbaltrainer van een dorpsclub, geeft bevelen en grapt zonder te lachen', pool: ['droog, bazig', 'scherp, geamuseerd', 'nuchter, laconiek'] },
  'Buurman Aldert': { voice: 'Enceladus', who: 'oude Groningse boer en buurman, nuchter en hartelijk, weinig woorden', pool: ['nuchter, vriendelijk', 'droog, met een knipoog', 'warm, rustig'] },
  Willemien: { voice: 'Aoede', who: 'gastvrouw in een huis dat op nieuwe poten staat, nuchter en hartelijk', pool: ['hartelijk, nuchter', 'gastvrij, droog', 'warm, berustend'], accent: GRO_ACCENT },
  // TTS-ronde 3 (22-11): de vijf sprekers die op een stemkeuze wachtten kregen een bestaande stem; keuze en reden in docs/TTS-ROND3-22-11.md
  'Meneer Veldkamp': { voice: 'Alnilam', who: 'oude buurman met duiven op de elfde verdieping, droog en kortaf, stiekem vriendelijk', pool: ['droog, kortaf', 'stil, stiekem vriendelijk', 'rustig, een tikje verlegen'], accent: GRO_ACCENT },
  Daan: { voice: 'Puck', who: 'jonge straatmuzikant met een gitaar en een glimmend jasje, vol bewondering', pool: ['opgewonden, bewonderend', 'hoopvol, een tikje verlegen', 'zangerig, enthousiast'], accent: GRO_ACCENT },
  Anneke: { voice: 'Achernar', who: 'de moeder van Tessa, nuchtere Groningse boerin bij Siddeburen, warm en stellig', pool: ['warm, nuchter', 'plagend, liefdevol', 'stellig, zacht'], accent: GRO_ACCENT },
  Stien: { voice: 'Vindemiatrix', who: 'vrouw van zeventig met een frituurwagen onder brug elf, bedrijvig en droog', pool: ['droog, vakkundig', 'bedrijvig, plagend', 'nuchter, warm'], accent: GRO_ACCENT },
  Lieke: { voice: 'Leda', who: 'het zusje van Tessa, tien jaar, in een gele regenjas, brutaal en helder', pool: ['kind, helder', 'brutaal, nieuwsgierig'], accent: GRO_ACCENT },
  // Stemronde 28-11 (docs/verhaal/STEMRONDE-28-11.md): de sprekers van de nieuwe verhaallijn kregen een stem uit
  // scripts/stemkaarten.json (de zeven hoofdfiguren en hun kring). Wie geen blad heeft, kreeg een stem op papier
  // uit de rolbeschrijving in de bijbel. Niets is beluisterd door een mens. Groningse sprekers wachten op een
  // spreektekst (scripts/gronings_spoken.json) en staan in de controlelijst voor een kenner.
  'Sander Poelman': { voice: 'Puck', who: 'jonge Nederlandse verkoper van deelscooters, 27, snel, zelfverzekerd en vlot', pool: ['snel, zelfverzekerd', 'vlot, verkoperig', 'zelfverzekerd, vlot'], accent: 'spoken in standard Dutch, clear, without a regional accent' },
  'Hoofdagent Wolthuis': { voice: 'Kore', who: 'precieze Nederlandse hoofdagente van 54, plechtig en droog, citeert artikelnummers', pool: ['precies, plechtig', 'droog, ambtelijk', 'plechtig, droog'], accent: 'spoken in standard Dutch, clear, without a regional accent' },
  Annemarie: { voice: 'Despina', who: 'korte, zorgzame dispatcher van 45 over een telefoon of portofoon, zakelijk', pool: ['kort, zorgzaam', 'zakelijk, vriendelijk', 'zorgzaam, kortaf'], accent: 'spoken in standard Dutch, clear, without a regional accent' },
  'Jochem Luiken': { voice: 'Rasalgethi', who: 'strakke, vriendelijke stationschef van 49, zakelijk', pool: ['strak, vriendelijk', 'zakelijk, vriendelijk', 'strak, zakelijk'], accent: 'spoken in standard Dutch, clear, without a regional accent' },
  'Tante Aaltje': { voice: 'Achernar', who: 'Friese vrouw van 55, tante van Tammo, rustig, zorgzaam en administratief', pool: ['rustig, zorgzaam', 'zorgzaam, administratief', 'rustig, administratief'], accent: 'spoken in Dutch with a strong Frisian accent, short Frisian phrases said in Frisian (Frysk)' },
  Noor: { voice: 'Autonoe', who: 'jonge Nederlandse gidsstudente, enthousiast en vlot', pool: ['enthousiast, vlot', 'vrolijk, snel'], accent: 'spoken in standard Dutch, clear, without a regional accent' },
  'De loods': { voice: 'Achird', who: 'loods van Lauwersoog die over de marifoon praat, rustig en zakelijk', pool: ['rustig, door de marifoon', 'zakelijk, door de marifoon'], accent: 'spoken in standard Dutch, clear, without a regional accent' },
  'De notaris': { voice: 'Algenib', who: 'notaris in Warffum van rond de zestig, formeel en bedachtzaam', pool: ['formeel, bedachtzaam', 'zakelijk, vriendelijk'], accent: 'spoken in standard Dutch, clear, without a regional accent' },
  'Mevrouw De Vries-Jansen': { voice: 'Vindemiatrix', who: 'precieze Nederlandse scoute van De Stadjers, begin zestig, droog en zuinig met woorden', pool: ['droog, zuinig', 'precies, vriendelijk'], accent: 'spoken in standard Dutch, clear, without a regional accent' },
  'Hayo Prins': { voice: 'Algenib', who: 'Groningse stadsomroeper van 58, plechtig, luid en trots', pool: ['plechtig, luid', 'trots, plechtig', 'luid, trots'], accent: GRO_ACCENT },
  'Oom Hindrik': { voice: 'Enceladus', who: 'oude Groningse boer van 74, praat plat Gronings, stellig en serieus', pool: ['stellig, serieus', 'samenzweerderig, stellig'], accent: GRO_ACCENT },
  Dries: { voice: 'Sadaltager', who: 'gemoedelijke Groningse buschauffeur van 63, joviaal en kletsend', pool: ['gemoedelijk, joviaal', 'joviaal, kletsend'], accent: GRO_ACCENT },
  'Mevrouw Wassink': { voice: 'Erinome', who: 'opgewekte oude Groningse vrouw in de bus, kletserig', pool: ['opgewekt, kletserig', 'plagend, opgewekt'], accent: GRO_ACCENT },
  'Wiebe Hazenberg': { voice: 'Alnilam', who: 'Groningse rondvaartschipper van 58, boos, luid en tegeltjeswijs', pool: ['boos, luid', 'tegeltjeswijs, luid'], accent: GRO_ACCENT },
  Dina: { voice: 'Laomedeia', who: 'kalme, nuchtere Groningse sluiswachter van rond de veertig', pool: ['kalm, nuchter', 'nuchter, droog'], accent: GRO_ACCENT },
  'Gerlof Hamminga': { voice: 'Iapetus', who: 'oude Groningse ballonvaarder, rustig en bedachtzaam', pool: ['rustig, bedachtzaam', 'droog, vertellend'], accent: GRO_ACCENT },
  'Albert Teuben': { voice: 'Umbriel', who: 'Groningse voorzitter van een dorpsvoetbalclub, bestuurlijk en volhardend', pool: ['bestuurlijk, volhardend', 'droog, trots'], accent: GRO_ACCENT },
  'Eppo Rozema': { voice: 'Alnilam', who: 'oude Groningse voetbaltrainer van 68, geduldig, uitleggend en droog', pool: ['geduldig, uitleggend', 'droog, uitleggend'], accent: GRO_ACCENT },
  'Jaap Roorda': { voice: 'Zubenelgenubi', who: 'Groningse bakker van middelbare leeftijd, joviaal en stellig', pool: ['joviaal, stellig', 'stellig, warm'], accent: GRO_ACCENT },
  // gebied stad (#1383, 29-11): geen opnames, voorstel voor de stemronde
  'Koos Zijlema': { voice: 'Rasalgethi', who: 'Groningse visboer van 62 op de Vismarkt, breed, kortaf en droog; zegt niets en prijst alles', pool: ['droog, kortaf', 'droog, onverstoorbaar'], accent: GRO_ACCENT },
  'Hidde Stelling': { voice: 'Charon', who: 'lange rustige fietsenmaker van 58, filosofisch en geduldig', pool: ['rustig, filosofisch', 'geduldig, warm'], accent: 'spoken in standard Dutch, clear, without a regional accent' },
  'Floris Veltman': { voice: 'Schedar', who: 'student van 22, voorzitter van een borrelcommissie, plechtig en overdreven bestuurlijk', pool: ['plechtig, bestuurlijk', 'trots, bestuurlijk'], accent: 'spoken in standard Dutch, clear, without a regional accent' },
  'Mevrouw Boelens': { voice: 'Sulafat', who: 'conciërge van 66, klein en strak, streng maar rechtvaardig, spreekt in korte besluiten', pool: ['streng, beslist', 'droog, beslist'], accent: GRO_ACCENT },
  'Mevrouw Wiersma': { voice: 'Pulcherrima', who: 'oude buurvrouw van 81 met een vergrootglas, nauwkeurig en onverstoorbaar', pool: ['nauwkeurig, droog', 'onverstoorbaar, nuchter'], accent: GRO_ACCENT },
  Buurvrouw: { voice: 'Despina', who: 'buurvrouw die voor twintig kookt, hartelijk en kletserig', pool: ['hartelijk, kletserig', 'nuchter, gastvrij'], accent: GRO_ACCENT },
  // Stemronde 29-11: ontbrekende personages uit diepte-scenes en verhaal, stemmen toegewezen op basis van naam/rol
  'Ypie Boekema': { voice: 'Sadaltager', who: 'Groningse buurboer, gemoedelijk en praktisch', pool: ['gemoedelijk, praktisch', 'nuchter, vriendelijk'], accent: GRO_ACCENT },
  // #1373: de rangmomenten van de boer (farmrankscenes.js)
  Lutje: { voice: 'Puck', who: 'Lutje, vrolijke Groningse melkrijder die alles weet, kletserig', pool: ['kletserig, opgewekt', 'samenzweerderig, grinnikend'], accent: GRO_ACCENT },
  'Mevrouw Hofstra': { voice: 'Despina', who: 'mevrouw Hofstra, zakelijke inkoper van een coöperatie, correct en kortaf', pool: ['zakelijk, vriendelijk', 'streng, correct'] },
  'Jorrit Tilma': { voice: 'Fenrir', who: 'Jorrit Tilma, jonge zelfverzekerde loonwerker uit Oldambt met grote machines', pool: ['zelfverzekerd, brutaal', 'opschepperig, droog'] },
  'Boer Foppe': { voice: 'Charon', who: 'oude Groningse boer, nuchter en kortaf', pool: ['nuchter, kortaf', 'droog, gemoedelijk'], accent: GRO_ACCENT },
  Eelko: { voice: 'Puck', who: 'jonge Groningse man', pool: ['vriendelijk, opgewekt', 'joviaal'], accent: GRO_ACCENT },
  Mintje: { voice: 'Leda', who: 'Groningse vrouw, hartelijk', pool: ['hartelijk, warm', 'vriendelijk'], accent: GRO_ACCENT },
  Marten: { voice: 'Umbriel', who: 'Groningse man, droog en nuchter', pool: ['droog, nuchter', 'zakelijk'], accent: GRO_ACCENT },
  Harmke: { voice: 'Vindemiatrix', who: 'Groningse vrouw op leeftijd, zacht en nuchter', pool: ['zacht, nuchter', 'warm'], accent: GRO_ACCENT },
  Jantina: { voice: 'Laomedeia', who: 'Groningse vrouw, kordaat', pool: ['kordaat, vriendelijk', 'zakelijk'], accent: GRO_ACCENT },
  Jurrien: { voice: 'Rasalgethi', who: 'Groningse man, rustig', pool: ['rustig, bedachtzaam', 'droog'], accent: GRO_ACCENT },
  Gea: { voice: 'Autonoe', who: 'Groningse vrouw, nuchter en droog', pool: ['nuchter, droog', 'bedachtzaam'], accent: GRO_ACCENT },
  'De bewaker': { voice: 'Alnilam', who: 'bewaker, streng en zakelijk', pool: ['streng, zakelijk', 'kortaf'], accent: GRO_ACCENT },
  Hettie: { voice: 'Erinome', who: 'Groningse vrouw, opgewekt en kletserig', pool: ['opgewekt, kletserig', 'vrolijk'], accent: GRO_ACCENT },
  Bram: { voice: 'Iapetus', who: 'oude Groningse man, bedachtzaam', pool: ['bedachtzaam, rustig', 'droog'], accent: GRO_ACCENT },
  Jikke: { voice: 'Erinome', who: 'oudere vrouw uit het Westerkwartier, kordaat en droog', pool: ['kordaat, droog', 'nuchter'], accent: GRO_ACCENT },
  Hielke: { voice: 'Iapetus', who: 'joviale schipper en bakker uit het Westerkwartier', pool: ['joviaal, trots', 'gemoedelijk'], accent: GRO_ACCENT },
  Hennie: { voice: 'Enceladus', who: 'oude dorpsdichter uit het Westerkwartier, zacht en peinzend', pool: ['zacht, peinzend', 'droog'], accent: GRO_ACCENT },
  // zijbogen per gebied (19-12, #1381 #1382): voorstel, nog niet ingesproken
  Aukje: { voice: 'Zephyr', who: 'jutter van de Waddenkust, droog en geduldig', pool: ['droog, geduldig', 'met een knipoog'], accent: GRO_ACCENT },
  Okke: { voice: 'Achird', who: 'oudere man die het donker telt aan het Lauwersmeer, zacht en traag', pool: ['zacht, traag', 'vreemd, vriendelijk'], accent: GRO_ACCENT },
  Reinder: { voice: 'Umbriel', who: 'gezellige, stipte man van de rijdende winkel op het Hogeland', pool: ['gezellig, stipt', 'bescheiden'], accent: GRO_ACCENT },
  Annechien: { voice: 'Despina', who: 'nuchtere, warme aardappelteler uit de Veenkoloniën', pool: ['nuchter, warm', 'trots'], accent: GRO_ACCENT },
  // gebied 2 (19-12, #1383, #1384): nog niet opgenomen, zie docs/verhaal/TTS-NIEUW-19-12-gebied2.md
  Wietske: { voice: 'Kore', who: 'statige oudere vrouw uit Haren, beschaafd en droog', pool: ['statig, beschaafd', 'droog, met een glimlach'], accent: GRO_ACCENT },
  Gosse: { voice: 'Achird', who: 'plechtige man uit het Westerkwartier die prins is van het zomercarnaval, speels en warm', pool: ['plechtig, speels', 'droog, warm'], accent: GRO_ACCENT },
  Ria: { voice: 'Zephyr', who: 'vlotte oudere Stadjer die een straatkrant maakt, nieuwsgierig en warm', pool: ['vlot, nieuwsgierig', 'warm, wetend'], accent: GRO_ACCENT },
  Sieger: { voice: 'Algieba', who: 'rustige beiaardier uit de Stad, met een knipoog', pool: ['rustig, geheimzinnig', 'gul, met een knipoog'], accent: GRO_ACCENT },
  Sipke: { voice: 'Zubenelgenubi', who: 'Groningse man, joviaal', pool: ['joviaal, hartelijk', 'gemoedelijk'], accent: GRO_ACCENT },
  // Aliases voor bestaande personages (zonder prefix)
  Menno: { voice: 'Rasalgethi', who: 'oude Groningse koster in Loppersum, praat plat Gronings', pool: ['nors maar goedmoedig'], accent: GRO_ACCENT },
  Egbert: { voice: 'Sadachbia', who: 'oude Groningse koster in Bedum, praat Gronings', pool: ['droog, trots'], accent: GRO_ACCENT },
  'Joost Ensing': { voice: 'Puck', who: 'jonge Groningse man', pool: ['enthousiast'], accent: GRO_ACCENT },
  'Wijkagent Bolhuis': { voice: 'Alnilam', who: 'Groningse wijkagent', pool: ['zakelijk'], accent: GRO_ACCENT },
};
const MALE = ['Charon', 'Puck', 'Iapetus', 'Umbriel', 'Alnilam', 'Rasalgethi', 'Enceladus', 'Schedar', 'Sadaltager', 'Zubenelgenubi'];
const FEMALE = ['Aoede', 'Leda', 'Autonoe', 'Despina', 'Erinome', 'Laomedeia', 'Pulcherrima', 'Vindemiatrix', 'Sulafat', 'Achernar'];
const WHO = { man: 'Groningse man', vrouw: 'Groningse vrouw', agent: ['Groningse agent', 'Groningse agente'], marktkoopman: ['Groningse marktkoopman', 'Groningse marktkoopvrouw'], student: ['Groningse student', 'Groningse studente'], snackbarkok: ['Groningse snackbarkok', 'Groningse snackbarkok, vrouw'] };

const hash = (s) => crypto.createHash('sha1').update(s).digest('hex');
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const pick = (list, key) => (Array.isArray(list) ? list[parseInt(hash(key).slice(0, 8), 16) % list.length] : list);

function mood(speaker, text, key) {
  const c = CAST[speaker.replace(/ \(.*\)$/, '')];
  if (text.startsWith('…')) return 'aarzelend, zacht';
  if (/\?$/.test(text)) return speaker === 'Tammo' ? 'verbaasd, vragend' : speaker === 'Anita' ? 'ongelovig, vragend' : 'vragend, nieuwsgierig';
  if (/!$/.test(text) && speaker !== NARRATOR) return speaker === 'Tammo' ? 'opgeschrikt, feller dan normaal' : 'opgewonden, luid';
  return pick(c.pool, key);
}

function makeJob(e, sp, out, file) {
  const key = `${sp}|${e.text}`;
  let job;
  if (sp === BUBBLE.m || sp === BUBBLE.f) {
    const f = sp === BUBBLE.f;
    const who = e.cast.who ? WHO[e.cast.who][f ? 1 : 0] : f ? WHO.vrouw : WHO.man;
    // a bubble a main character says (story steps): their own voice
    const as = e.cast.as && CAST[e.cast.as];
    const pe = e.cast.persona;
    job = pe ? { voice: pe.voice, who: pe.who, tag: pick(e.cast.tag, key), accent: pe.accent } : as ? { voice: as.voice, who: as.who, tag: mood(e.cast.as, e.text, key), accent: as.accent } : { voice: pick(f ? FEMALE : MALE, key), who: isGronings(e.text) ? `${who}, spreekt Gronings dialect` : who, tag: pick(e.cast.tag, key) };
  } else {
    // "Tammo (gids)": the same voice as Tammo
    const c = CAST[sp] || CAST[sp.replace(/ \(.*\)$/, '')];
    if (!c) throw new Error(`no cast for ${sp}`);
    job = { voice: c.voice, who: c.who, tag: pick(e.cast.tag, key) || mood(sp, e.text, key), accent: c.accent };
  }
  const dir = sp.startsWith('~') ? `bubbles/${sp === BUBBLE.f ? 'f' : 'm'}` : slug(sp);
  const accent = job.accent || (isGronings(e.text) ? GRO_ACCENT : ACCENT);
  delete job.accent;
  // Frisian characters and foreign tourists keep their own language (lang 'own'); everyone else speaks Gronings
  const lang = /Gronings/.test(accent) ? TTS_LANG : 'own';
  return { key, speaker: sp, text: e.text, area: e.area, out, lang, say: e.cast.speak || e.text, file: file || `${dir}/${slug(e.text).slice(0, 32)}_${hash(key).slice(0, 8)}.mp3`, ...job, style: styleOf(job.who, job.tag, accent) };
}

// how each recording in a voicelines folder was made (gemini_tts.py writes it)
const logs = {};
const ttsLog = (name) => {
  const p = path.join(REPO, 'game', 'audio', 'voicelines', name, 'tts.json');
  return (logs[name] ??= fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {});
};

// the manifest that plays a speaker's recording of this line, its entry and log
function recording(e, sp) {
  const k = `${sp}|${e.text}`;
  for (const m of [e.manifest, e.fallback]) if (m && manifest(m)[k]) return { out: m, entry: manifest(m)[k], log: ttsLog(m)[k] };
  return null;
}

const jobs = [];
const seen = new Set();
const push = (j) => { if (!seen.has(j.out + '|' + j.key)) { seen.add(j.out + '|' + j.key); jobs.push(j); } };
// Eén bubbletekst kan in twee contexten voorkomen (toeriste op de rondvaartboot én klant in de
// bus) terwijl het manifest maar één opname per "~f|<tekst>" heeft. De Nederlandse opname dekt
// beide; zonder deze uitzondering zou de generator hem heen en weer naar Gronings en terug zetten (#924).
const SHARED_BUBBLE = new Set(['~f|Mijn koffie!']);

// --- the new story (game/storydata/script.json): a line without a recording is `textOnly` and is
// shown as text only (#326). voice_coverage checks these apart from collect(); a recording goes
// into the lines manifest and the next build_story_data run clears `textOnly` (#462). An already
// recorded line only comes back as a job when its clip is gone, was never logged, or was made with a
// model we no longer accept (`current()` in gemini_tts.py skips the rest), so a bad take stays
// redoable: delete its mp3, run this list. A line is skipped, and counted, when its speaker has no
// voice yet or its Gronings spoken text is missing: recording it in Dutch instead would be worse
// than waiting.
const scriptFile = path.join(REPO, 'game', 'storydata', 'script.json');
const groFile = path.join(REPO, 'scripts', 'gronings_spoken.json');
const REC = ['story', 'lines', 'banter']; // the manifests the game plays a story line from
const waiting = { gronings: [], cast: [] };
const wacht = []; // #735: the same lines with their scene and reason, for the definitive recording list
// the clip of a recorded line, and whether it is still there, current, and in the right language
const recorded = (key) => {
  for (const m of REC) {
    const entry = manifest(m)[key];
    if (!entry) continue;
    const file = path.join(REPO, 'game', 'audio', 'voicelines', m, entry.src);
    const log = ttsLog(m)[key];
    const fresh = fs.existsSync(file) && TTS_MODELS.includes(log?.model);
    return { out: m, src: entry.src, fresh, lang: log?.lang };
  }
  return null;
};
if (fs.existsSync(scriptFile)) {
  const spoken = fs.existsSync(groFile) ? JSON.parse(fs.readFileSync(groFile, 'utf8')) : {};
  for (const sc of JSON.parse(fs.readFileSync(scriptFile, 'utf8')).scenes) {
    for (const l of sc.lines) {
      if (!l.key) continue; // the silent app messages have no key
      const sp = l.voice || l.speaker;
      const key = `${sp}|${l.text}`;
      const c = CAST[sp];
      const accent = c?.accent || (isGronings(l.text) ? GRO_ACCENT : ACCENT);
      const lang = langOf(accent);
      const have = l.textOnly ? null : recorded(key);
      // a take in the other language is wrong even when its model is current: Tessa's old
      // Gronings takes stayed "current" and kept playing (#924). Without a Gronings spoken text the job is
      // voiced in standard Dutch (the fallback below), so a take in that language ('own', logged 'nl' by older
      // runs) is the best there is: it is not a re-recording until the spoken text exists (#1388)
      const fallback = lang === TTS_LANG && !(l.text in spoken);
      const wantLang = fallback ? 'own' : lang;
      if (have?.fresh && (have.lang === wantLang || (fallback && have.lang === 'nl'))) continue;
      if (!c) { waiting.cast.push(`${sp} (${l.text})`); wacht.push({ reason: 'stemkeuze', speaker: sp, text: l.text, scene: sc.id }); continue; }
      // Dialect fallback (29-11): when Gronings spoken text is missing, create job with standard Dutch (lang='own')
      // marked for later re-recording with proper Gronings. gemini_tts.py will mark it as dialect-nog-te-doen.
      let useLang = lang;
      if (lang === TTS_LANG && !(l.text in spoken)) {
        waiting.gronings.push(`${sp}: ${l.text}`);
        wacht.push({ reason: 'spreektekst', speaker: sp, text: l.text, scene: sc.id });
        useLang = 'own'; // Use standard Dutch as fallback
      }
      const tag = mood(sp, l.text, key);
      push({
        key, speaker: sp, text: l.text, area: sc.id, out: have?.out || 'lines', lang: useLang,
        voice: c.voice, who: c.who, tag, style: styleOf(c.who, tag, accent),
        file: have?.src || `${slug(sp)}/${slug(l.text).slice(0, 32)}_${hash(key).slice(0, 8)}.mp3`,
      });
    }
  }
}
for (const e of collect()) {
  if (e.manifest === 'npc') continue;
  if (!isVoiced(e)) for (const sp of missingKeys(e)) push(makeJob(e, sp, e.manifest === 'sms' || e.manifest === 'hints' ? e.manifest : 'lines'));
  for (const sp of e.speakers) {
    const r = recording(e, sp);
    if (r && r.out !== 'jobs') {
      const j = makeJob(e, sp, r.out, r.entry.src);
      if (SHARED_BUBBLE.has(j.key)) continue;
      // re-record a take that was made in the other language too (Tessa's Gronings takes, #924)
      if (!TTS_MODELS.includes(r.log?.model) || r.log?.lang !== j.lang) push(j);
    }
  }
}
fs.writeFileSync(path.join(REPO, 'scripts', 'tts_lines.json'), JSON.stringify(jobs, null, 1));
fs.writeFileSync(path.join(REPO, 'scripts', 'tts_waiting.json'), JSON.stringify(wacht, null, 1)); // #735
const redo = jobs.filter((j) => manifest(j.out)[j.key]).length;
console.log(jobs.length, 'jobs', `(${redo} re-recordings)`, jobs.reduce((a, j) => a + j.text.length, 0), 'chars');
// what cannot be recorded yet, and why (docs/verhaal/nieuw/07-TTS-RAMING.md §5)
if (waiting.cast.length) {
  const who = [...new Set(waiting.cast.map((w) => w.replace(/ \(.*/, '')))];
  console.log(`${waiting.cast.length} verhaalregels wachten op een stemkeuze (CAST):`, who.join(', '));
}
if (waiting.gronings.length) console.log(`${waiting.gronings.length} verhaalregels wachten op een Groningse spreektekst (scripts/gronings_spoken.json)`);