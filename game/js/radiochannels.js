// De radiozenders (21-11, ADR 0046), in de code "channels": wie draait wat, wanneer een zender er is en wat hij nooit twee keer kort na
// elkaar draait. ("station" is al de naam van een pool in musicpick.js en van G-Music zelf; een zender is hier een channel.)
// Puur en node-veilig (geen DOM, geen opslag, geen audio): audio/radio.js speelt de nummers, radio.js (de glue) bewaart de keuze,
// pausemenu.js toont de lijst en scripts/radiochannels_test.mjs loopt alles in node.
//
// Een zender is data: een naam, een DJ, een ident (een korte tekstjingle, gesproken met de zachte mompelstem; geen nieuwe opname),
// een pool nummers uit game/audio/gmusic/manifest.json en een programma (hoe vaak er gepraat wordt, waarover). De pool komt uit het
// manifest zelf: `manifest` pakt wat het manifest bij die zender zet (stations), `styles` pakt nummers op hun stijl (STYLES hieronder:
// de stijl staat bij de bestandsnaam, het manifest en de bestanden blijven zoals ze zijn). Een zender met minder dan `minPool` nummers
// is er niet: status 'closed' (30-11: geen Binnenkort-zender; hij staat nergens in de lijst en is niet te kiezen), nooit in de rotatie. Een geheime zender is er pas als de speler hem heeft
// gevonden (`unlock`): status 'hidden'. Alles is verzonnen: geen echte zenders, merken of personen.
import { programmeAt, MIN_POOL } from './musicpick.js';
import { FOOTBALL_AVAILABLE } from './footballmusic.js';

