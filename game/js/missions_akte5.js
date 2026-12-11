// Act 5 "Ontzet" of the new story arc (docs/verhaal/nieuw/05-akte5.md, 09-script-akte5.md; #163): the new defs
// 'luik' (M22) and 'colonne' (M23), and how the arc restages the defs it shares with the old one:
// 'vlag' (M24), 'bod' (M25) and 'ontzet' (M26, the finale). Kept out of missions_nieuw.js so the four acts
// built side by side do not share a block. Stage fields beyond missions.js's own:
//   bake    { recipe: 'practice'|'contest', rounds }   the baking round (bakeround.js)
//   convoy  { first, limoAfter }                       the column of Oma's friends follows you (convoy.js)
//   mud                                                 a hold or goto where the car sinks in the mud (speed drops)
//   keep    chase: the chased car stays where it is (the finale's limo is nobody's mission car)
//   swarm.script { ids, from, to }                      the pigeons' lines from script.json
// Places: Zuidhorn and Aduard are the real villages (game coordinates from their lat/lon, AANNAME ±60 m,
// snapped to the road at run time); Tinus' schuur is a spot on the edge of Zuidhorn, not a real farm.

import { wgsToWorld } from './rdnew.js';
import { identityModel } from './vehicle_identity.js';
const ZUIDHORN = [-10732.8, -3017.02];
const SCHUUR = [ZUIDHORN[0] + 250, ZUIDHORN[1] - 150];
const MODDER = [ZUIDHORN[0] + 430, ZUIDHORN[1] - 240];
// the drive test: a slalom through the mud, left of the straight line and then right of it
// F3i (kwaliteitsronde 0.70, besluit coördinator): de tweede bocht ligt aan de weg. De achtervolger rijdt alleen over wegen; met een
// tweede bocht midden in het weiland reed hij om, verscheen hij 100 tot 140 m verderop en raakte hij je na een paar tellen kwijt. Nu
// loopt het stuk met Durk en Douwe over de straat langs het weiland (eerste bocht -> zijstraat -> de doorgaande weg) en komen ze uit
// de straat achter de eerste bocht (DURK_VAN). Gemeten op de echte kaart: scripts/m22_slalom_test.mjs.
const SLALOM = [[SCHUUR[0] + 79, SCHUUR[1] - 0], [SCHUUR[0] + 138, SCHUUR[1] - 66]];
const DURK_VAN = [SCHUUR[0] + 119, SCHUUR[1] + 32];
// the bridge on the way to the city: Wubbo's moment. F3r (#1460): de beweegbare brug in de Zuiderweg over het Hoendiep, midden in
// Hoogkerk en op de weg van Aduard naar de stad (de noordkant). Het oude punt (53.2106, 6.4930) lag 1,2 km westelijk naast de route:
// de tweede etappe reed er heen en de derde weer terug (GPS 7,6 + 7,2 km, nu 6,4 + 6,1 km)
const HOOGKERK = wgsToWorld(53.2161, 6.5006);
const ADUARD = wgsToWorld(53.256, 6.460);   // the village node (it was an estimate 1.6 km off)
const MARKT = { landmark: 'Grote Markt', off: [20, -5], snap: 'walk' };
// Oma Trijntje's kitchen at the Noorderhaven (the end of the old H12 lane)
const KEUKEN = [-289.25, -106.7];
// the notary in the Oude Boteringestraat (nummer negen): the first point of the old chase route
const NOTARIS = [-61.63, -38.94];

