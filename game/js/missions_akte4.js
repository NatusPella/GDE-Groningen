// Akte 4 "Zuidwaarts" of the new story (docs/verhaal/nieuw 04-akte4.md, 09-script-akte4.md): the missions
// M17 bruggen, M18 wiebelwerk, M19 stoom, M20 beleg and the new staging of M21 (the old def `fjord`).
// Kept apart from missions_nieuw.js so the four acts built side by side do not edit the same block;
// buildNieuwDefs calls buildAkte4Defs and applyNieuw calls applyAkte4 (one line each).
//
// The places are real ones in the south of the province, given as WGS84 [lat, lon]: `ll` targets
// (missions.js resolveTarget). The coordinates are estimates from the map, not measured on the tiles:
// scripts/akte4_test.mjs only checks that they lie in the right place; nothing has been looked at in the
// game yet (the south's tiles were not available to the session that wrote this).
// The mechanics are the existing ones: stages (goto, hold, scene), the bridges' horn (movablebridges.js),
// the held bangs of the Gronings Ontzet stall (hold + fireworks), and the two small stage kinds of this
// act: `choice` (stagechoice.js) and `rit` (stagerit.js).
import { wgsToWorld } from './rdnew.js';

// places [lat, lon]
export const PLACES = {
  // #948: de bootmissie lag op een schatting: de start en de vier tussenpunten lagen
  // op het land (de start 86 m van het water) en de route stak weilanden over, zodat de
  // sloep onder de grond verdween. Gemeten op de tegels: de Boven Oosterdiep in
  // Veendam loopt van (19356,17800) noordwaarts en heeft daar elf beweegbare bruggen
  // (J Kammingastraat, J. Kammingakade, service, J Kammingakade, J Kammingakade,
  // Dalweg, Raadhuiskade, Raadhuisstraat, Werkhuisweg, Torenstraat, Poststraat).
  // De start en de vier punten liggen nu op dat water, in de volgorde van de bruggen.
  veendamBoot: [53.05641, 6.84933],     // op de Boven Oosterdiep, zuidelijk van brug 1
  veendamKade: [53.05640, 6.84937],     // de kade 4 m oostelijk, waar de speler instapt
  veendamA: [53.06644, 6.85538],        // voorbij brug 1 tot en met 4
  veendamB: [53.07327, 6.85951],        // voorbij brug 5, 6 en 7
  veendamC: [53.07975, 6.86144],        // voorbij brug 8, 9 en 10
  veendamD: [53.07910, 6.86306],        // brug elf (Poststraat)
  // 22-11 (besluit eigenaar): het verzonnen Wiebelwerk zit op het echte adres Laan Corpus den Hoorn 200 in de Stad (OSM-pand 268636009, gid 20095387,
  // interiorkinds.js STORY_BUILDINGS). Eerder (#950) stond het in het glaspand aan het Julianapark in Veendam. De punten hieronder liggen op de stoep voor de deur van
  // dat pand, gemeten op de tegels (docs/CUTSCENE-INTERIEURS-22-11.md, "Wiebelwerk op een echt adres").
  wiebelwerk: [53.19208, 6.56244],      // the invented web agency, 3 m outside the door of the office building at Laan Corpus den Hoorn 200
  // #955: de serverkamer lag 23 m achter de glasgevel (147 m omlopen): de stap 'Naar de serverkamer' hing 25 m voor het doel; nu een vrij punt 11 m van de ingang (8 m lopen), de gang speelt in het binnenset
  wiebelwerkServers: [53.19214, 6.56240],
  wiebelwerkUit: [53.19199, 6.56249],   // #955: aan dezelfde kant als de ingang (10 m langs de gevel), niet achter het pand
  // #951: gemeten op de tegels: de halte Veendam van de Stoptrein Veendam, en
  // een loopbaar punt 3 m naast het spoor (het oude punt lag 295 m van de lijn,
  // waardoor er geen trein in de buurt was en de rit zichzelf afspeelde).
  veendamPerron: [53.10501, 6.88635],   // the Veendam stop; the ride goes on along the line to the next platform
  veendamPerronStart: [53.10503, 6.88631],
  // F3c (#1485): gemeten op de tegels MET de vaarnet-waterstukken die het spel erbij legt (vaarload.js): de westwal, de tweede en de
  // derde deur lagen in de binnengracht en de noordwal op de rand van een brug (de spelbot liep vast, een speler stond in het water).
  // Nu op droge grond binnen de vesting, met de hele stapcirkel beloopbaar en te voet bereikbaar vanaf het Marktplein
  // (scripts/bourtange_test.mjs). Westwal en noordwal liggen 74 m lopen uit elkaar (klok 40 s; F3h: de GPS-lijn is nu 100 m), de eerste en de tweede deur 39 m (klok 25 s), de derde 34 m verder.
  // F3h (#1485): de gracht, de derde deur en het bakkie opnieuw, nu met de loopregels van het spel (relingen, de keerwanden en vangrails van de
  // wallen) en de GPS-route gemeten (scripts/bourtange_test.mjs): de gracht lag aan de overkant van een gracht (de GPS-lijn eindigde 43 m
  // ervoor), de derde deur op de buitenkant van de oostwal (alleen via de kruin, de spelbot bleef op de wal hangen) en het bakkie buiten de
  // buitengracht (1,6 km GPS-route om de vesting heen).
  // F3h: aan de binnenkant van het noordwestelijke bolwerk, op het pad onder de wal: vanaf het oude punt liep de GPS-lijn naar de gracht
  // over de kruin en stapte daar door de vangrail naar de straat, en een punt aan de oostvoet lag achter een huis (de laatste rechte
  // GPS-lijn liep er dwars doorheen). Hier komen de GPS-lijn en de rechte aanloop vrij aan (scripts/bourtange_test.mjs)
  bourtangeWalB: [53.006862, 7.190796], // de noordwal: de binnenkant van het noordwestelijke bolwerk, 100 m GPS-lijn van de westwal
  bourtangeKruitB: [53.006798, 7.193051], // de tweede deur, 39 m lopen van de eerste
  bourtangeKruitC: [53.006977, 7.193058], // de derde deur, op de binnenplaats aan de kant van de oostwal (20 m lopen van de tweede)
  bourtangeWal: [53.006402, 7.191], // de westwal: het zuidwestelijke bolwerk binnen de gracht
  bourtangeGracht: [53.008241, 7.192112], // de ravelijn voor de Friesche Poort, aan de Batterijenstraat (de GPS-route komt er; 12 m van het water)
  bourtangeKruit: [53.007127, 7.192677], // de eerste deur van de kruitkelder: op de binnenplaats voor het huis (F3c: 8 m verder lag de ring achter een walmuur, de spelbot stond 4 min op 11 m)
  bourtangePoort: [53.006079, 7.192455], // het bakkie binnen de Munsterse Poort (daar rijdt Berend in M30 ook binnen), 150 m lopen van de derde deur
  zuidhornOverweg: [53.2486, 6.4087],
  // V3b (#1460): de volgende overweg westwaarts (OSM-knoop 48276785, railway=level_crossing), ca. 320 m langs het spoor
  zuidhornSpoorWest: [53.24901, 6.40399],
  tinusSchuur: [53.2506, 6.4110],   // the barn on the north edge of Zuidhorn (the same spot as SCHUUR in missions_akte5.js)
};

