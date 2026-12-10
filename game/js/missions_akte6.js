// Deel 4 "Nazomer" of the new story (docs/verhaal/nieuw/DEEL4.md, 09-script-akte6.md): the missions M27 inpakken,
// M28 wisselwoning, M29 terug (the Scheuren series in Loppersum) and M30 proefbeleg (Bourtange), in the order of
// NEW_MISSION_IDS. Kept apart from missions_nieuw.js like the other acts: buildNieuwDefs calls buildAkte6Defs (one line).
// The mechanics are the existing ones: stages (goto, hold, scene, board) and the story entries of missionstory_akte6.js.
// Nothing here hurts: no health cost anywhere. The Scheuren series (M27-M29) is warm and quiet: no timer, no fail. The proefbeleg (M30)
// is theatre with cardboard, but theatre you play (#1485): meel, duiven and cardboard shots on the bastions (a hit costs a little time
// on the flag) and a clock to the gate, where Berend rides in.
//
// The places are world metres taken from the OSM extract of the province (data/cache/province), on a street or path, 10 m or
// more from any building and not in water: Loppersum on the Hofstraat and the Pruimenhof (the texts name no street), Bourtange
// on the paths round the vesting: the bastions are where the guardhouses stand (historic=guardhouse), the bridges are the ones
// of the Batterijenstraat and the Bisschopsweg. scripts/akte6_test.mjs checks that they lie in the right place, and
// scripts/bourtange_test.mjs checks them on the loaded tiles (#953): dry, not in a building, reachable on foot from the
// Marktplein, and every step circle (the 12 m hold on the bastions, the 10 m gracht step) stays on the bank instead of
// reaching into the moat (a marker at the water's edge let the player walk into the gracht). The staged scenes themselves
// have not been looked at in the game yet.

import { registreerAankleding } from './missiedecor.js';

export const LOPPERSUM = {
  huis: [12039, -12622],     // Willemien's house: a plain house on the Hofstraat
  bus: [12013, -12597],      // the removal van in front of the street, 36 m further on
  erf: [12071, -12647],      // the yard of the party, 35 m the other way
  wissel: [12304, -12722],   // the temporary homes at the edge of the village (Pruimenhof)
};
export const BOURTANGE = {
  hooiberg: [42440, 22420],  // the haystack on the heath north of the vesting
  gracht: [42468, 22640],    // the northern moat bank by the Batterijenstraat, 12 m from the water (#953)
  brug: [42505, 22712],      // the bridge at the Friesche Poort, where Wubbo's winch is (dry: a bridge)
  // the three bastions are the points of the star itself, inside the inner moat: the north-east, the south-east and the west bastion. Until
  // F3h (#1485) the vaarnet water patches flooded every bastion (a 'gap under a bridge' for each rampart path the map tags as a bridge), so the
  // flags stood on the outer works: 700 to 950 m of walking between two of them and a GPS line that ended 30 m short across the water.
  bolwerk1: [42574, 22729],  // north-east bastion, on the grass inside the point (the rampart runs round it), 16 m from the water
  bolwerk2: [42580, 22889],  // south-east bastion, 18 m from the water
  bolwerk3: [42375, 22792],  // west bastion, the open grass behind its point, 21 m from the water
  // F3h (#1485): at the inner mouth of the Munsterse Poort, not out past the gate: in the gate passage the companion, a chair of the gate's
  // interior and the rampart footway overhead held the bot for minutes, and the step circle (9 m) ended just inside the passage
  poort: [42490, 22868],     // the Munsterse Poort, where Berend rides in
  plein: [42470, 22800],     // the Marktplein, where the snackwagen stands
};
export const CHURCH = [42416.8, 22773.3]; // Kerk van Bourtange (landmarkkit.js)

const mk = (table) => (key, label, o = {}) => ({ at: table[key], snap: 'walk', label, ...o });
const loppersumAt = mk(LOPPERSUM);
// #955: de bolwerken blijven op hun gemeten plek (snap: null): roadSpot schoof ze naar het dichtstbijzijnde pad (destijds aan de overkant van
// de gracht, nu de wal zelf); de looproute en de GPS komen er zelf (scripts/m30_bolwerk_test.mjs)
const BOURTANGE_RAUW = new Set(['bolwerk1', 'bolwerk2', 'bolwerk3']);
const bourtangeAt = (key, label, o = {}) => mk(BOURTANGE)(key, label, BOURTANGE_RAUW.has(key) ? { snap: null, ...o } : o);
const spotOf = (table, key) => ({ x: table[key][0], y: table[key][1], road: null });

// the removal van of Willemien's nephew: a plain white van (the lent vehicles of the series go back after the mission)
const VAN = { name: 'van', len: 5.4, wid: 2.1, maxSpeed: 22, accel: 5.5, brake: 16, turnRate: 1.9, color: '#e8e6e0' };