// Stijl per nummer (bestandsnaam zonder .mp3). Bron: de stijlprompts in docs/verhaal/MUZIEK-LYRICS-21-11.md en docs/MUZIEK.md, de
// act en de titel. Een nummer mag meer stijlen hebben; een nieuw nummer zonder regel hier hoort alleen bij G-Music.
// 'rustig' (22-11, #988): de zachtste ballads zonder spookgeluid, de pool van Nachtjazz Radio. Er zijn nog geen echte jazz- of
// klassieke nummers: zodra die er zijn, krijgt die zender een eigen stijl 'jazz' en deze tag verdwijnt.
export const STYLES = {
  Onder_de_Martinitoren: ['hiphop'],
  Hart_van_Beton: ['hiphop'],
  Ivoren_Toren_in_Helpman: ['hiphop'],
  Staal_op_staal: ['hiphop'],
  Vismarkt_Sprint: ['hiphop'],
  Trouw_aan_het_blok: ['hiphop'],
  Perfectie_kent_geen_grens: ['hiphop'],
  Goudgeld_op_de_oprit: ['hiphop'],
  Kapsalon_Kees_en_de_Vismarkt: ['hiphop'],
  Geen_stoplicht_houdt_ons_tegen: ['dance'],
  Rood_Licht_Is_Een_Mening: ['dance'],
  Hatchback_op_de_Ring: ['pop'],
  Zomerse_droom_in_de_Stad: ['pop'],
  Fietsend_door_de_Ochtend: ['pop'],
  Zonlicht_in_het_Noorderplantsoen: ['pop'],
  Zunne_op_de_Ring: ['pop'],
  Staal_en_suiker: ['volks'],
  Wie_stoan_nait_stil: ['volks'],
  Trots_op_mien_grond: ['volks'],
  Zilverweide_Groen: ['volks'],
  Zomeravond_in_Dalsum: ['volks'],
  Op_de_Fietse_noar_Klompenoord: ['volks'],
  Zon_en_tractor_goud: ['volks'],
  Langs_het_Grunneger_Land: ['volks'],
  Klompendans_bij_de_Sloot: ['volks'],
  Grunn_is_nooit_klaar: ['volks'],
  Kroket_in_de_zon: ['dance'],
  Net_te_dichtbij: ['ballad'],
  Laagwater_om_middernacht: ['ballad', 'kust'],
  Zon_op_de_gracht: ['hiphop'],
  Brugwachter_Wacht_Niet: ['pop', 'volks'],
  Naar_Boven_Nooit_Naar_Beneden: ['pop'],
  Zunneschien_op_t_wad: ['volks', 'kust'],
  Letste_bus_noar_nargens: ['ballad', 'volks', 'rustig'],
  Suikerbuiken_in_de_nacht: ['ballad', 'rustig'],
  Oosterpark_is_m_n_droom: ['ballad', 'rustig'],
  Kleur_in_de_Wind: ['ballad', 'rustig'],
  Goud_in_de_Nacht: ['ballad', 'rustig'],
  Zilverglans_op_het_Asfalt: ['ballad', 'rustig'],
  De_Geest_Van_Oosterpark: ['ballad', 'spook'],
  Koplampen_in_de_Mist: ['ballad', 'spook'],
  Kasseien_bij_Middernacht: ['ballad', 'spook'],
  Schaduwen_bij_de_steiger: ['ballad', 'spook'],
  De_Zwaan_sluut: ['ballad', 'spook'],
  Hooge_Lucht: ['ballad', 'spook', 'kust'],
  // metal (22-11, Veenvuur FM; docs/MUZIEK-METAL-22-11.md): alleen op de eigen zender, het manifest zet ze op station 'veenvuur'
  Veenbrand: ['metal'],
  Vlucht_over_de_Hereweg: ['metal'],
  Ridder_zonder_benzine: ['metal'],
  Zwarte_bus_naar_nergens: ['metal'],
  Bruggen_van_turf_en_wind: ['metal'],
  De_horizon_trekt_zijn_jas_aan: ['metal'],
  // Flow Music (30-11, docs/MUZIEK-FLOW-30-11.md): feest en happy hardcore voor Tokkie Beats, deep house voor Nachtjazz Radio en Nachtstreek,
  // polka voor Wierde Radio, thrash voor Veenvuur FM
  Eierbal_Express: ['dance'],
  Er_Gaat_Niks_Boven_Feestversie: ['dance'],
  Tegenwind: ['rustig', 'ballad'],
  Tegenwind_Tweede_Versie: ['rustig', 'ballad'],
  Hete_Eierbal_Polka: ['volks'],
  Hete_Eierbal_Polka_Tweede_Versie: ['volks'],
  Groninger_Storm: ['metal'],
  Groninger_Storm_Tweede_Versie: ['metal'],
  // kustpop voor Radio Noordkust (30-11), met zang. De vier Moi Grunn-takes staan niet op de radio: Moi Grunn is de themesong (eigenaar, 11-12).
  Moi_op_de_dijk: ['kust'],
  Windkracht_zeven: ['kust'],
  Slik_en_zonnebril: ['kust'],
  Zomer_op_het_wad: ['kust'],
};