const xy = (key) => { const [x, y] = wgsToWorld(PLACES[key][0], PLACES[key][1]); return { x, y }; };
const ll = (key, o = {}) => ({ ll: PLACES[key], ...o });
const spot = (key) => ({ ...xy(key), road: null });

export function buildAkte4Defs() {
  const list = [];
  list.push(
    {
      // M17 Open, dicht: eleven bridges on the Oosterdiep in a sloep, ahead of Jelle's mustard ship. The horn opens a bridge (movablebridges.js).
      type: 'stages',
      label: 'Open, dicht',
      intro: ['Wubbo bedient elf bruggen in Veendam, op het ritme van de fanfare. Jelles mosterdschip moet er ook door.', 'Vaar door alle elf de bruggen, vóór het mosterdschip uit. Toeter bij een gesloten brug; dan opent Wubbo hem.'],
      outro: 'Het mosterdschip zit vast. De grove mosterd is van Oma, niet van Jelle. Wubbo kent een webbureau dat elke nacht om middernacht bijwerkt.',
      timeLimit: 1000, // haalbaarheidsaudit; 1-12: etappelimieten 220/150/140/100 (scripts/bruggen_limiet_test.mjs: een sloep op 9 m/s gemiddeld haalt ze met 35% marge). Haalbaarheidsaudit 22-11: het foutloze minimum is ca. 550 s, het hoofdpad krijgt ruim 1,8 x; #955: de sloep vaart 11 m/s, de eerste etappe is 1,2 km (107 s zonder één brug) en elke brug wacht op zijn opening
      timeUp: 'tijd op. Jelles mosterdschip is al door alle elf de bruggen',
      costRow: ['Gered', 'Plakje zeven: de grove mosterd gaat naar Oma'],
      reward: 700,
      boatAt: { ...xy('veendamBoot'), angle: -1.2 }, // met de neus naar brug 1 (noordwaarts de diep op)
      boatModel: 'sloep',
      start: spot('veendamKade'),
      say: 'Een sloep op het Oosterdiep, elf bruggen en Jelles mosterdschip erachteraan.',
      stages: [
        { kind: 'board', label: 'Stap in de sloep', say: 'Instappen. De sloep ligt aan de kant, Wubbo wacht bij de eerste brug.' },
        { kind: 'goto', target: ll('veendamA', { label: 'Brug 1 tot en met 4' }), mode: 'boat', radius: 45, limit: 220, late: 'de bruggen draaiden te laat open. Het mosterdschip was eerder',
          label: 'Vaar door de eerste vier bruggen', say: 'Toeter bij een gesloten brug, Wubbo opent op het ritme van de fanfare.' },
        { kind: 'goto', target: ll('veendamB', { label: 'Brug 5 tot en met 7' }), mode: 'boat', radius: 45, limit: 150, late: 'zonder fanfare miste je de maat. Het mosterdschip was eerder',
          label: 'Vaar door brug 5, 6 en 7 op de fluit van Wubbo', say: 'De fanfare is weg: Jelle kocht haar voor zijn optocht. Wubbo fluit: één keer is open, twee keer is dicht.',
          talk: { ids: ['M17.2'], delay: 1.5 } },
        { kind: 'goto', target: ll('veendamC', { label: 'Brug 8 tot en met 10' }), mode: 'boat', radius: 45, limit: 140, late: 'brug negen bleef dicht. Het mosterdschip was eerder',
          label: 'Vaar door brug 8, 9 en 10', say: 'Brug acht, negen en tien. Niet te vroeg: een dichte brug is dicht.' },
        { kind: 'goto', target: ll('veendamD', { label: 'Brug elf' }), mode: 'boat', radius: 35, stop: 0.8, limit: 100, late: 'brug elf draaide niet op tijd. Jelles mosterdschip was erdoor',
          label: 'Vaar tot brug elf: de limo staat aan de overkant', say: 'Brug elf. Aan de overkant staat de limo met de gouden koffer. De brug draait niet voor een limo.' },
      ],
    },
    {
      // M18 Wie draaide de camera's uit?: an intake at Wiebelwerk (a conversation puzzle), the server room, the logbook of 12 August
      type: 'stages',
      label: 'Wie draaide de camera\'s uit?',
      intro: ['Wiebelwerk in de Stad werkt elke nacht om middernacht de camera\'s van het museum bij.', 'Doel: ga naar binnen als klant en beantwoord de vragen van de accountmanager. Lees daarna in de serverkamer het logboek van 12 augustus.'],
      outro: 'Het logboek bewijst het: Jelle had de bal op 12 augustus al. Tessa print het. Mem vraagt ons dinsdag naar Bourtange.',
      reward: 600,
      onFoot: true,
      costRow: ['Ontdekt', 'Jelle had de bal al op 12 augustus'],
      tagAdjust: { 'sluip-top': 100, argwaan1: -50, argwaan2: -100 },
      // V3e (#1460): hoe de intake liep komt terug op de uitslag van de finale (M26 echoRows), zonder vertakking
      remember: ['argwaan1', 'argwaan2'],
      tagRows: { 'sluip-top': ['Sluipen', 'Langs alle drie de camera\'s, zonder één piep'], argwaan1: ['Intake', 'De accountmanager twijfelde en liep mee'], argwaan2: ['Intake', 'Twee foute antwoorden: de beveiliging liep mee'] },
      start: spot('wiebelwerk'),
      say: 'Wiebelwerk, websites met karakter. Wij zijn klant.',
      stages: [
        { kind: 'goto', target: ll('wiebelwerk', { label: 'Wiebelwerk' }), mode: 'foot', radius: 14, label: 'Ga naar binnen bij Wiebelwerk', say: 'Wiebelwerk, websites met karakter. Binnen doen we alsof we een website willen.' },
        {
          // #956: de intake speelt binnen, in het kantoorset van Wiebelwerk (stagesets.js);
          // #962: geen afloop meer op foute antwoorden — de argwaan-tags bepalen hoe wantrouwend
          // de manager is (M18.6/M18.7), maar een verkeerd antwoord stopt de missie niet meer.
          kind: 'choice', set: 'kantoor', kicker: 'Intake bij Wiebelwerk', countTag: 'argwaan',
          label: 'Overtuig de accountmanager: je bent klant', say: 'Beantwoord de intake. Een fout antwoord maakt de manager wantrouwig; hij loopt dan mee naar de serverkamer.',
          rounds: [
            { who: 'Accountmanager', text: 'Wat is uw merkpersoonlijkheid?', options: [
              { label: 'Friet.', ok: false, reply: 'Dat is een product, geen persoonlijkheid.' },
              { label: 'Warm, droog en een beetje Gronings.', reply: 'Dat noteer ik.' },
              { label: 'Geen idee.', ok: false, reply: 'Dan beginnen we met een workshop. Die duurt een week.' },
            ] },
            { who: 'Accountmanager', text: 'Wilt u een chatbot?', options: [
              { label: 'Wat is een chatbot?', ok: false, reply: 'Dat vraagt een klant niet. Bent u wel een klant?' },
              { label: 'Nee.', reply: 'Iedereen wil een chatbot. Dan doen wij hem toch.' },
              { label: 'Ja, graag.', reply: 'Prachtig. Dat noteer ik ook.' },
            ] },
            { who: 'Accountmanager', text: 'En hoe lang bestaat uw bedrijf?', options: [
              { label: 'Sinds deze zomer. Wij zijn jong, maar eerlijk.', reply: 'Een start-up. Dat zie ik graag. Dat noteer ik.' },
              { label: 'Sinds 1672.', ok: false, reply: 'Dat is het jaar van het Ontzet. U bent geen bedrijf, u bent een geschiedenisles.' },
              { label: 'Dat mag u niet vragen.', ok: false, reply: 'Dit is de derde vraag die u niet kent. Ik loop even mee.' },
            ] },
          ],
        },
        {
          // how wary the manager got: one wrong answer and he walks along, two and the guard does
          kind: 'scene', label: 'Hoor wat de accountmanager van je antwoorden vindt', target: ll('wiebelwerk', { label: 'Wiebelwerk' }), kicker: 'Wiebelwerk', script: { ids: ['M18.2'] },
          scriptIf: [{ tag: 'argwaan2', ids: ['M18.7'] }, { tag: 'argwaan1', ids: ['M18.6'] }],
          cast: [{ key: 'accountmanager', pose: 'hips', at: [3.0, -0.4] }],
        },
        { kind: 'goto', target: ll('wiebelwerkServers', { label: 'De serverkamer' }), mode: 'foot', radius: 5, label: 'Naar de serverkamer', say: 'De accountmanager belt een collega. Nu snel naar de serverkamer.' },
        {
          // a wary manager walks along and the guard looks out: the same hall, a faster sweep, a narrower dark zone.
          // #962: een gemiste druk kost de stap (de manager kijkt om), maar laat de missie niet meer mislukken:
          // het verhaal gaat door, met de argwaan-tag als gevolg.
          kind: 'timing', ifTag: 'argwaan1', kicker: 'De gang, met de accountmanager achter je', help: 'druk als de camera wegdraait', goodAt: 3, tagGood: 'sluip-top',
          label: 'Glip langs de camera\'s, met de accountmanager in je nek', say: 'Hij loopt twee stappen achter je. De camera\'s draaien sneller en het groen is smaller.',
          rounds: [
            { text: 'Camera één kijkt naar de koffieautomaat. De accountmanager vraagt of je koffie wilt.', speed: 0.85, zone: [0.39, 0.61], ok: 'Door, achter de plant.', bad: 'Camera één piept. Hij kijkt om.' },
            { text: 'Camera twee draait over de deuren. Hij zegt: "Hier lang, hoor."', speed: 1.0, zone: [0.42, 0.58], ok: 'Door, terwijl hij naar de verkeerde deur wijst.', bad: 'Camera twee zwenkt je kant op. Hij kijkt om.' },
            { text: 'Camera drie hangt boven de serverdeur. Hij belt zijn collega.', speed: 1.15, zone: [0.44, 0.56], ok: 'Binnen. De deur valt zacht dicht.', bad: 'Camera drie ziet een schoen.' },
          ],
        },
        {
          // #962: ook hier geen afloop meer op twee missers: de camera ziet je, de manager wordt
          // wantrouwig (en dat merk je in de scène), maar de missie loopt door.
          kind: 'timing', unlessTag: 'argwaan1', kicker: 'De gang naar de serverkamer', help: 'druk als de camera wegdraait', goodAt: 3, tagGood: 'sluip-top',
          label: 'Glip langs de camera\'s: druk als de camera wegdraait', say: 'Drie camera\'s in de gang. Wacht tot de streep in het vak staat, dan sluip je door.',
          rounds: [
            { text: 'Camera één kijkt naar de koffieautomaat.', speed: 0.7, zone: [0.36, 0.64], ok: 'Door, achter de plant.', bad: 'Camera één piept. Terug achter de plant.' },
            { text: 'Camera twee draait langzaam over de deuren.', speed: 0.85, zone: [0.4, 0.6], ok: 'Door, onder de camera.', bad: 'Camera twee zwenkt je kant op.' },
            { text: 'Camera drie hangt boven de serverdeur.', speed: 1.0, zone: [0.42, 0.58], ok: 'Binnen. De deur valt zacht dicht.', bad: 'Camera drie ziet een schoen.' },
          ],
        },
        {
          // #956: het logboek wordt in de serverkamer gelezen, in de hal van M18.3 (office3d.js)
          kind: 'hold', set: 'serverkamer', target: ll('wiebelwerkServers', { label: 'De serverkamer' }), mode: 'foot', radius: 6, time: 8, ticks: ['Update, altijd 00:00, drie minuten. Behalve 12 augustus: elf minuten, aangevraagd door Us Mem Snacks.', 'Zijdeur 00:03, pas van bewaker twee, gast: D en D, tilwerk. De pas van mevrouw Hoving is die dag geblokkeerd.'],
          label: 'Lees het logboek van 12 augustus', say: 'Het logboek van 12 augustus. Blijf bij de server staan tot alles gelezen is.',
        },
        // #743: de centrale clue (Jelle had de bal al vier dagen eerder) is geen 54 s 'talk' meer tijdens het
        // sluipen, maar een eigen, skippbare scène in de serverkamer; de speler kan hem niet meer missen.
        { kind: 'scene', target: ll('wiebelwerkServers', { label: 'De serverkamer' }), label: 'Het logboek van 12 augustus', kicker: 'Wiebelwerk', big: 'Vier dagen eerder', script: { ids: ['M18.3'] } },
        { kind: 'goto', target: ll('wiebelwerkUit', { label: 'Buiten' }), mode: 'any', radius: 18, label: 'Naar buiten, met het printje', say: 'Tessa heeft het logboek geprint. Nu weg voor de accountmanager terug is.' },
      ],
    },
    {
      // M19 Stoom: Tammo drives the stopped museum steam train to the next platform (gas and brake only), Tessa frees the jury in the carriages (the script's scene)
      type: 'stages',
      label: 'Stoom',
      intro: ['Jelle heeft de machinist van de museumstoomtrein omgekocht. De trein staat stil, en de laatste juryleden zitten er vier uur in vast.', 'Doel: stap in de stilstaande museumtrein en rij hem een stuk verder naar het volgende perron, zodat de juryleden kunnen uitstappen.'],
      outro: 'Eén jurylid stapt uit. Eén blijft bij Jelle. De bewaarder blijft zitten, dus het oudste jurylid, Berend, zit voor.',
      reward: 800,
      onFoot: true,
      costRow: ['Gevolg', 'Eén jurylid bevrijd, één blijft bij Jelle, de voorzitter is verhinderd'],
      start: spot('veendamPerronStart'),
      say: 'Het perron in Veendam. De machinist eet een eierbal op een bank.',
      stages: [
        { kind: 'goto', target: ll('veendamPerron', { label: 'Het perron' }), mode: 'foot', radius: 14, label: 'Ga naar de stilstaande stoomtrein', say: 'De trein staat stil, de machinist zit op een bank. Naar de kop van de trein.' },
        {
          kind: 'rit', target: ll('veendamPerron', { label: 'De kop van de trein' }), length: 2300, radius: 45, train: 'stoom',
          label: 'Rij de museumtrein naar het volgende perron: {W} gas, {S} rem', say: 'Instappen met {E} bij de kop. {W} is gas, {S} is rem, {H} is de fluit. Rem op tijd bij het perron.',
          exit: true, late: 'de trein reed door het perron. De juryleden zitten nog vast',
          fallbackSay: 'De trein is hier niet gevonden: de conducteur zet hem zelf op het volgende spoor.',
          talk: { ids: ['M19.2'], delay: 6 },
        },
      ],
    },
    {
      // M20 Het beleg van Bourtange: defend the walls, the fierljep challenge, the powder cellar where Mem takes the ball, then keep the cellar and carry the ball to the bakkie
      type: 'stages',
      label: 'Het beleg van Bourtange',
      intro: ['Het Beleg van Bourtange: veertig mensen in kostuum, vijftien kanonnen van karton en een vesting. Jelle komt met zijn mannen in blauwe colberts.', 'Doel: verdedig de wallen en spring over de gracht.'],
      outro: 'De bal ligt in het bakkie. Jelle gaf de bal aan Mem en nam daarna de Escapade.',
      reward: 1200,
      onFoot: true,
      costRow: ['Gevolg', 'Mem nam de bal van Jelle af; de Escapade is weg'],
      tagAdjust: { 'duel-won': 200 },
      tagRows: { 'duel-won': ['Fierljep', 'Verder gesprongen dan Durk en Douwe'], 'duel-lost': ['Fierljep', 'Tammo landde nat, maar landde'] },
      start: spot('bourtangeWal'),
      say: 'Vesting Bourtange, fakkels, een gracht en kartonnen kanonnen.',
      stages: [
        { kind: 'goto', dressing: 'naspeling', target: ll('bourtangeWal', { label: 'De wallen' }), mode: 'foot', radius: 18, label: 'Naar de wallen van de vesting', say: 'Het Beleg begint. Berend is de bisschop en valt aan. Wij verdedigen de wallen.' },
        {
          kind: 'hold', dressing: 'naspeling', target: ll('bourtangeWal', { label: 'De wallen' }), mode: 'foot', radius: 12, time: 12, ticks: ['Het eerste kanon van karton is leeg. Volgende!'],
          fireworks: { every: [2.5, 4.5], hit: 1.9, cost: 2, hitText: 'Een kartonnen kogel met confetti. Even liggen, dan weer de wal op.' },
          label: 'Verdedig de westwal tegen het beleg', say: 'Blijf op de wal staan. De kartonnen kogels zijn confetti, maar ze duwen je wel om.',
        },
        // kwaliteitsronde 0.70 (#1485): een eigen klok, zoals de bruggen van M17 (74 m lopen, F3c: ruim op tijd, maar niet treuzelen; de klok volgt de moeilijkheid, missions.js stageLimit)
        { kind: 'goto', dressing: 'naspeling', target: ll('bourtangeWalB', { label: 'De noordwal' }), mode: 'foot', radius: 10, limit: 40, late: 'het bisschopsleger stond eerder op de noordwal',
          label: 'Ren naar de noordwal: daar breekt Berends bisschopsleger door', say: 'Het leger van de bisschop komt aan de andere kant. Ren naar de noordwal, voor het volgende schot.' },
        {
          kind: 'hold', dressing: 'naspeling', target: ll('bourtangeWalB', { label: 'De noordwal' }), mode: 'foot', radius: 12, time: 10, ticks: ['De wal houdt stand. Nog even.'],
          fireworks: { every: [2.0, 3.8], hit: 1.9, cost: 2, hitText: 'Confetti in je gezicht. Even liggen, dan weer de wal op.' },
          label: 'Houd ook de noordwal tegen het beleg', say: 'Blijf op de noordwal staan tot het beleg voorbij is.',
        },
        { kind: 'goto', dressing: 'naspeling', target: ll('bourtangeGracht', { label: 'De gracht' }), mode: 'foot', radius: 12, label: 'Naar de gracht: Durk en Douwe dagen je uit', say: 'Durk en Douwe houden je bezig. Naar de gracht.' },
        {
          // #962: de fierljep is een korte actie-QTE (drie rondes) en heeft geen
          // failAt: een misser kost de tag, niet het verhaal. De echte sprong volgt
          // als animatie (playDuelJump).
          gebaar: true, kind: 'timing', dressing: 'naspeling', vaultJump: true, kicker: 'Fierljep-duel in Bourtange', help: 'druk om door te gaan', goodAt: 2, tagGood: 'duel-won', tagLow: 'duel-lost',
          label: 'Fierljep-duel: spring verder dan Durk en Douwe', say: 'Durk en Douwe springen mee. Aanloop, polsstok, klimmen: druk telkens op spatie voor de volgende stap.',
          rounds: [
            { text: '1. De aanloop: vol gas naar de gracht.', speed: 0.8, zone: [0.36, 0.64], ok: 'Een strakke aanloop. Durk kijkt jaloers.', bad: 'Je struikelt over een kartonnen kanon.' },
            { text: '2. Pak de polsstok.', speed: 1.0, zone: [0.4, 0.6], ok: 'De stok zit. Douwe zegt: …wauw.', bad: 'De stok glijdt weg. Douwe zegt: …oei.' },
            { text: '3. Klim en wacht op het kantelpunt.', speed: 1.15, zone: [0.43, 0.57], ok: 'Boven. Het kantelt precies goed.', bad: 'Te vroeg. De stok kantelt zijwaarts.' },
          ],
        },
        {
          kind: 'scene', dressing: 'naspeling', checkpoint: true, target: ll('bourtangeGracht', { label: 'De gracht' }), label: 'Luister naar Durk en Douwe: zij houden je bezig', kicker: 'De gracht van Bourtange',
          script: { ids: ['M20.2'] }, cast: [{ key: 'durk', pose: 'arms', at: [3.2, 1.0] }, { key: 'douwe', pose: 'arms', at: [3.2, -1.4] }],
        },
        {
          // F3h (#1485): de kruitkelder-set komt om de speler heen waar deze stap hem loslaat; met 12 m stond hij buiten de houdcirkel (7 m)
          kind: 'goto', target: ll('bourtangeKruit', { label: 'De kruitkelder' }), mode: 'foot', radius: 6, label: 'Naar de kruitkelder', say: 'Mem en Oma Trijntje zitten in de kruitkelder. Jelle heeft de bal in een koffer.',
        },
        {
          kind: 'scene', target: ll('bourtangeKruit', { label: 'De kruitkelder' }), label: 'Luister naar Mem in de kruitkelder', kicker: 'De kruitkelder',
          script: { ids: ['M20.3'] }, cast: [{ key: 'mem', pose: 'hold', at: [2.4, 0.6] }, { key: 'trijntje', pose: 'hips', at: [2.6, -0.8] }, { key: 'jelle', pose: 'hips', at: [4.2, 0] }, { key: 'berend', pose: 'arms', at: [3.6, 2.0] }],
        },
        {
          kind: 'hold', target: ll('bourtangeKruit', { label: 'De kruitkelder' }), mode: 'foot', radius: 7, time: 10, ticks: ['Jelles mannen storten zich op de deur. Hou vol.'],
          fireworks: { every: [2.0, 3.5], hit: 1.9, cost: 3, hitText: 'Een blauwe colbert duwt je opzij. Even liggen, dan terug in de deur.' },
          label: 'Houd de eerste deur van de kruitkelder tegen Jelles mannen', say: 'Houd de deur van de kruitkelder met de kartonnen kanonnen. Jelles mannen komen in colberts.',
          talk: { ids: ['M20.4'], delay: 1.5 },
        },
        // kwaliteitsronde 0.70 (#1485): de deur bezwijkt echt als je treuzelt (39 m lopen, F3c)
        { kind: 'goto', target: ll('bourtangeKruitB', { label: 'De tweede deur' }), mode: 'foot', radius: 6, limit: 25, late: 'de tweede deur bezweek voordat je er was',
          label: 'Ren naar de tweede deur: die begint te bezwijken', say: 'De tweede deur geeft mee. Rennen.' },
        {
          kind: 'hold', target: ll('bourtangeKruitB', { label: 'De tweede deur' }), mode: 'foot', radius: 7, time: 10, ticks: ['Nog een deur. Hou vol.'],
          fireworks: { every: [1.8, 3.2], hit: 1.9, cost: 3, hitText: 'Een colbert met een aktetas. Even liggen, dan terug in de deur.' },
          label: 'Houd de tweede deur tegen', say: 'Houd ook de tweede deur. Daarna de derde.',
        },
        { kind: 'goto', target: ll('bourtangeKruitC', { label: 'De derde deur' }), mode: 'foot', radius: 6, label: 'Ren naar de derde deur: de laatste', say: 'De derde deur. De bal blijft hier.' },
        {
          kind: 'hold', target: ll('bourtangeKruitC', { label: 'De derde deur' }), mode: 'foot', radius: 7, time: 10, ticks: ['Nog even. De bal blijft hier.'],
          fireworks: { every: [1.6, 3.0], hit: 1.9, cost: 3, hitText: 'Jelles mannen duwen allemaal tegelijk. Even liggen, dan terug in de deur.' },
          label: 'Houd de derde deur tegen', say: 'De laatste deur. Daarna naar de poort.',
        },
        { kind: 'goto', dressing: 'naspeling', target: ll('bourtangePoort', { label: 'Berends bakkie' }), mode: 'foot', radius: 9, stop: 1, label: 'Draag de bal naar het bakkie bij de poort', say: 'Links is vrij. Naar de poort, Berends bakkie staat klaar.' },
        {
          // #955: de naspeling eindigt niet met een lege weg: het publiek klapt,
          // de kanonnen zijn van karton en Berend deelt flyers uit. Vijf tellen
          // kijken, daarna is de missie klaar.
          kind: 'hold', dressing: 'naspeling', target: ll('bourtangePoort', { label: 'De poort' }), mode: 'foot', radius: 9, time: 5,
          ticks: ['Het publiek klapt. De kanonnen zijn van karton.', 'De naspeling is klaar. Berend deelt flyers uit.'],
          label: 'Kijk naar de naspeling: het publiek klapt', say: 'De naspeling is klaar. Blijf even staan voor het publiek en de fotograaf.',
        },
      ],
    },
  );
  return list;
}