export function buildAkte6Defs() {
  return [
    {
      // M27 Inpakken (Tessa and Tammo, Loppersum): books in small boxes, china in newspaper, the cat in its basket, a photo from 1953
      type: 'stages',
      label: 'Inpakken',
      intro: ['Oma Trijntjes familie in Loppersum, Willemien, moet even uit haar huis: het wordt verbouwd. De aannemer zet het op nieuwe poten, en dat duurt langer dan een kopje koffie.', 'Help haar inpakken. Boeken in kleine dozen, breekbaar in de krant, de kat in de mand. Gewoon dozen.'],
      outro: 'Twaalf dozen, een kat en een foto uit 1953. De dozen staan in de verhuisbus.',
      timeLimit: null,
      reward: 400,
      costRow: ['Gevonden', 'Een foto uit 1953: Trijntje en Willemiens oma op een fiets'],
      tagRows: { 'kat-mand': ['De kat', 'In één keer in de mand'], 'kat-rondje': ['De kat', 'Pas na een rondje door het huis in de mand'] },
      onFoot: true,
      start: spotOf(LOPPERSUM, 'huis'),
      say: 'Willemiens huis in Loppersum. Boeken in kleine dozen, breekbaar in de krant, en de kat is het moeilijkst.',
      stages: [
        { kind: 'hold', target: loppersumAt('huis', 'De boekenkast'), mode: 'foot', radius: 16, time: 9, ticks: ['Boeken in kleine dozen, anders krijg je ze niet getild.', 'De laatste plank.'], label: 'Pak de boeken in kleine dozen', say: 'Boeken in kleine dozen. Blijf bij de kast staan tot hij leeg is.' },
        { kind: 'hold', target: loppersumAt('huis', 'De keuken'), mode: 'foot', radius: 16, time: 9, ticks: ['Het servies in de krant.', 'De laatste kop.'], label: 'Pak het servies in de krant', say: 'Breekbaar in de krant. Blijf in de keuken staan tot de kasten leeg zijn.' },
        { kind: 'scene', target: loppersumAt('huis', 'De la'), label: 'Een foto in de la', kicker: 'Loppersum', script: { ids: ['M27.2'] }, cast: [{ key: 'willemien', pose: 'hips', at: [2.4, 0.8] }] },
        // V3c (#1460, aanbeveling eigenaar): licht spel in Deel 4. De kat is drie rondes op de maat; een misser kost alleen
        // een regel op de uitslag (geen failAt), het verhaal gaat altijd door.
        {
          kind: 'timing', kicker: 'De kat', help: 'druk als hij even stilzit', goodAt: 2, tagGood: 'kat-mand', tagLow: 'kat-rondje',
          label: 'Zet de kat in de mand', say: 'De kat wil nergens in. Wacht tot hij even stilzit, en dan het deurtje dicht.',
          rounds: [
            { text: 'Hij zit op de vensterbank en kijkt naar buiten.', speed: 0.7, zone: [0.36, 0.64], ok: 'Je hebt hem. Hij weet het nog niet.', bad: 'Hij springt over de bank.' },
            { text: 'De mand staat open. Hij snuffelt eraan.', speed: 0.8, zone: [0.38, 0.62], ok: 'Voorpoten erin.', bad: 'Hij loopt achteruit de gang in.' },
            { text: 'Nog één staart.', speed: 0.9, zone: [0.4, 0.6], ok: 'Deurtje dicht. Hij miauwt één keer, beledigd.', bad: 'Willemien lokt hem met een stukje kaas. Deurtje dicht.' },
          ],
        },
        { kind: 'goto', target: loppersumAt('bus', 'De verhuisbus'), mode: 'foot', radius: 8, stop: 0.6, label: 'Draag de laatste doos naar de verhuisbus', say: 'De dozen staan klaar. Naar de verhuisbus voor het huis.' },
      ],
    },
    {
      // M28 De wisselwoning (Tammo, Loppersum): the removal van, slowly, to the temporary homes at the edge of the village
      type: 'stages',
      label: 'De wisselwoning',
      intro: ['Willemien zit voorin met de kat op schoot. De dozen staan achterin.', 'Rij de verhuisbus rustig naar de wisselwoning aan de rand van het dorp. Rustig: niet om de spullen, om haar.'],
      outro: 'De wisselwoning, een plantje in de vensterbank en een kat die het niks vindt.',
      timeLimit: null,
      reward: 400,
      costRow: ['Gebracht', 'Zes dozen en een plantje, naar de wisselwoning'],
      // V3c (#1460, aanbeveling eigenaar): licht spel in Deel 4. De meter van de eierrit (M09) met de dozen van Willemien:
      // hard remmen, stoten of boven 30 km/u schuift er iets achterin. Geen failAt: het kost niets, je ziet het alleen.
      eggs: { from: 1, count: 6, rough: { speed: 8.4, per: 0.45 }, vracht: {
        meervoud: 'dozen', meter: 'dozenmeter', breekt: 'schuiven de dozen achterin',
        krak: 'Achterin schuift een doos. Willemien kijkt even om.', nogeen: 'Rinkel. Dat was het servies in de krant.', laatste: 'Willemien zegt niks. De kat ook niet.',
        label: 'Dozen', icoon: 'pakje', rit: 'Verhuisrit',
        ritUitleg: 'Rustig rijden; hard remmen of stoten laat de dozen schuiven.', remUitleg: 'Rem vroeg en rustig; een klap schuift de dozen.',
      } },
      vehicle: 'car',
      vehicleName: 'de verhuisbus',
      vehicleModel: VAN,
      vehicleFail: { gone: 'de verhuisbus is foetsie', wrecked: 'de verhuisbus is afgeschreven', left: 'je liet de verhuisbus staan, met Willemien erin' },
      lazyStart: true,
      start: spotOf(LOPPERSUM, 'bus'),
      say: 'De verhuisbus staat voor het huis. Willemien zit al voorin.',
      stages: [
        { kind: 'board', label: 'Stap in de verhuisbus', say: 'Instappen, Tammo rijdt. Rustig.' },
        { kind: 'goto', target: loppersumAt('wissel', 'De wisselwoning', { snap: 'drive' }), mode: 'vehicle', radius: 22, stop: 1, label: 'Rij rustig naar de wisselwoning aan de rand van het dorp', say: 'Rustig rijden. Niet om de spullen, om Willemien.', talk: { ids: ['M28.2'], delay: 2 } },
      ],
    },
    {
      // M29 Terug (Tessa, Loppersum): the house is ready; a party on the yard, the photo in the hallway
      type: 'stages',
      label: 'Terug',
      intro: ['Het huis in Loppersum is klaar. Willemien is terug, en de buurt zet tafels op het erf.', 'Zet de tafels neer, loop rond op het feest en kijk waar de foto hangt.'],
      outro: 'Willemien is thuis. Eén keer zeggen is genoeg.',
      timeLimit: null,
      reward: 500,
      costRow: ['Thuis', 'Willemien is terug in haar huis; de foto hangt in de gang'],
      onFoot: true,
      start: spotOf(LOPPERSUM, 'erf'),
      say: 'Een buurtfeest op het erf in Loppersum. Rikus staat bij zijn busje.',
      stages: [
        { kind: 'hold', target: loppersumAt('erf', 'Het erf'), mode: 'foot', radius: 16, time: 9, ticks: ['De eerste tafel staat. De boer zet hem weer anders.', 'Nog één tafel.'], label: 'Zet de tafels op het erf', say: 'Tafels op het erf. Blijf staan tot ze goed staan, de boer helpt mee.' },
        // De lange tafel (eigenaar 10-12): de enige keuze in het verhaal, zonder gevolg. Willemien reageert kort; geen tag, geen
        // vlag, geen tijd en geen fout antwoord, het feest en de rest van de missie zijn voor elke keuze hetzelfde. Samen spelen:
        // de groep stemt (#686, stagechoice.js), een gast leest Willemiens antwoord in het paneel (docs/COOP-GAST.md).
        {
          kind: 'choice', kicker: 'De lange tafel', label: 'Kies waar de lange tafel komt',
          rounds: [
            { who: 'Willemien', text: 'De lange tafel nog. Waar moet die staan?', options: [
              { label: 'Voor het huis', replyWho: 'Willemien', reply: 'Voor het huis. Dan zien ze dat het er weer staat.' },
              { label: 'Onder de boom', replyWho: 'Willemien', reply: 'Onder de boom. Daar zaten we vroeger ook altijd.' },
              { label: 'Midden op het erf', replyWho: 'Willemien', reply: 'Midden op het erf. Dan hoeft niemand te roepen.' },
            ] },
          ],
        },
        { kind: 'scene', target: loppersumAt('erf', 'Het feest'), label: 'Het buurtfeest', kicker: 'Loppersum', script: { ids: ['M29.2'] }, cast: [{ key: 'willemien', pose: 'hips', at: [2.6, 0.8] }, { key: 'buurvrouw', pose: 'arms', at: [3.2, -1.4] }, { key: 'boer', pose: 'hips', at: [-3, 1.6] }, { key: 'rikus', pose: 'hips', at: [-3.4, -1.8] }] },
        { kind: 'goto', target: loppersumAt('huis', 'De gang'), mode: 'foot', radius: 8, stop: 0.8, label: 'Loop naar de gang: daar hangt de foto', say: 'De foto hangt in de gang. Waar je hem ziet als je weggaat, en als je terugkomt.' },
      ],
    },
    {
      // M30 Het proefbeleg (Tessa leads, Bourtange): the rehearsal of next year's siege; seven friends, four fronts, three bastions, cardboard
      type: 'stages',
      label: 'Het proefbeleg',
      intro: ['Berend wil één proefbeleg van de vesting Bourtange, met alle vrienden van Oma. Hij wil weten hoe winnen voelt, waar niemand het ziet.', 'Leid het proefbeleg: de gracht, de ophaalbrug en drie bolwerken. Plant op elk bolwerk de kartonnen vlag.'],
      outro: 'De vesting is genomen, door een leger van karton, meel en duiven. Berend zegt dat winnen verkeerd voelt.',
      timeLimit: null,
      reward: 1500,
      costRow: ['Gewonnen', 'Het proefbeleg van Bourtange, voor het eerst door de belegeraar'],
      onFoot: true,
      start: spotOf(BOURTANGE, 'hooiberg'),
      say: 'Een hooiberg op de heide ten noorden van Vesting Bourtange. Berend staat bij een kaart met bierviltjes.',
      stages: [
        { kind: 'goto', target: bourtangeAt('gracht', 'De gracht'), mode: 'foot', radius: 10, label: 'Naar de gracht van de vesting', say: 'Aanvallen. Eerst de gracht: Lammert zet de sluis open, Klaas vaart.' },
        { kind: 'scene', target: bourtangeAt('gracht', 'De gracht'), label: 'De gracht', kicker: 'De gracht van Bourtange', script: { ids: ['M30.2'] }, cast: [{ key: 'jelle', pose: 'hips', at: [3.4, 1.2] }] },
        { kind: 'goto', target: bourtangeAt('brug', 'De ophaalbrug'), mode: 'foot', radius: 7, label: 'Naar de ophaalbrug', say: 'Wubbo staat bij de lier. Hij opent een tel te vroeg.' },
        { kind: 'scene', target: bourtangeAt('brug', 'De ophaalbrug'), label: 'De ophaalbrug', kicker: 'De ophaalbrug', script: { ids: ['M30.3'] }, cast: [{ key: 'wubbo', pose: 'point', at: [2.6, 0.6] }, { key: 'berend', pose: 'arms', at: [3.4, -1.6] }] },
        { kind: 'goto', posten: 'bolwerken', target: bourtangeAt('bolwerk1', 'Het eerste bolwerk'), mode: 'foot', radius: 9, label: 'Naar het eerste bolwerk, Roelfien strooit meel', say: 'Boven jullie komt meel. Hoofd omlaag, naar het eerste bolwerk.' },
        { kind: 'hold', posten: 'bolwerken', target: bourtangeAt('bolwerk1', 'Het eerste bolwerk'), mode: 'foot', radius: 9, time: 8, ticks: ['Een witte wolk. De vlag staat bijna.', 'Nog even.'],
          fireworks: { every: [2.6, 4.2], hit: 1.9, cost: 2, hitText: 'Een zak meel van Roelfien, recht op je hoed. Even liggen, dan de vlag weer op.' },
          label: 'Plant de vlag op het eerste bolwerk', say: 'Blijf op het bolwerk staan tot de vlag staat. Kijk omhoog: waar het meel valt, sta jij niet.', talk: { ids: ['M30.4'], from: 0, to: 1, delay: 1.5 } },
        { kind: 'goto', posten: 'bolwerken', target: bourtangeAt('bolwerk2', 'Het tweede bolwerk'), mode: 'foot', radius: 9, label: 'Naar het tweede bolwerk, Tammo en de duiven', say: 'Het tweede bolwerk. De duiven luisteren naar Tammo.' },
        { kind: 'hold', posten: 'bolwerken', target: bourtangeAt('bolwerk2', 'Het tweede bolwerk'), mode: 'foot', radius: 9, time: 8, ticks: ['Duiven op de hoeden. Er is een duif op een hoed.', 'Nog even.'],
          fireworks: { every: [2.4, 4.0], hit: 1.9, cost: 2, hitText: 'Een zwerm duiven duikt op je hoed. Even liggen, dan de vlag weer op.' },
          label: 'Plant de vlag op het tweede bolwerk', say: 'Blijf op het bolwerk staan tot de vlag staat. De duiven duiken waar je stilstaat.', talk: { ids: ['M30.4'], from: 1, to: 2, delay: 1.5 } },
        { kind: 'goto', posten: 'bolwerken', target: bourtangeAt('bolwerk3', 'Het derde bolwerk'), mode: 'foot', radius: 9, label: 'Naar het derde bolwerk, Tinus trekt de toren', say: 'Het derde bolwerk. Tinus trekt de toren, Durk en Douwe duwen het kanon om.' },
        { kind: 'hold', posten: 'bolwerken', target: bourtangeAt('bolwerk3', 'Het derde bolwerk'), mode: 'foot', radius: 9, time: 8, ticks: ['De toren leunt. Hij leunt goed.', 'Nog even.'],
          fireworks: { every: [2.2, 3.8], hit: 1.9, cost: 2, hitText: 'Een kartonnen kogel van Durk en Douwe. Even liggen, dan de vlag weer op.' },
          label: 'Plant de vlag op het derde bolwerk', say: 'Blijf op het bolwerk staan tot de laatste vlag staat. Durk en Douwe schieten met karton.', talk: { ids: ['M30.4'], from: 2, delay: 1.5 } },
        // de poort: Berend rijdt binnen en jij houdt hem open. Het derde bolwerk ligt binnen de vesting (F3h, #1485): de GPS-route is ca. 190 m,
        // de looproute ca. 170 m. 90 s is ruim (2,1 m/s over de GPS-route, een stevige wandeling), Uitdagend (77 s) vraagt 2,5 m/s; de klok
        // volgt de moeilijkheid (stageLimit). F3c had 150 s voor de 580 m om de vesting heen, toen het bolwerk nog buiten de gracht lag.
        { kind: 'goto', target: bourtangeAt('poort', 'De poort'), mode: 'foot', radius: 9, limit: 90, late: 'Berend stond met zijn bakkie voor een dichte poort en toeterde drie keer',
          label: 'Naar de poort: Berend rijdt binnen', say: 'Drie vlaggen. Naar de poort en houd hem open: Berend rijdt zo binnen.' },
        { kind: 'scene', target: bourtangeAt('poort', 'De poort'), label: 'De poort', kicker: 'De poort van Bourtange', script: { ids: ['M30.5'] }, cast: [{ key: 'berend', pose: 'arms', at: [3.2, 1.0] }, { key: 'jelle', pose: 'hips', at: [-3.4, -1.4] }] },
        { kind: 'goto', target: bourtangeAt('plein', 'De snackwagen'), mode: 'foot', radius: 9, stop: 0.8, label: 'Naar de snackwagen op het plein', say: 'De snackwagen staat open. Iedereen eet eierballen op de wal.' },
      ],
    },
  ];
}