// De zenders. `schedule`: volgt het dagprogramma van G-Music (musicpick.js PROGRAMMES); anders heeft de zender één eigen `programme`.
// `talk`: de praatsoorten in volgorde (radio.js segment); 'dj' is een regel van de eigen DJ uit `lines`, de rest zijn de bestaande
// praatjes. `minMinutes` is de minutenregel van de anti-herhaling (zie recentIds); het geheugen van N nummers zit in pickTrack.
export const CHANNELS = [
  {
    id: 'gmusic', name: 'G-Music', dj: 'Geesje', frequency: '98,3', sub: 'De hits van Grunn, met nieuws en verkeer',
    ident: 'G-Music, de soundtrack van Grunn.', schedule: true,
    pool: { manifest: 'gmusic' }, minPool: MIN_POOL, minMinutes: 12,
  },
  {
    id: 'nachtstreek', name: 'Nachtstreek', dj: 'Rikus', frequency: '101,6', sub: 'Rustige streekmuziek, ook overdag een avond',
    ident: 'Rikus draait door: Nachtstreek, zachtjes aan.',
    pool: { styles: ['ballad'] }, minPool: MIN_POOL, minMinutes: 15,
    programme: { id: 'nachtzender', every: 2, jingles: false, talk: ['rikus', 'rikus', 'clip'], music: 'nachtstreek' },
  },
  {
    id: 'nachtjazz', name: 'Nachtjazz Radio', dj: 'Meneer Fluweel', frequency: '99,4', sub: 'Zachte avondmuziek, tot de ochtend',
    ident: 'Nachtjazz Radio: fluweel op de weg, het licht laag.',
    pool: { styles: ['rustig'] }, minPool: MIN_POOL, minMinutes: 15,
    programme: { id: 'nachtjazz', every: 3, jingles: false, talk: ['dj', 'weather', 'dj'], music: 'nachtstreek' },
    // De pool is de zachtste ballads van Nachtstreek: een echte jazz- of klassieke zender komt zodra er nummers voor zijn (docs/RADIOZENDERS-21-11.md).
    lines: [
      'Dit is Nachtjazz Radio. Meneer Fluweel, de lamp laag, het raam op een kier.',
      'Een rustige plaat voor wie nergens heen hoeft. Of juist wel, maar zonder haast.',
      'De stad slaapt half. Wij draaien zachtjes door, zodat niemand wakker wordt.',
      'Een groet aan de chauffeur met de rustige hand. Het blijft zomer, ook om middernacht.',
      'Nog een plaat, niet te hard en niet te snel. Zo zijn wij hier.',
      'De straatlantaarns geven het licht door aan de maan. Wij geven de muziek door aan jou.',
      'Wie nu nog wakker is, heeft vast een goede reden. Of een goede plaat. Dat treft.',
      'Een zachte groet aan de nachtploeg, de bakker en de brugwachter. Niemand let op ze, wij wel.',
      'Het is warm, de ramen staan open en ergens speelt een saxofoon. Dat zijn wij.',
      'Meneer Fluweel, nog steeds. De koffie is koud, de plaat is warm.',
      'Even niets zeggen is ook muziek. Daarom nu een plaat zonder woorden.',
      'Rijd rustig naar huis. De stad loopt niet weg, zelfs niet om middernacht.',
    ],
  },
  {
    id: 'wierde', name: 'Wierde Radio', dj: 'Boer Harm', frequency: '93,1', sub: 'Streekmuziek vanaf de terp',
    ident: 'Wierde Radio: de terp op, het volume omhoog.',
    pool: { styles: ['volks'] }, minPool: MIN_POOL, minMinutes: 15,
    programme: { id: 'wierde', every: 3, jingles: false, talk: ['dj', 'weather', 'dj', 'cows', 'clip'], music: 'gmusic' },
    lines: [
      'Dit is Wierde Radio, vanaf de terp. Boer Harm achter de knoppen, de laarzen nog aan.',
      'De koeien staan droog, de zon staat hoog. Beter wordt het niet, dus zet de ramen open.',
      'Een groet aan iedereen op het erf. De koffie staat klaar, de trekker staat te wachten.',
      'Wie nu een dijk op rijdt, zwaait terug naar het vee. Dat is hier de wet.',
      'Nog een plaat, dan gaan we naar de weerpraat. Het blijft zomer, hoor.',
      'Een groet aan de melkrijder. Hij is er al sinds vijf uur en hij heeft nog niets gehoord. Nu wel.',
      'De hooiberg staat op zijn plek en de hond ligt in de schaduw. Het leven is goed op de terp.',
      'Wie vandaag de sloot moet maaien, kan beter eerst even luisteren. De sloot loopt niet weg.',
      'Boer Harm hier. Wie dit hoort op de trekker: stuur niet te wild, het gras is nog nat.',
      'Een plaat voor de veiling, de kantine en de oude tractor die nog steeds start. Soms.',
      'De wolken zijn mooi vandaag, maar ze doen niets. Wij wel: nog een plaat.',
      'Op de wierde is het stil, op de radio ook zo meteen. Eerst nog een nummer.',
    ],
  },
  {
    id: 'tokkie', name: 'Tokkie Beats', dj: 'DJ Bonkie', frequency: '96,8', sub: 'Harde beats voor op de step',
    ident: 'Tokkie Beats! Bas erop, bonk, bonk.',
    pool: { styles: ['hiphop', 'dance'] }, minPool: MIN_POOL, minMinutes: 15,
    programme: { id: 'tokkie', every: 3, jingles: false, talk: ['dj', 'clip', 'dj'], music: 'gmusic' },
    lines: [
      'Tokkie Beats, DJ Bonkie achter de draaitafel. De bas staat al te trillen.',
      'Een groet aan iedereen met een opgevoerde step. Niet harder dan de wet toestaat, hè.',
      'Volume omhoog, raampjes open. Het is zomer en de beat is van ons.',
      'Dit is een plaat voor de fatbike. Hou je stuur vast, hou je pet op.',
      'Bonk, bonk. Dat is de bas van de volgende plaat. Of jouw hart. Moeilijk te horen.',
      'DJ Bonkie, de man met de hoofdtelefoon om zijn nek en de zomer in zijn hoofd.',
      'Een groet aan de jongens op de stoep met de boxen. Wij zijn harder. Een beetje.',
      'Wie nu stilstaat voor het stoplicht: trap die bas maar even mee.',
      'De zon is hoog, de beat is laag. Zo hoort het.',
      'Een plaat voor de scooterclub en iedereen die te vroeg is voor de afspraak.',
      'Niet te hard, hè. Of wel. Maar dan wel met het raam dicht bij de politie.',
      'Dit was Tokkie Beats. Nog even doorbonken, de stad wacht niet.',
    ],
  },
  {
    id: 'ruis', name: 'Ruisradio 108,7', dj: 'Meneer Ruis', frequency: '108,7', sub: 'Een zender die er niet hoort te zijn',
    ident: 'Krrr… dit is geen zender. Toch luister je.',
    pool: { styles: ['spook'] }, minPool: MIN_POOL, minMinutes: 20,
    programme: { id: 'ruis', every: 2, jingles: false, talk: ['dj', 'dj', 'clip'], music: 'nachtstreek' },
    // pas te vinden na het geheimpje van de lichtjes boven Stad (geheimen.js, 'ufo')
    unlock: { secret: 'ufo', hint: 'Soms zoemt er iets in de ruis, als de lucht boven Stad vreemd is.' },
    lines: [
      'Krrr… u luistert naar niemand in het bijzonder. Blijf vooral hangen.',
      'Dit is Meneer Ruis. Ik ben er niet. De volgende plaat ook niet.',
      'Een groet aan wie dit hoort. Geen zorgen: niemand heeft het over u gehad.',
      'De frequentie schuift. Ik schuif mee. Het is nog steeds zomer.',
      'Krrr… wie dit hoort, hoort iets wat er niet is. Blijf luisteren, het wordt vanzelf duidelijk.',
      'Meneer Ruis, zonder studio en zonder adres. De plaat komt uit de lucht gevallen.',
      'Een groet aan het licht boven de stad. Wij weten wat je bent. Of juist niet.',
      'Het is zomer, het is nacht en de ruis klinkt als een oude vriend.',
      'Draai niet aan de knop. Of wel. Het maakt mij niets uit, ik ben er toch niet.',
      'Een plaat voor wie de sterren telt en er altijd één te veel vindt.',
      'Bijna middernacht, zeggen mijn klokken. Mijn klokken liegen graag.',
      'Dit was Meneer Ruis. Of niet. Het blijft onze kleine afspraak.',
    ],
  },
  {
    id: 'noordkust', name: 'Radio Noordkust', dj: 'Wadwind Wil', frequency: '104,2', sub: 'Kustpop en wadwind',
    ident: 'Radio Noordkust: zand tussen de tenen.',
    pool: { styles: ['kust'] }, minPool: MIN_POOL, minMinutes: 15,
    programme: { id: 'noordkust', every: 3, jingles: false, talk: ['dj', 'weather'], music: 'gmusic' },
    lines: [
      'Radio Noordkust, met de wind mee. Wadwind Wil achter de knoppen.',
      'Zand tussen de tenen en de dijk in zicht. Zet de ramen open, het is zomer aan de kust.',
      'Een groet aan de vissers bij Zoutkamp. Ze zijn er al uren en de vis denkt er het zijne van.',
      'Eb en vloed doen hun werk, wij het onze: een plaat bij het wad.',
      'De zeehonden op de zandbank luisteren mee. Ze zeggen niets, maar ze knikken wel.',
      'Wadwind Wil hier, met zout op de lippen en de dijk in de rug.',
      'Een plaat voor wie nu over de Lauwersmeerdijk rijdt en de zon in de ogen heeft.',
      'De wind komt van zee en neemt de radio even mee. Houd je pet vast.',
      'Een groet aan de kitesurfers: de wind staat goed, de dijk staat nog beter.',
      'Op het wad wacht niemand. Wij ook niet: nog een plaat.',
      'Een garnalenkroket aan de haven en een plaat op de radio. Meer heb je niet nodig.',
      'Radio Noordkust. Het water gaat weg, de muziek blijft.',
    ],
  },
  {
    id: 'veenvuur', name: 'Veenvuur FM', dj: 'Zware Dieuwke', frequency: '106,6', sub: 'Harde gitaren van de veenkolonie',
    ident: 'Veenvuur FM: harder dan de wind over de Wadden.',
    // het zendergezicht (22-11): icoon (betekenisnaam uit iconmap.js) en kleur voor de lijst en de chip bij de snelheidsmeter
    face: { icon: 'doodshoofd', color: 'var(--ds-c-rood)' },
    pool: { styles: ['metal'] }, minPool: MIN_POOL, minMinutes: 15,
    programme: { id: 'veenvuur', every: 3, jingles: false, talk: ['dj', 'clip', 'dj'], music: 'gmusic' },
    // Met minder dan zes metalnummers bestaat de zender niet (status 'closed', docs/MUZIEK-METAL-22-11.md).
    lines: [
      'Veenvuur FM. Zware Dieuwke achter de knoppen, de zomer op tien en de bas op elf.',
      'Een groet aan de vrachtwagen op de dijk. Ja, we hoorden je al. Het hele Hogeland hoorde je al.',
      'Dit is de zwaarste plaat van de provincie. De koeien keken even op en aten daarna gewoon door.',
      'Zwart shirt in de zon? Dat heet hier gewoon zomermode. Zet de ramen open.',
      'Een nachtrit en een volle tank. Veenvuur houdt je wakker, de koffie doet de rest.',
      'Nog een plaat met meer gitaren dan de provincie aankan. Zet je pet vast.',
      'Veenvuur. Het brandt niet, het klinkt zo.',
      '106,6, waar de klei trilt.',
      'Een groet aan de monteurs in de loods. Jullie hoorden dit al door de muur heen.',
      'Zware Dieuwke hier. Gitaar op elf, koffie op twaalf en de tractor staat op stil.',
      'Nog een plaat voor de veenkolonie. De aardappelen trillen mee, de kikkers ook.',
      'Wie nu op de dijk staat te headbangen: pas op voor het riet, het slaat terug.',
    ],
  },
  {
    // Stadion FM (#1496): de voetbalmuziek als zender. Geen nummers uit het G-Music-manifest: de lus en de wedstrijdfasen komen uit
    // game/audio/voetbal/ (footballmusic.js, de scenario-laag), en de radio schakelt er bij een wedstrijd vanzelf naartoe (footballradio.js).
    id: 'stadion', name: 'Stadion FM', dj: 'Kapitein Koen', frequency: '88,8', sub: 'Muziek rond opkomst en aftrap',
    ident: 'Stadion FM: de aftrap is altijd nu.',
    scenario: true, face: { icon: 'plaats', color: 'var(--ds-c-groen-tx)' },
    pool: { scenario: 'voetbal' }, minPool: 1, minMinutes: 0,
    programme: { id: 'stadion', every: 99, jingles: false, talk: ['dj'], music: 'gmusic' },
    lines: [
      'Stadion FM. Kapitein Koen op de zijlijn, het gras net gemaaid.',
      'Een groet aan elke dorpsclub met een kantine en een kapotte krijtwagen.',
      'Stadion FM, de aftrap is altijd nu. Kapitein Koen met de fluit al tussen de tanden.',
      'Een groet aan de grensrechter die elke buitenspelfout nog onthoudt. Wij ook.',
      'De bal is rond, het gras is warm en de kantine heeft nog frikandellen. Alles is goed.',
      'Een plaat voor de supporter die zijn sjaal ook in juli draagt. Respect.',
      'Wie nu naar de wedstrijd rijdt: vergeet de parkeerplek niet, en je zin in een goed gezang.',
      'Het vak is leeg, de zon is hoog en de scheids moet nog even op zoek naar zijn fluitje.',
      'Een groet aan de keeper. Jij staat er alleen voor en wij kijken mee.',
      'De wedstrijd gaat zo beginnen. Of net niet. Dat horen we dan wel.',
      'De trainer roept, de spelers luisteren half en het publiek zingt volledig. Zo hoort het.',
      'Stadion FM: elke plaat is een aanloop, elke aftrap is een belofte.',
    ],
  },
];