export function buildAkte5Defs({ map, walk, drive }) {
  const schuur = walk(SCHUUR[0], SCHUUR[1]);
  return [
    {
      // M22 Een luik erin: Henk builds the hatch, the mud proves the axle, Tinus' tractor pulls the car out, the evening in the barn
      mid: 'luik',
      type: 'stages',
      label: 'Een luik erin',
      intro: ['Tinus\' schuur bij Zuidhorn. Henk heeft een luik en een koekje. Eén.', 'Doel: bouw een luik in de Escapade. Rij hem de modder in om te laten zien dat de achteras het houdt. Tinus trekt hem er daarna uit.'],
      outro: 'De Escapade is de snackwagen. Nog geen bal. Mem en Oma hebben de vrienden gebeld: samen naar de Grote Markt.',
      timeLimit: null,
      reward: 500, // audit speelbaarheid 23-11: zeven speelbare stappen, was 300
      costRow: ['Gevolg', 'Het luik is betaald met het horloge van Tammo\'s opa'],
      vehicle: 'car',
      heroCar: true,
      start: schuur,
      vehicleFail: { gone: 'de Escapade is foetsie, en Henk had net het luik erin', wrecked: 'de Escapade is afgeschreven. Dit is geen karaktertrek meer', left: 'je liet de Escapade in de modder staan. Tinus trekt alleen wat vastzit' },
      say: 'Blijf bij de wagen: Henk bouwt het luik in.',
      stages: [
        {
          kind: 'hold', dressing: 'schuur', target: { at: SCHUUR, snap: 'walk', label: 'Tinus\' schuur' }, radius: 16, time: 6, mode: 'any',
          label: 'Laat Henk het luik inbouwen: blijf bij de wagen', say: 'Henk zaagt een gat in de zijkant. Blijf bij de wagen tot het luik erin zit.',
          ticks: ['Henk zaagt een gat in de zijkant.', 'Het luik past. Het is blauw.'],
        },
        {
          kind: 'scene', dressing: 'schuur', label: 'Het luik zit erin', target: { at: SCHUUR, snap: 'walk' }, kicker: 'Tinus\' schuur', script: { ids: ['M22.2'] },
          cast: [{ key: 'henk', pose: 'hips', at: [2.8, 1.0] }, { key: 'tinus', pose: 'arms', at: [3.4, -1.6] }],
        },
        { kind: 'board', label: 'Stap in de Escapade', say: 'Instappen. Tinus wijst naar het weiland: de modder wacht.' },
        {
          kind: 'goto', target: { at: SLALOM[0], snap: 'drive', label: 'Eerste bocht' }, mode: 'vehicle', radius: 20, stop: 0, mud: true,
          label: 'Rijproef: slalom door de modder, eerst links', say: 'Gas, sturen, niet vastlopen. Henk wil zien dat de achteras het houdt.',
        },
        {
          // V3d (#1460, aanbeveling eigenaar): Durk en Douwe willen de Escapade nog een keer; ze rijden in Jelles trekker-limo
          // achter je aan (de achtervolger van M10). Blijf voor: zitten ze vijf tellen op je bumper (op Standaard; de stand schaalt het,
          // missions.js pursuerCaughtFor), dan begint de proef opnieuw. F3g: drie tellen was in de modder te streng (je zakt weg en remt in de bocht).
          kind: 'goto', target: { at: SLALOM[1], snap: 'drive', label: 'Tweede bocht' }, mode: 'vehicle', radius: 20, stop: 0, mud: true,
          label: 'Rijproef: blijf Durk en Douwe voor', say: 'Durk en Douwe in Jelles limo! Houd de snelheid erin en blijf ze voor.',
          pursuer: {
            model: identityModel('jelle_limo'), name: 'Durk en Douwe', from: DURK_VAN, behind: 35, cruise: 13, caught: 6, caughtFor: 5, shake: 140, close: 20,
            fail: 'Durk en Douwe staan naast de Escapade. Ze willen hem weer. Opnieuw, en blijf ze voor',
            closeText: 'Durk en Douwe zitten op je bumper!', lostText: 'Durk en Douwe rijden zich vast in de berm.',
          },
        },
        {
          kind: 'goto', target: { at: MODDER, snap: 'drive', label: 'De modder' }, mode: 'vehicle', radius: 24, stop: 0,
          label: 'Rij de Escapade de modder in tot hij vastzit', say: 'Rij hem de modder in. Als de achteras het houdt, houdt hij het ook op de Grote Markt.',
          talk: { ids: ['M22.3'], from: 0, to: 4, delay: 1.5 }, mud: true,
        },
        {
          // #962: het loswippen is een korte actie-QTE (drie rondes) zonder failAt:
          // een misser kost de tag en een tel, maar Tinus trekt de wagen er altijd uit.
          // stuck in the mud: not a wait but a rocking rhythm; Tinus pulls on the beat (the tags only colour the mission's own report)
          kind: 'timing', kicker: 'Los uit de modder', help: 'wip op het ritme', goodAt: 2, tagGood: 'modder-los', tagLow: 'modder-traag',
          label: 'Zit vast: wip de wagen los terwijl Tinus trekt', say: 'Vast. Tinus haakt de trekker aan: wip mee op het ritme, druk als de streep in het groen is.',
          talk: { ids: ['M22.3'], from: 4, delay: 1.5 },
          rounds: [
            { text: 'Gas, terug, gas: de trekker trekt mee.', speed: 0.7, zone: [0.34, 0.66], ok: 'De wielen pakken even.', bad: 'De wielen slippen door.' },
            { text: 'Nog een keer, harder.', speed: 0.85, zone: [0.38, 0.62], ok: 'De Escapade komt een stuk los.', bad: 'Hij zakt weer weg.' },
            { text: 'De laatste ruk.', speed: 1.0, zone: [0.4, 0.6], ok: 'Los! De as houdt het.', bad: 'Net niet. Tinus trekt hem er toch uit.' },
          ],
        },
        {
          kind: 'scene', label: 'De schuur, \'s avonds', target: { at: SCHUUR, snap: 'walk' }, kicker: 'Tinus\' schuur', title: 'Een thuis met wielen',
          script: { ids: ['M22.4'] }, cast: [],
        },
      ],
    },
    {
      // M23 De colonne: Oma's friends follow you from Tinus' barn to the Grote Markt; Jelle's limo and his bridge permits try to split them
      mid: 'colonne',
      type: 'stages',
      label: 'De colonne',
      intro: ['Alle vrienden van Oma staan klaar bij Tinus\' schuur: een scooter, een bus, een trekker, een bakkie en een rubberboot op een aanhanger.', 'Doel: rijd voorop naar de Grote Markt en houd de colonne (de rij voertuigen) bij elkaar. Jelle probeert de colonne te splitsen.'],
      outro: 'De colonne staat op de Grote Markt. Allemaal.',
      timeLimit: null,
      reward: 500,
      costRow: ['Gevolg', 'Jelle stuurt een rekening voor een evenement zonder vergunning'],
      vehicle: 'car',
      heroCar: true,
      start: schuur,
      vehicleFail: { gone: 'de snackwagen is foetsie, en de colonne wacht op niemand', wrecked: 'de snackwagen is afgeschreven. De colonne rijdt zonder leider', left: 'je liet de snackwagen achter. De colonne volgt een lege wagen' },
      say: 'Rij voorop. De colonne volgt zolang je hem niet kwijtraakt.',
      // the ally you ride next to decides how Jelle's limo gets held up here and which street closes in M26 (remembered: 'keuze:bond-...')
      remember: ['bond-bus', 'bond-trekker', 'bond-scooter'],
      tagAdjust: { 'bond-trekker': 100 },
      tagRows: { 'bond-bus': ['Bondgenoot', 'Wubbo\'s bus: de limo komt een minuut later'], 'bond-trekker': ['Bondgenoot', 'Tinus\' trekker: de zwaarste straatafsluiting van het Ontzet'], 'bond-scooter': ['Bondgenoot', 'Geesjes scooter: de limo mist de steegjes'] },
      stages: [
        {
          kind: 'choice', kicker: 'De colonne', label: 'Kies wie naast de snackwagen rijdt', say: 'Eén vriend rijdt vlak naast jullie en houdt Jelle bezig. Wie? 1 tot en met 3.',
          rounds: [
            { who: 'Tessa', text: 'Alle vrienden rijden mee, maar één rijdt naast ons. Wie neemt Jelles limo voor zijn rekening?', options: [
              { label: 'Wubbo, met de bus.', tag: 'bond-bus', reply: 'Wubbo: "Een bus is breed. Ik zet hem dwars als het moet."' },
              { label: 'Tinus, met de trekker.', tag: 'bond-trekker', reply: 'Tinus: "Ik trek hem weg." Hij zegt altijd hetzelfde, maar het klopt.' },
              { label: 'Geesje, met de scooter.', tag: 'bond-scooter', reply: 'Geesje: "Ik ken elk steegje. Hij is sneller dan hij lijkt, hè, mijn scooter."' },
            ] },
          ],
        },
        {
          kind: 'scene', label: 'Wie rijdt naast jullie', target: schuur, kicker: 'Tinus\' schuur', script: { ids: ['M23.6'] },
          scriptIf: [{ tag: 'bond-bus', ids: ['M23.6'] }, { tag: 'bond-trekker', ids: ['M23.7'] }, { tag: 'bond-scooter', ids: ['M23.8'] }],
          cast: [{ key: 'wubbo', pose: 'hips', at: [3.0, 1.4] }, { key: 'tinus', pose: 'hips', at: [3.2, -0.2] }, { key: 'geesje', pose: 'arms', at: [3.0, -1.6] }],
        },
        { kind: 'board', label: 'Stap in de snackwagen', say: 'Instappen. Tessa zei: wij voorop.' },
        {
          // besluit eigenaar 11-12: een etappe in 4 tot 6 minuten. Na skipAhead.after seconden rijden springt de colonne naar keep meter voor
          // het doel (missions.js skipAhead); gemeten met scripts/aiopts_sim_test.mjs (m23) op de echte kaart
          kind: 'convoy', first: true, carHint: 'Stap weer in de snackwagen: de colonne volgt de wagen.', limoAfter: 30, limoAfterIf: { 'bond-bus': 60, 'bond-scooter': 45 }, target: { at: ADUARD, snap: 'drive', label: 'Aduard' }, radius: 45, mode: 'vehicle',
          skipAhead: { after: 75, keep: 1800, text: 'De colonne rijdt door. Aduard komt in zicht.' },
          label: 'Rij voorop naar Aduard, houd de colonne bijeen', say: 'Rij voorop naar Aduard. Wie te ver achterblijft, valt weg: wacht op ze.',
          talk: { ids: ['M23.2'], delay: 6 }, lost: 'de colonne is uiteengevallen',
        },
        {
          kind: 'scene', label: 'Durk en Douwe lopen over', target: { at: ADUARD, snap: 'walk' }, kicker: 'Aduard', script: { ids: ['M23.3'] },
          cast: [{ key: 'durk', pose: 'arms', at: [3.4, 1.4] }, { key: 'douwe', pose: 'arms', at: [3.4, -1.4] }],
        },
        {
          kind: 'convoy', carHint: 'Stap weer in de snackwagen: de colonne volgt de wagen.', target: { at: HOOGKERK, snap: 'drive', label: 'Hoogkerk' }, radius: 45, mode: 'vehicle',
          skipAhead: { after: 75, keep: 2000, text: 'De colonne rijdt door. De brug bij Hoogkerk komt in zicht.' },
          label: 'Rij met de colonne naar de brug bij Hoogkerk', say: 'Wubbo opent de brug op afstand, met zijn sleutel, voor de colonne. Niet te hard, de aanhanger met de rubberboot moet er ook onderdoor.', lost: 'de colonne is uiteengevallen',
        },
        {
          kind: 'convoy', carHint: 'Stap weer in de snackwagen: de colonne volgt de wagen.', target: { landmark: 'Grote Markt', off: [20, -5], snap: 'drive' }, radius: 30, mode: 'vehicle',
          skipAhead: { after: 75, keep: 1400, text: 'De colonne rijdt door. De Grote Markt komt in zicht.' },
          label: 'Rij met de colonne de Grote Markt op', say: 'Nog vijf kilometer. De hele colonne, de Grote Markt op.', lost: 'de colonne is uiteengevallen',
        },
      ],
    },
  ];
}