// --- AAA-upgrade van akte 6 (AAA-upgradeplan, M27 tot M30) ----------------------------------------------------------------
// Dezelfde bouwstenen als akte 4 en 5 (missions_akte45.js): een regelkaart per stap (regelkaart.js), een wachtfiguur bij het
// wachten (wachtprops.js), aankleding om het doel (missiedecor.js) en stings (`aaa: true`). Alleen data: stappen, ids, volgorde en
// beloning blijven zoals ze waren (saves), en niets kan hier mislukken of pijn doen (de serie is warm en stil).
//
// Samen spelen (M27 tot M30): een verhaalmissie is van wie het spel opende; een gast kiest bij Meedoen? (J of N, geen antwoord is
// nee). Regelkaart, wachtfiguur, aankleding en sting zijn lokaal beeld en geluid bij de speler die de stap draait: er gaat niets
// over het net en er wordt niets in beloning of voortgang geschreven (per speler, #429). Wie wegvalt of later aansluit mist alleen
// beeld; de stap blijft bij wie de missie opende (coopmissie.js).
const stap = (icoon, label) => ({ icoon, label });
const stappen = (label, klaar, lijst, extra = {}) => ({ type: 'stappen', inv: { label, klaar, stappen: lijst }, ...extra });
const teller = (label, rest, extra = {}) => ({ type: 'teller', inv: { rest, totaal: rest, label }, ...extra });
const wijzer = (label, afstand, tekst, extra = {}) => ({ type: 'wijzer', inv: { afstand, hoek: 0, label }, tekst, ...extra });