export const channelById = (id) => CHANNELS.find((c) => c.id === id) || null;
export const DEFAULT_CHANNEL = 'gmusic';

// De nummers van een zender uit de manifestlijst (genormaliseerde tracks, musicpick.js normalizeTrack): wat het manifest bij de zender
// zet, plus wat de stijl erbij haalt. Geen leningen: een te kleine pool wordt 'closed' en niet aangevuld.
export function channelTracks(channel, tracks) {
  const p = (channel && channel.pool) || {};
  return tracks.filter((t) => (p.manifest && t.stations.includes(p.manifest)) || (p.styles && (STYLES[t.id] || []).some((s) => p.styles.includes(s))));
}

// Staat een geheime zender open? `found`: de geheimpjes van de speler (een Set of een lijst), `dev` opent alles.
export function isUnlocked(channel, { found = [], dev = false } = {}) {
  if (!channel || !channel.unlock || dev) return true;
  const set = found instanceof Set ? found : new Set(found);
  return set.has(channel.unlock.secret);
}

// De stand van elke zender: 'open' (te kiezen), 'closed' (te weinig nummers: er is geen zender, nergens te zien of te kiezen),
// 'hidden' (geheim en nog niet gevonden: staat nergens in de lijst). `tracks`: de genormaliseerde manifestnummers.
export function channelStatus(tracks, ctx = {}) {
  return CHANNELS.map((c) => {
    const n = c.scenario ? FOOTBALL_AVAILABLE.length : channelTracks(c, tracks).length;   // een scenariozender (Stadion FM) telt zijn eigen bestanden
    const status = !isUnlocked(c, ctx) ? 'hidden' : n >= c.minPool ? 'open' : 'closed';
    return { id: c.id, name: c.name, sub: c.sub, dj: c.dj, tracks: n, status, ...(c.face ? { icon: c.face.icon, color: c.face.color } : {}) };
  });
}
export const openChannels = (tracks, ctx) => channelStatus(tracks, ctx).filter((s) => s.status === 'open').map((s) => s.id);
// De lijst voor de UI: alleen wat echt te kiezen is (genoeg nummers, en een geheime zender alleen als hij gevonden is). Een zender
// staat of in het spel of niet: geen Binnenkort-regel (eigenaar, 30-11).
export const listChannels = (tracks, ctx) => channelStatus(tracks, ctx).filter((s) => s.status === 'open');