// How act 5 stages the defs it shares with the old arc (called at the end of applyNieuw).
const JURY = [{ key: 'berend', pose: 'hips', at: [3.0, 1.5] }, { key: 'mem', pose: 'hips', at: [2.2, -1.4] }, { key: 'trijntje', pose: 'arms', at: [1.6, -2.6] }, { key: 'jelle', pose: 'hips', at: [3.6, -0.6] }, { key: 'jurylid', pose: 'arms', at: [4.2, 1.0] }];
// de uitslag (28-11): Hoofdagent Wolthuis leest Jelles verordening voor, Hayo Prins de omroeper leest zijn laatste besluit voor
const JURY_UITSLAG = [...JURY, { key: 'hilda', pose: 'arms', at: [4.0, -1.8] }, { key: 'hayo', pose: 'hips', at: [5.2, 0.2] }];

export function applyAkte5(list) {
  const by = (label) => list.find((d) => d.label === label);
  const walkAt = (at) => ({ at, snap: 'walk' });

  const vlag = by('Er hangt iets Fries aan d\'Olle Grieze');
  if (vlag) {
    // the intro scene is the story intro (M24.1): the flag is shown when the pigeon stage starts; the fall is the last scene (M24.3)
    const pig = vlag.stages.find((q) => q.kind === 'pigeon');
    const drop = vlag.stages.find((q) => q.dropFlag);
    pig.label = 'Pik de vijf touwen van Jelles vlag door';
    pig.talk = { ids: ['M24.2'], delay: 14 };
    // #962: de windvlaag was een timing-QTE boven de toren; het verhaal van de
    // laatste touwen zit al in de duifstap en de valscène (M24.3). De duif die
    // alle vijf touwen doorpikt levert de uitkomst van de windstap: de vlag valt
    // naast de kraam. Geen extra QTE meer, wel dezelfde beloning.
    pig.tag = 'vlag-top';
    drop.script = { ids: ['M24.3'] };
    drop.lines = [];
    vlag.stages = [pig, drop];
    vlag.tagAdjust = { 'vlag-top': 100 };
    vlag.tagRows = { 'vlag-top': ['Wind', 'De vlag viel naast de kraam'] };
    // besluit eigenaar 11-12: M24 heeft geen tijdsdruk. Geen tijdslimiet en geen venster (missionwindow.js): de duif zoekt in zijn eigen
    // tempo de vijf touwen. Het venster van G3 B2 (de wind, twee minuten plus één uitstel) is eruit; scripts/missionwindow_test.mjs.
    vlag.timeLimit = null;
    delete vlag.window;
    delete vlag.windows;
    vlag.intro = ['Er hangt een reuzenvlag aan de Martinitoren, precies boven de plek van de snackwagen.', 'Doel: pik als duif de vijf touwen van de vlag door.'];
    vlag.outro = 'De vlag ligt op de keien. Heel Grunn klapte voor een duif.';
    vlag.costRow = ['Gevolg', 'Tammo is Stads held. Jelle zag het vanuit de menigte'];
  }

  const bod = by('Het bod viel tegen');
  if (bod) {
    const keuken = { at: KEUKEN, snap: 'walk', label: 'Oma\'s keuken' };
    delete bod.eggs;
    bod.start = { ...bod.start, x: KEUKEN[0], y: KEUKEN[1], road: null };
    bod.timeLimit = null;
    bod.intro = ['Oma\'s keuken aan de Noorderhaven. Morgen is het Ontzet.', 'Doel: bak een oefenronde eierballen met alle vijf ingrediënten. Daarna komt Jelle met een bod.'];
    bod.outro = 'Jelles bod is afgewezen. Morgen bakken we op het Ontzet.';
    bod.costRow = ['Tip van Sjabbe', 'Morgen om drie uur schrijft Jelle zich in bij de notaris'];
    bod.say = 'Bak in Oma\'s keuken: ei, zout, grof meel, vet en mosterd.';
    bod.stages = [
      {
        // #956: het oefenen en het bod spelen in Oma's keuken (omakeuken3d.js), niet op
        // een plek in de open lucht; de keuken houdt de speler bij het fornuis.
        // eigenaar 10-12 (geen keuze in M25, wel meer bakspel): drie ballen; de laatste zoals morgen op het Ontzet, zonder
        // de mosterd (die zit dan in de saus), zodat de speler het verschil hier oefent en niet pas bij de jury
        kind: 'bake', set: 'omakeuken', recipe: 'practice', rounds: 3, lastRecipe: 'contest', lastText: 'Laatste bal zoals morgen op het Ontzet: zonder de mosterd, die gaat in de saus.', farHint: 'Terug naar het fornuis. De eierballen wachten niet.', target: keuken, radius: 40, mode: 'foot',
        label: 'Bak een oefenronde met alle vijf ingrediënten', say: 'Oma\'s volgorde: eerst het ei, dan het zout, dan het grove meel, het vet en de mosterd. Toetsen 1 tot en met 5.',
        talk: { ids: ['M25.2'], delay: 4 },
      },
      {
        kind: 'scene', label: 'Het bod', target: keuken, kicker: 'Oma\'s keuken', script: { ids: ['M25.3'] },
        cast: [{ key: 'jelle', pose: 'hips', at: [3.0, 0.8] }, { key: 'trijntje', pose: 'arms', at: [-2.2, 1.5] }, { key: 'mem', pose: 'hips', at: [-2.4, -1.2] }],
      },
    ];
  }

  const ontzet = by('Ontzet, net als in 1672');
  if (ontzet) {
    const stalls = { landmark: 'Grote Markt', off: [20, -5], snap: 'walk' };
    const fire = ontzet.stages.find((q) => q.kind === 'hold');
    const chase = ontzet.stages.find((q) => q.kind === 'chase');
    ontzet.intro = ['Gronings Ontzet, vrijdag 28 augustus. De beste eierbal wint de standplaats; de Gouden Eierbal gaat terug naar het museum.', 'Doel: bak de Groningse eierbal en houd de kraam heel. Stop daarna Jelles limo voor drie uur bij de notaris. Laat dan de jury proeven.'];
    ontzet.outro = 'De jury koos de Groningse eierbal: vier tegen één. De snackwagen krijgt de standplaats.';
    ontzet.costRow = ['Gewonnen', 'De standplaats op de Vismarkt, en Gerda Terpstra op het bordje'];
    ontzet.heroCar = true;
    // the baking score decides how the jury votes (M26.10-12) and pays a bonus on the 4000
    ontzet.bakeBonus = { top: 600, goed: 200, mager: 0 };
    ontzet.tagAdjust = { 'duiven-top': 200, 'straten-dicht': 150 };
    ontzet.tagRows = { 'duiven-top': ['Duiven', 'De wolk stond precies voor de voorruit'], 'straten-dicht': ['Colonne', 'De bus, de trekker en de scooter sloten de straten af'] };
    // V3e (#1460): keuzes van eerder in het verhaal klinken door op de uitslag (zonder geld en zonder vertakking)
    ontzet.echoRows = [
      { argwaan2: ['Wiebelwerk', 'De beveiliging van Wiebelwerk staat in het publiek. Hij klapt niet.'], argwaan1: ['Wiebelwerk', 'De accountmanager staat in het publiek en noteert alles.'] },
      { bal: ['De wagon', 'Berend telt de kras van de wagon nog steeds.'], auto: ['De wagon', 'Geen kras op de Escapade. Berend vond niets om te tellen.'] },
    ];
    ontzet.bakeRows = { top: ['Jury', 'Vijf van de vijf: foutloos gebakken'], goed: ['Jury', 'Vier van de vijf'], mager: ['Jury', 'Drie van de vijf: rommelig gebakken'] };
    ontzet.start = { ...ontzet.start };
    fire.label = 'Houd de kraam heel tegen het vuurwerk';
    fire.talk = { ids: ['M26.3'], from: 5, delay: 2 };
    chase.label = 'Zet de snackwagen dwars voor Jelles limo';
    chase.say = 'Kwart voor drie. De limo rijdt naar de notaris: zet de wagen dwars in de straat, voor drie uur.';
    chase.vehicle = identityModel('jelle_limo', { maxSpeed: 28, accel: 6, brake: 14, turnRate: 2.1 });
    chase.name = 'Jelles limo';
    chase.cruise = 9;
    chase.lead = 30;
    chase.time = 70;
    chase.timeIf = { 'bond-bus': 82, 'bond-trekker': 90, 'bond-scooter': 78 };
    chase.keep = true;
    chase.route = [{ at: NOTARIS, r: 14 }];
    chase.flee = NOTARIS;
    chase.lost = 'Jelle is bij de notaris. Het is drie uur: plakje acht is van hem';
    chase.gone = 'de limo is foetsie';
    chase.burned = 'de limo staat in de fik. De koffer met de bal is zwart';
    chase.stopped = 'De limo staat vast, neus tegen het luik.';
    chase.swarm = { stall: stalls, near: 260, close: 45, closeFor: 20, script: { ids: ['M26.4'], from: 3, to: 7 } };
    chase.talk = { ids: ['M26.4'], from: 0, to: 3, delay: 1 };
    // #962: de duiven zijn geen timing-QTE meer. Tammo fluit in de achtervolging
    // (M26.4), de duivenwolk komt in de wereld neer (chase.swarm) en de tag
    // vertelt achteraf dat de wolk precies voor de voorruit stond.
    chase.tag = 'duiven-top';
    ontzet.stages = [
      {
        kind: 'bake', recipe: 'contest', rounds: 3, farHint: 'Terug naar de kraam. De eierballen wachten niet.', target: stalls, radius: 40, mode: 'foot',
        label: 'Bak drie rondes volgens Oma\'s recept', say: 'Oma\'s volgorde: ei, zout, grof meel, vet. Toetsen 1 tot en met 4. Gebruik alleen het grove meel: het fijne meel is Fries.',
        talk: { ids: ['M26.3'], from: 0, to: 5, delay: 3 },
      },
      fire,
      { kind: 'board', label: 'Stap in de snackwagen', say: 'Kwart voor drie. Instappen: de limo rijdt naar de notaris.' },
      {
        // #962: de straten werden met een timing-QTE afgesloten; het verhaal
        // zit al in de scène hieronder (M26.14-M26.16, één per bondgenoot).
        // De bondgenoot bepaalt nog steeds de tijd van de achtervolging en welke
        // straat er dicht is; de tag maakt de afloop zichtbaar in de uitslag.
        kind: 'scene', label: 'De straten zijn dicht', target: walkAt(NOTARIS), kicker: 'Oude Boteringestraat', script: { ids: ['M26.14'] },
        scriptIf: [{ tag: 'bond-trekker', ids: ['M26.15'] }, { tag: 'bond-scooter', ids: ['M26.16'] }, { tag: 'bond-bus', ids: ['M26.14'] }],
        tag: 'straten-dicht',
        cast: [{ key: 'wubbo', pose: 'hips', at: [3.0, 1.2] }, { key: 'tinus', pose: 'hips', at: [3.2, -0.2] }, { key: 'geesje', pose: 'arms', at: [3.0, -1.6] }],
      },
      chase,
      {
        kind: 'scene', label: 'Jelle in het water', target: walkAt(NOTARIS), kicker: 'Oude Boteringestraat', script: { ids: ['M26.4'], from: 7, to: 14 },
        cast: [{ key: 'jelle', pose: 'hips', at: [3.0, 1.2] }, { key: 'durk', pose: 'arms', at: [-3.2, 1.4] }, { key: 'douwe', pose: 'arms', at: [-3.2, -1.4] }],
      },
      {
        kind: 'scene', label: 'Mem', target: walkAt(NOTARIS), kicker: 'Oude Boteringestraat', script: { ids: ['M26.5'] },
        cast: [{ key: 'mem', pose: 'hips', at: [2.6, 0.4] }, { key: 'jelle', pose: 'hips', at: [3.4, -1.0] }],
      },
      {
        kind: 'choice', kicker: 'De jury op de Vismarkt', label: 'Beantwoord de vraag van de jury over de eierbal', say: 'Berend proeft voor het laatst. Zeg wat jullie bal Gronings maakt: 1 tot en met 3.',
        rounds: [
          { who: 'Berend', text: 'Wat maakt deze eierbal Gronings? Eén zin, en nog niet zeuren.', options: [
            { label: 'De korrel van het grove meel.', reply: 'Berend knikt langzaam. Hij schrijft niks op, dat is een goed teken.' },
            { label: 'Het fijne meel, heel glad.', ok: false, tag: 'fout1', reply: 'Berend: "Dat is Fries." Tessa schuift het meel snel weg.' },
            { label: 'Wij hebben een luik.', ok: false, tag: 'fout1', reply: 'Berend: "Een luik is geen smaak." Henk, achterin, knikt toch.' },
          ] },
          { who: 'Berend', text: 'En waarom moet de standplaats naar jullie?', options: [
            { label: 'Omdat Oma het zo maakt, en Mem er ook bij was.', reply: 'Mem kucht. Trijntje kijkt de andere kant op, tevreden.' },
            { label: 'Omdat Jelle een notaris heeft.', ok: false, tag: 'fout2', reply: 'Berend: "Daar stem ik niet op." Jelle slikt.' },
            { label: 'Omdat de friet erbij komt.', reply: 'Berend: "Friet erbij. Dat noteer ik." Het is een beetje een gok.' },
          ] },
        ],
      },
      {
        kind: 'scene', label: 'De jury', target: stalls, kicker: 'Gronings Ontzet', script: { ids: ['M26.6'] },
        cast: JURY,
      },
      {
        kind: 'scene', label: 'De stemming', target: stalls, kicker: 'Gronings Ontzet', script: { ids: ['M26.11'] },
        scriptTier: { top: ['M26.10'], goed: ['M26.11'], mager: ['M26.12'] }, cast: JURY,
      },
      // de uitslag (28-11): eerst de ontknoping uit Jelles eigen verordening (Hoofdagent Wolthuis leest voor), dan het besluit van de voorzitter (Hayo Prins); het slot van de uitslag (M26.18) speelt in de uitloop
      {
        kind: 'scene', label: 'De uitslag', target: stalls, kicker: 'Gronings Ontzet', script: { ids: ['M26.13'] },
        big: 'Gronings Ontzet: het plein klapt.', // het slot van het verhaal: na de scène blijft dit grote beeld hangen (orbitcamera, missions.js)
        cast: JURY_UITSLAG,
      },
    ];
  }
}