// M21 in the new arc: Tessa's part (the crossing at Zuidhorn, the choice on the wagon) and Tammo's (the friends at Tinus' schuur).
// The old def `fjord` is the Groningen version (the goods train at the Stationsplein): the new arc stages it new.
export function applyAkte4(list) {
  const fj = list.find((d) => d.label === 'Iedereen heeft een rode auto gezien');
  if (!fj) return;
  fj.intro = ['De Escapade staat op een wagon van een goederentrein, op weg naar Ljouwert. Mem appte waar hij stopt: de overweg bij Zuidhorn.', 'Doel (Tessa): haal de Escapade terug van de trein. Daarna zoekt Tammo bij Tinus\' schuur de woorden om Oma\'s vrienden te laten blijven.'];
  fj.outro = 'De Escapade is terug. De bal is weg. En de vrienden zijn weg.';
  fj.costRow = ['Gevolg', 'De bal is van Jelle; de vrienden gingen weg'];
  // the wagon choice has a consequence: the car saves a scratch, the ball costs one (Berend counts)
  fj.tagAdjust = { bal: -150, 'sprint-slecht': -100 };
  fj.tagRows = { 'sprint-goed': ['Sprint', 'Over alle wagons, zonder val'], 'sprint-slecht': ['Sprint', 'Gevallen op de wagons: de schade is voor jou'], auto: ['Gekozen', 'De auto: geen kras'], bal: ['Gekozen', 'De bal: een kras op de Escapade, Berend telt'] };
  fj.fjordTrain = false;
  delete fj.vehicle;
  // #666: de wagonkeuze (auto of bal) blijft hangen als 'keuze:bal'; in de volgende missie (M22) staat
  // dan eerst de kras van de wagon op de Escapade, met een eigen doel en tekst. De andere keuze blijft
  // bewust smaak. De vlag reist mee met de save en met de gast (coopsave), zodat iedereen hetzelfde ziet.
  // V3e (#1460): beide antwoorden blijven hangen; de finale (M26 echoRows) noemt wat je koos, zonder vertakking
  fj.remember = ['bal', 'auto'];
  const luik = list.find((d) => d.label === 'Een luik erin');
  if (luik && Array.isArray(luik.stages) && !luik.stages.some((q) => q.ifTag === 'bal')) {
    luik.stages.unshift({
      kind: 'goto', ifTag: 'bal', target: ll('tinusSchuur', { label: 'Tinus\' schuur' }), mode: 'any', radius: 18,
      label: 'Eerst de kras van de wagon: Tinus kijkt ernaar', say: 'De kras van de wagon zit op de Escapade. Tinus schudt zijn hoofd: "Die tel ik niet mee."',
    });
  }
  fj.start = spot('zuidhornOverweg');
  fj.timeLimit = null;
  fj.stages = [
    { kind: 'goto', target: ll('zuidhornOverweg', { label: 'De overweg bij Zuidhorn' }), mode: 'any', radius: 30, label: 'Naar de overweg bij Zuidhorn: daar stopt de trein om middernacht', say: 'Mems appje: de trein met de rode auto stopt om middernacht bij de overweg in Zuidhorn.', talk: { ids: ['M21.2'], delay: 3 } },
    // V3b (#1460, aanbeveling eigenaar): de speler haalt de Escapade nog in. De trein trekt op als je aankomt; ren of rij
    // langs het spoor naar de volgende overweg, waar hij nog stapvoets gaat. Te laat = opnieuw vanaf de overweg.
    {
      kind: 'goto', target: ll('zuidhornSpoorWest', { label: 'De volgende overweg', snap: 'walk' }), mode: 'any', radius: 14, limit: 75,
      late: 'de trein reed weg met de Escapade',
      label: 'Haal de trein in: sprint met {SHIFT} of rij langs het spoor', say: 'Hij trekt al op! Langs het spoor naar de volgende overweg, daar gaat hij nog stapvoets.', // de opgenomen regel blijft; de toets staat in de staptekst
    },
    {
      // #962: over de wagons is een korte actie-QTE (drie rondes), geen verhaalpoort:
      // een misser kost de tag en wat tijd, niet de missie.
      gebaar: true, kind: 'timing', kicker: 'Over de wagons', help: 'druk om te springen', goodAt: 2, tagGood: 'sprint-goed', tagLow: 'sprint-slecht',
      label: 'Spring van wagon naar wagon naar de Escapade', say: 'De trein rijdt. Druk op spatie om naar de volgende wagon te springen.',
      rounds: [
        { text: 'Wagon één naar twee: de koppeling schudt.', speed: 0.9, zone: [0.38, 0.62], ok: 'Over de koppeling.', bad: 'Je glijdt, maar grijpt de reling.' },
        { text: 'Wagon twee naar drie: Jelles mannen kijken om.', speed: 1.1, zone: [0.41, 0.59], ok: 'Drie. Zij zien je nog niet.', bad: 'Je valt op je rugzak. Au.' },
        { text: 'Wagon drie naar de Escapade: hij staat los.', speed: 1.25, zone: [0.43, 0.57], ok: 'Je landt op de motorkap.', bad: 'Je landt op je knieën, naast de motorkap.' },
      ],
    },
    {
      // #962: geen klok meer op deze keuze. Het is een verhaalbeslissing (de auto of de bal),
      // geen reactietest; de speler mag erover nadenken. De bal-keuze houdt zijn eigen variant.
      kind: 'choice', kicker: 'Op de wagon', label: 'Kies: de auto of de bal', say: 'Jelles mannen staan op de wagon. Jelle belt: de auto redden of de bal houden. Niet allebei.',
      rounds: [
        { who: 'Jelle', text: 'U kunt de auto redden of de bal houden. Beide tegelijk is juridisch niet mogelijk.', options: [
          { label: 'De auto: de Escapade redden', tag: 'auto', reply: 'Tessa laat de rugzak vallen. Jelles mannen springen met de bal naar een limo.' },
          { label: 'De bal: de rugzak vasthouden', ok: false, tag: 'bal', reply: 'Tessa houdt de bal tot een belegger hem uit haar handen trekt. Dan springt ze terug naar de Escapade: de wagon rolt, maar ze haalt hem in.' },
        ] },
      ],
    },
    { kind: 'scene', target: ll('zuidhornOverweg', { label: 'De overweg' }), label: 'De klomp', kicker: 'De overweg bij Zuidhorn', script: { ids: ['M21.3'] }, scriptIf: [{ tag: 'bal', ids: ['M21.6'] }], cast: [{ key: 'berend', pose: 'arms', at: [3.2, 0.8] }] },
    { kind: 'scene', target: ll('tinusSchuur', { label: 'Tinus\' schuur' }), label: 'Tammo', kicker: 'Woensdag 26 augustus', big: 'Tammo, bij Tinus\' schuur', solo: true, lines: [] },
    { kind: 'goto', target: ll('tinusSchuur', { label: 'Tinus\' schuur' }), mode: 'any', radius: 25, label: 'Naar Tinus\' schuur bij Zuidhorn', say: 'Oma heeft alle vrienden met hun ingrediënten naar de schuur geroepen. Jelles advocaten bellen ze terug.' },
    // #962: de vier gesprekken bij Tinus' schuur waren een keuzepuzzel waarin elk antwoord
    // "fout" was en die daarna alsnog door de scène werd verteld. De scène M21.4 zegt het
    //zelfde, met de vrienden zelf: de keuzepuzzel is weg, het verhaal blijft.
    // #739: M21.4 ("Tammo, de vrienden", het dieptepunt) speelt als stage-outro van Tammo's
    // deel: de vrienden gaan weg en Tammo blijft alleen achter.
    { kind: 'scene', target: ll('tinusSchuur', { label: 'Tinus\' schuur' }), label: 'Tammo, de vrienden', kicker: 'Woensdag 26 augustus', big: 'Tammo, de vrienden', solo: true, script: { ids: ['M21.4'] } },
  ];
}