// De volgende (dir 1) of vorige (dir -1) zender uit de te kiezen zenders, met omslag. Een onbekende of dichte huidige zender
// begint vooraan. Is er maar één keuze, dan blijft het die.
export function nextChannel(current, open, dir = 1) {
  if (!open.length) return DEFAULT_CHANNEL;
  const i = open.indexOf(current);
  if (i < 0) return open[0];
  return open[(i + (dir < 0 ? -1 : 1) + open.length) % open.length];
}

// Een bewaarde keuze die niet (meer) te kiezen is, wordt G-Music: een save of een kapotte waarde breekt nooit.
export const validChannel = (v, open) => (typeof v === 'string' && open.includes(v) ? v : DEFAULT_CHANNEL);

// Het programma dat de radio nu draait: G-Music volgt de dag (musicpick.js), elke andere zender heeft zijn eigen.
export function programmeFor(channel, hour) {
  if (!channel || channel.schedule) return { ...programmeAt(hour), channel: 'gmusic', stationName: 'G-Music' };
  const p = channel.programme;
  return { id: p.id, name: channel.name, sub: channel.sub, music: p.music, jingles: !!p.jingles, every: p.every, talk: p.talk, channel: channel.id, stationName: channel.name };
}

// --- anti-herhaling --------------------------------------------------------------------------------------------------------------
// Het log is { id, at } (at in minuten, nieuwste laatst). Een nummer dat in de laatste `minMinutes` minuten speelde, komt niet
// terug zolang er iets anders is; het geheugen van N nummers zit in pickTrack (venster van 60% van de pool, nooit de hele pool).
export function recentIds(log, nowMin, minMinutes) {
  const s = new Set();
  for (const e of log) if (nowMin - e.at < minMinutes) s.add(e.id);
  return s;
}
export function pushLog(log, id, nowMin, max = 60) {
  log.push({ id, at: nowMin });
  if (log.length > max) log.splice(0, log.length - max);
  return log;
}
// Hoeveel nummers de pool onthoudt (hetzelfde venster als pickTrack gebruikt), voor de lijst en de test.
export const memorySize = (n) => (n <= 1 ? 0 : Math.max(1, Math.min(n - 1, Math.floor(n * 0.6))));