const INPAKKEN = [stap('pakje', 'Boeken in kleine dozen'), stap('pakje', 'Servies in de krant'), stap('hart', 'De kat in de mand')];
const BOLWERKEN = [stap('hand', 'Eerste bolwerk'), stap('hand', 'Tweede bolwerk'), stap('hand', 'Derde bolwerk')];

// Elke kaart heeft een doel en hoogstens drie regels; "afloop" zegt eerst wat er gebeurt (niets ergs: de serie is warm).
export const KAARTEN_AKTE6 = {
  M27: {
    boeken: { doel: 'Pak de boeken in kleine dozen', afloop: 'er is geen tijd en niets gaat stuk: blijf bij de kast staan',
      regels: [stappen('Inpakken', 0, INPAKKEN, { na: 5, duur: 9 }), teller('Boeken', 9, { na: 16, duur: 6 })] },
    servies: { doel: 'Pak het servies in de krant', afloop: 'niets gaat stuk, de krant doet het werk',
      regels: [stappen('Inpakken', 1, INPAKKEN, { na: 4, duur: 8 }), teller('Servies', 9, { na: 14, duur: 6 })] },
    bus: { doel: 'Draag de laatste doos naar de verhuisbus', afloop: 'dit is het laatste stuk, er volgt geen straf',
      regels: [wijzer('De verhuisbus', 36, 'De bus staat vlak voor het huis.', { na: 4, duur: 8 })] },
  },
  M28: {
    rit: { doel: 'Rij de verhuisbus rustig naar de wisselwoning', afloop: 'wordt de bus afgeschreven of laat je hem staan, dan begin je de rit opnieuw',
      regels: [stappen('De rit', 0, [stap('hand', 'Instappen'), stap('hart', 'Rustig rijden: voor Willemien'), stap('pijl', 'De wisselwoning')], { na: 5, duur: 9 }),
        wijzer('De wisselwoning', 320, 'De wisselwoning ligt aan de rand van het dorp.', { na: 16, duur: 8 }),
        // V3c (#1460): de dozen achterin (de meter van de eierrit); de regel komt bij de eerste stoot
        { type: 'voorraad', inv: { heel: 6, totaal: 6, icoon: 'pakje', label: 'Dozen' }, bij: 'eierstoot', duur: 8 }] },
  },
  M29: {
    erf: { doel: 'Zet de tafels op het erf', afloop: 'er is geen tijd en niets te verliezen: het is een feest',
      regels: [stappen('Het feest', 0, [stap('pakje', 'Tafels neerzetten'), stap('hart', 'Rondlopen op het feest'), stap('pijl', 'De foto in de gang')], { na: 5, duur: 9 }), teller('Tafels', 9, { na: 16, duur: 6 })] },
    gang: { doel: 'Loop naar de gang: daar hangt de foto', afloop: 'dit is het laatste stuk',
      regels: [wijzer('De gang', 40, 'Het huis staat aan de Hofstraat, vlak bij het erf.', { na: 4, duur: 8 })] },
  },
  M30: {
    gracht: { doel: 'Leid het proefbeleg: eerst de gracht, dan de ophaalbrug', afloop: 'niets kan misgaan: het is theater van karton, meel en duiven',
      regels: [stappen('Het proefbeleg', 0, [stap('pijl', 'Gracht en ophaalbrug'), stap('hand', 'Drie bolwerken, drie vlaggen'), stap('hart', 'De poort en de frituur')], { na: 6, duur: 9 })] },
    brug: { doel: 'Naar de ophaalbrug: Wubbo opent een tel te vroeg',
      regels: [wijzer('De ophaalbrug', 81, 'De ophaalbrug ligt bij de Friesche Poort.', { na: 5, duur: 8 })] },
    bolwerk1: { doel: 'Naar het eerste bolwerk: boven je komt meel', afloop: 'meel is zacht: het kost je alleen even tijd',
      regels: [stappen('Drie vlaggen', 0, BOLWERKEN, { na: 5, duur: 8 }), wijzer('Eerste bolwerk', 85, 'Hoofd omlaag, het bolwerk ligt aan de oostkant.', { na: 14, duur: 7 })] },
    vlag1: { doel: 'Plant de vlag op het eerste bolwerk',
      regels: [teller('Vlag', 8, { tekst: 'Blijf op het bolwerk, maar stap opzij waar het naar beneden komt.', na: 2, duur: 7 })] },
    bolwerk2: { doel: 'Naar het tweede bolwerk: de duiven luisteren naar Tammo',
      regels: [stappen('Drie vlaggen', 1, BOLWERKEN, { na: 5, duur: 8 })] },
    vlag2: { doel: 'Plant de vlag op het tweede bolwerk',
      regels: [teller('Vlag', 8, { tekst: 'Blijf op het bolwerk, maar stap opzij waar het naar beneden komt.', na: 2, duur: 7 })] },
    bolwerk3: { doel: 'Naar het derde bolwerk: Tinus trekt de toren',
      regels: [stappen('Drie vlaggen', 2, BOLWERKEN, { na: 5, duur: 8 })] },
    vlag3: { doel: 'Plant de vlag op het derde bolwerk',
      regels: [teller('Vlag', 8, { tekst: 'Blijf op het bolwerk, maar stap opzij waar het naar beneden komt.', na: 2, duur: 7 })] },
    poort: { doel: 'Naar de poort: Berend rijdt binnen', druk: 'voor Berend er is', afloop: 'te laat: Berend staat voor een dichte poort',
      regels: [wijzer('De poort', 182, 'Drie vlaggen staan. De poort ligt aan de zuidkant.', { na: 5, duur: 8 })] },
    plein: { doel: 'Naar de snackwagen op het plein', afloop: 'dit is het laatste stuk: eierballen op de wal',
      regels: [wijzer('De snackwagen', 96, 'De frituur staat op het Marktplein.', { na: 4, duur: 8 })] },
  },
};