// --- Samen spelen: de zender in een gedeeld voertuig ----------------------------------------------------------------------------
// De zender is lokaal per speler (er gaat niets over het net behalve de keuze in het voertuig). In een gedeeld voertuig kiest de
// bestuurder; een passagier volgt hem (standaard) of kiest voor zichzelf (`own`), en kan stemmen op een zender als suggestie.
// De bestuurder beslist: een stem is nooit een bevel. Puur: de aanroeper geeft de stand mee.
// `start`: de zender die het voertuig bij het instappen kreeg (radiovehicle.js, voertuigstart): geldt zolang de bestuurder nog geen
// zender van zichzelf heeft gekozen, dus ook voor een passagier die instapt voor de bestuurder iets draaide.
export function channelForPlayer({ driverChannel, follows = true, own = null, start = null }) {
  const base = driverChannel || start || driverChannel;
  return follows || !own ? base : own;
}
// votes: { playerId: channelId }. Geeft de zender met de meeste stemmen (gelijk = geen suggestie) en de telling.
export function tallyVotes(votes, open) {
  const tally = {};
  for (const c of Object.values(votes || {})) if (open.includes(c)) tally[c] = (tally[c] || 0) + 1;
  const rows = Object.entries(tally).sort((a, b) => b[1] - a[1]);
  const suggestion = rows.length && (rows.length === 1 || rows[0][1] > rows[1][1]) ? rows[0][0] : null;
  return { tally, suggestion };
}
// Een passagier stemt (of trekt zijn stem in met null); de bestuurder kan niet stemmen, hij kiest.
export function voteForChannel(votes, { player, driver, channel: id }, open) {
  if (!player || player === driver) return votes;
  const next = { ...votes };
  if (id && open.includes(id)) next[player] = id; else delete next[player];
  return next;
}
// Een speler stapt uit of valt weg: zijn stem gaat mee, het voertuig houdt zijn zender.
export function dropVote(votes, player) {
  const next = { ...votes };
  delete next[player];
  return next;
}