// Wachtfiguren: wie er staat te wachten terwijl jij inpakt, het feest opbouwt of de vlag plant. Elke figuur kiest zijn kleren zelf
// (wachtprops.js); de prop zegt wat er naast hem staat.
export const WACHT_AKTE6 = {
  M27: { boeken: { figuur: true, prop: 'kist', seed: 0.14 }, servies: { figuur: true, prop: 'krant', seed: 0.38 }, kat: { figuur: true, prop: 'plant', seed: 0.66 } },
  M29: { erf: { figuur: true, prop: 'koffie', seed: 0.29 } },
  M30: { vlag1: { figuur: true, prop: 'ton', seed: 0.23 }, vlag2: { figuur: true, prop: 'bank', seed: 0.49 }, vlag3: { figuur: true, prop: 'kist', seed: 0.81 } },
};

// Aankleding (missiedecor.js, lokale maten: along is de looprichting van de speler, side naar rechts). De buren bij de wisselwoning,
// het buurtfeest op het erf, en het proefbeleg als lichte variant van de naspeling (M20): "waar niemand het ziet", dus een
// toeschouwer en wat karton, geen publiek. De props van het proefbeleg staan dicht bij de speler (hoogstens 6 m) zodat ze op de
// oever blijven en niet in de gracht.
export const PLAN_WISSELWONING = {
  props: [
    { kind: 'kist', along: 4.5, side: 3.6, a: 0.3 },
    { kind: 'kist', along: 5.4, side: 4.4, a: -0.4 },
    { kind: 'bank', along: 6, side: -4.5, a: 0.2 },
    { kind: 'banner', along: 9, side: 0, a: 0, title: 'WISSELWONING', sub: 'Pruimenhof: voorlopig thuis' },
  ],
  people: [
    { look: { shirt: 0x5c6f8a, skin: 0xf1c9a5, seed: 8801, variant: 'female', hairStyle: 'bun', extra: { age: 'old' } }, along: 5, side: -1.6, a: Math.PI, anim: 'wave' },
    { look: { shirt: 0x6a4a2a, skin: 0xd9a06e, seed: 8802, variant: 'male' }, along: 6.5, side: 2.2, a: Math.PI, anim: 'wave' },
    { look: { shirt: 0x3f8a52, skin: 0xa9744a, seed: 8803, variant: 'female' }, along: 7.2, side: -3.2, a: Math.PI, anim: 'talk' },
    { look: { shirt: 0xc8552e, skin: 0xf1c9a5, seed: 8804, variant: 'male' }, along: 4, side: 5.6, a: -1.2, anim: 'idle' },
  ],
};
export const PLAN_ERF = {
  props: [
    { kind: 'jurytafel', along: 6, side: -3, a: Math.PI },
    { kind: 'jurytafel', along: 7.6, side: 3.6, a: Math.PI },
    { kind: 'bank', along: 4.5, side: -7, a: 1.4 },
    { kind: 'vaandel', along: 9, side: -7, a: 0 },
    { kind: 'vaandel', along: 9, side: 7, a: 0 },
    { kind: 'banner', along: 12, side: 0, a: 0, title: 'WELKOM THUIS, WILLEMIEN', sub: 'Het buurtfeest op het erf' },
  ],
  people: [
    { look: { shirt: 0x5c6f8a, skin: 0xf1c9a5, seed: 8811, variant: 'female', hairStyle: 'bun', extra: { age: 'old' } }, along: 5.2, side: 0.4, a: Math.PI, anim: 'cheer' },
    { look: { shirt: 0x3f8a52, skin: 0xa9744a, seed: 8812, variant: 'female' }, along: 6.4, side: -5.2, a: 1.2, anim: 'talk' },
    { look: { shirt: 0x6a4a2a, skin: 0xd9a06e, seed: 8813, variant: 'male' }, along: 7, side: 5.6, a: -1.3, anim: 'point' },
  ],
  crowd: { shape: 'ring', x: 8, y: 0, radius: 7, depth: 2.5, count: 10, gapA: Math.PI, gapW: 1.0 },
};
export const PLAN_PROEFBELEG = {
  props: [
    { kind: 'kist', along: 4.5, side: 4, a: 0.4 },
    { kind: 'ton', along: 5.2, side: 4.9, a: 0 },
    { kind: 'vaandel', along: 6, side: -4.2, a: 0 },
    { kind: 'banner', along: 8, side: 0, a: 0, title: 'PROEFBELEG', sub: 'Karton, meel en duiven' },
  ],
  people: [
    { look: { shirt: 0x7a3a2a, skin: 0xd9a06e, seed: 8821, variant: 'male' }, along: 5.6, side: 3, a: -0.6, anim: 'cheer' },
  ],
};
// Het slot van het verhaal (M30, #955): de snackwagen staat open op de wal bij de poort. De vrienden van Oma eten eierballen, Jelle
// zit natgeregend in een deken, Berend telt nog steeds en niemand staat stil. Een warm, rustig feest: geen publiek, geen jury,
// alleen de mensen die de hele zomer meededen. Lichter van toon dan het plein van M26: hier wordt niets beoordeeld.
export const PLAN_SLOTFEEST = {
  props: [
    { kind: 'bank', along: 4.5, side: -4, a: 1.2 },
    { kind: 'bank', along: 6.2, side: 4.4, a: -1.2 },
    { kind: 'ton', along: 5, side: 1.6, a: 0 },
    { kind: 'kist', along: 7.4, side: -1.2, a: 0.3 },
    { kind: 'vaandel', along: 9, side: -6.4, a: 0 },
    { kind: 'vaandel', along: 9, side: 6.4, a: 0 },
    { kind: 'banner', along: 11, side: 0, a: 0, title: 'EIERBALLEN OP DE WAL', sub: 'De vesting is genomen, de frituur is open' },
  ],
  people: [
    { look: { shirt: 0x7a3a2a, skin: 0xd9a06e, seed: 8831, variant: 'male' }, along: 5.2, side: -2.4, a: Math.PI * 0.8, anim: 'cheer' },
    { look: { shirt: 0x3f8a52, skin: 0xa9744a, seed: 8832, variant: 'female' }, along: 6.6, side: 3, a: -2.4, anim: 'talk' },
    { look: { shirt: 0x2f6fb0, skin: 0xf1c9a5, seed: 8833, variant: 'male' }, along: 7.6, side: -4.8, a: 0.6, anim: 'wave' },
    { look: { shirt: 0x8a4a8a, skin: 0xf1c9a5, seed: 8834, variant: 'female', hairStyle: 'bun', extra: { age: 'old' } }, along: 4.2, side: 3.4, a: -2.6, anim: 'talk' },
    { look: { shirt: 0xe0b93a, skin: 0xd9a06e, seed: 8835, variant: 'male' }, along: 8.4, side: 2.2, a: -3, anim: 'point' },
    { look: { shirt: 0x555f6e, skin: 0xa9744a, seed: 8836, variant: 'female' }, along: 6, side: -6, a: 1.2, anim: 'idle' },
  ],
};
export const PLANNEN_AKTE6 = { wisselwoning: PLAN_WISSELWONING, erf: PLAN_ERF, proefbeleg: PLAN_PROEFBELEG, slotfeest: PLAN_SLOTFEEST };
for (const [kind, plan] of Object.entries(PLANNEN_AKTE6)) registreerAankleding(kind, plan);

// Zet de aankleding van akte 6 op de defs. `list` is de lijst van missions.js (na applyNieuw); een missie of stap die er niet
// (meer) is, wordt overgeslagen.
export function applyAkte6(list) {
  const by = (label) => list.find((d) => d.label === label);
  const vind = (def, soort, re, nr = 0) => (def && Array.isArray(def.stages) ? def.stages.filter((s) => s && s.kind === soort && re.test(s.label || ''))[nr] : null) || null;
  const zet = (s, veld) => { if (s) Object.assign(s, veld); return !!s; };
  const K = KAARTEN_AKTE6, W = WACHT_AKTE6;

  // M27 Inpakken: een kaart en een wachtfiguur bij elke inpakstap (de kat, het servies in de krant). De drie inpakstappen spelen in de
  // binnenset `woonkamer` met Willemien (variant `inpakken`); past de kamer niet op die plek, dan blijft het buiten bij het huis.
  const m27 = by('Inpakken');
  if (m27 && m27.stages) {
    m27.aaa = true;
    zet(vind(m27, 'hold', /boeken in kleine dozen/), { kaart: K.M27.boeken, wacht: { ...W.M27.boeken }, set: 'woonkamer', setVariant: 'inpakken' });
    zet(vind(m27, 'hold', /servies in de krant/), { kaart: K.M27.servies, wacht: { ...W.M27.servies }, set: 'woonkamer', setVariant: 'inpakken' });
    // V3c (#1460): de kat is een timing (eigen paneel, geen regelkaart), in dezelfde kamer en met dezelfde wachtfiguur
    zet(vind(m27, 'timing', /kat in de mand/), { wacht: { ...W.M27.kat }, set: 'woonkamer', setVariant: 'inpakken' });
    zet(vind(m27, 'goto', /verhuisbus/), { kaart: K.M27.bus });
    // AAA (binnenmissies): een korte beat in elke inpakstap en een nasleep; alleen beeld, geen invloed op klok of beloning
    zet(vind(m27, 'hold', /boeken in kleine dozen/), { beats: [{ na: 3, tekst: 'Willemien: Dit boek heb ik nooit gelezen. Het gaat toch mee.', sting: 'stap' }] });
    zet(vind(m27, 'hold', /servies in de krant/), { beats: [{ na: 3, tekst: 'Een kop valt niet kapot. Willemien kijkt je dankbaar aan.', sting: 'stap' }] });
    m27.nasleep = ['De dozen staan in de bus. Willemien telt ze twee keer, de kat een keer.'];
  }

  // M28 De wisselwoning: een kaart bij de rit en de buren die bij de wisselwoning staan te zwaaien.
  const m28 = by('De wisselwoning');
  if (m28 && m28.stages) {
    m28.aaa = true;
    zet(vind(m28, 'goto', /wisselwoning/), { kaart: K.M28.rit, dressing: 'wisselwoning' });
  }

  // M29 Terug: het erf met tafels en buren, Willemien zelf, en een wachtfiguur met koffie bij het opzetten.
  const m29 = by('Terug');
  if (m29 && m29.stages) {
    m29.aaa = true;
    zet(vind(m29, 'hold', /tafels op het erf/), { kaart: K.M29.erf, wacht: { ...W.M29.erf }, dressing: 'erf' });
    zet(vind(m29, 'scene', /buurtfeest/i), { dressing: 'erf' });
    zet(vind(m29, 'goto', /gang/), { kaart: K.M29.gang });
  }

  // M30 Het proefbeleg: de lichte variant van de naspeling, een kaart per soort stap en een wachtfiguur bij elke vlag.
  const m30 = by('Het proefbeleg');
  if (m30 && m30.stages) {
    m30.aaa = true;
    m30.slotSting = 'geslaagd_groot'; // het slot van het verhaal: een groot slotakkoord en een nasleep na de afloop (missions.js)
    m30.nasleep = ['De zon zakt achter de wal van Bourtange. De vesting is genomen, door een leger van karton.', 'Thuis is waar de kar staat.'];
    const lichter = (s) => zet(s, { dressing: 'proefbeleg' });
    zet(vind(m30, 'goto', /gracht van de vesting/), { kaart: K.M30.gracht });
    zet(vind(m30, 'goto', /ophaalbrug/), { kaart: K.M30.brug });
    zet(vind(m30, 'goto', /eerste bolwerk/), { kaart: K.M30.bolwerk1 });
    lichter(vind(m30, 'hold', /vlag op het eerste/));
    zet(vind(m30, 'hold', /vlag op het eerste/), { kaart: K.M30.vlag1, wacht: { ...W.M30.vlag1 } });
    zet(vind(m30, 'goto', /tweede bolwerk/), { kaart: K.M30.bolwerk2 });
    lichter(vind(m30, 'hold', /vlag op het tweede/));
    zet(vind(m30, 'hold', /vlag op het tweede/), { kaart: K.M30.vlag2, wacht: { ...W.M30.vlag2 } });
    zet(vind(m30, 'goto', /derde bolwerk/), { kaart: K.M30.bolwerk3 });
    lichter(vind(m30, 'hold', /vlag op het derde/));
    zet(vind(m30, 'hold', /vlag op het derde/), { kaart: K.M30.vlag3, wacht: { ...W.M30.vlag3 } });
    zet(vind(m30, 'goto', /poort: Berend/), { kaart: K.M30.poort });
    zet(vind(m30, 'goto', /snackwagen/), { kaart: K.M30.plein, dressing: 'slotfeest' }); // het slot: de vrienden op de wal, de frituur open
    // de poort: na de scène blijft een groot beeld hangen met de slotgedachte van Berend (alleen tekst, orbitcamera van missions.js)
    zet(vind(m30, 'scene', /^De poort$/), { big: 'Gewonnen. Het voelt verkeerd.' });
    for (const re of [/^De gracht$/, /^De ophaalbrug$/, /^De poort$/]) lichter(vind(m30, 'scene', re));
  }
}
