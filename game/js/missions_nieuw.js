// The new story arc's missions (storyarc_nieuw.js, docs/verhaal/nieuw): its own defs, appended after the
// old ones in the order of MISSION_IDS (append-only: indices live in saves), and how the arc stages the
// defs it shares with the old one.
// Kept out of missions.js so the voice coverage (scripts/voicelines_collect.mjs reads that
// file) does not see their hint texts, which are text only.

import { buildAkte5Defs, applyAkte5 } from './missions_akte5.js';
import { identityModel } from './vehicle_identity.js';
import { wgsToWorld } from './rdnew.js';
import { ROOSTER } from './heliplan.js';
import { makeStrip } from './planecontrol.js';
import { M13_QUAY, M13_CRANE, M13_PAPERS, M13_LAMMERT, shiftM13Plan, applyM13Shift, m13DecisionReady } from './containerplan.js';
import { tileIndexOf } from './gdt.js';
import { applyPlekFix } from './missionplace.js';
import { applyAkte3 } from './missions_akte3.js'; // AAA akte 3: kaarten, wachtfiguren, aankleding
import { applyAkte34 } from './akte34_beats.js'; // AAA akte 3 en 4, tweede laag: openingsbeeld, beats, nasleep
import { applyAkte45 } from './missions_akte45.js'; // AAA akte 4 en 5: kaarten, wachtfiguren, aankleding
import { BEREND_BAKKIE } from './berend_bakkie.js';
import { applyAkte12 } from './missions_akte12.js'; // AAA akte 1 en 2: aankleding bij start en doel

// A spot in the province by latitude/longitude plus metres east/south (province roads are not in the city map: no road snapping).
const spotAt = (lat, lon, dx = 0, dy = 0) => { const [x, y] = wgsToWorld(lat, lon); return { x: x + dx, y: y + dy, road: null }; };

// M13 (#1035): staan de tegels rond het plan in het geheugen en is er een plek van het plan weg, water, gebouw of spoor,
// dan gaat het hele plan naar de dichtstbijzijnde plek waar alles vrij is (de missiestappen delen die verschuiving).
// Zonder tegels in het geheugen oordelen we niet, zodat een gast die later laadt niet anders kiest dan de host.
function snapM13Spots(map, def) {
  if (!map || !map.resident || !def) return;
  const before = [M13_QUAY, M13_CRANE, M13_PAPERS, M13_LAMMERT].map((p) => ({ x: p.x, y: p.y }));
  // alleen op voltooide rijen en over de hele zoekstraal (containerplan.js m13DecisionReady): host en gast beslissen op dezelfde gegevens
  if (!before.every((p) => m13DecisionReady(map, p, tileIndexOf))) return;
  const shift = shiftM13Plan(map);
  if (!shift) return;
  applyM13Shift(shift);
  const move = (t) => { if (t && before.some((b) => Math.abs(b.x - t.x) < 1e-6 && Math.abs(b.y - t.y) < 1e-6)) { t.x += shift.dx; t.y += shift.dy; } };
  move(def.start);
  for (const st of def.stages || []) move(st.target);
}

// M14: the finish at the sluis of Delfzijl and the start about 8 km back towards the Eemshaven, on the Bredeweg near Bierum
// (the straight line used to put the marker 93 m into a polder field, OSM check: scripts/akte3_plekken_test.mjs)
const DIJK_SLUIS = spotAt(53.3245, 6.9270, -2.5, -1.6); // #1035: de plek stond in het sluiswater; 3 m naar de kant (missieprop-audit)
const DIJK_START = spotAt(53.39008, 6.87444);

// M15: the grass strip of Roelfien near Midwolda (Oldambt), pointing at the kermis of Winschoten, and a spot relative to that kermis
const kermisAt = (dx, dy) => { const p = spotAt(53.1444, 7.0356, dx, dy); return { x: p.x, y: p.y }; };
// 29-11 (melding eigenaar: "de vliegtuigmissie richting op een sloot, je moet meer ruimte hebben om op te stijgen"): op de tegels ligt een
// sloot 150 m na het begin van de oude strook, dus het toestel had 120 m aanloop terwijl een gewone start ca. 250 m nodig heeft (planeclear.js,
// scripts/world/plane_start_audit.mjs). De strook begint nu AIRSTRIP_AANLOOP m eerder, op vrij gras achter de oude start; de poort bij de paal
// en de rest van de route blijven waar ze waren (AIRSTRIP_OUD).
export const AIRSTRIP_AANLOOP = 200;
const AIRSTRIP_OUD = (() => { const a = spotAt(53.1990, 7.0150), k = spotAt(53.1444, 7.0356); return { x: a.x, y: a.y, heading: Math.atan2(k.y - a.y, k.x - a.x), length: 520 }; })();
export const AIRSTRIP_SPEC = { x: AIRSTRIP_OUD.x - Math.cos(AIRSTRIP_OUD.heading) * AIRSTRIP_AANLOOP, y: AIRSTRIP_OUD.y - Math.sin(AIRSTRIP_OUD.heading) * AIRSTRIP_AANLOOP, heading: AIRSTRIP_OUD.heading, length: AIRSTRIP_OUD.length + AIRSTRIP_AANLOOP };
const AIRSTRIP = makeStrip(AIRSTRIP_SPEC);

// The def pieces: walk(x, y) / drive(x, y) are missions.js's road spots.
import { buildAkte4Defs, applyAkte4 } from './missions_akte4.js';
import { buildAkte2Defs, applyAkte2 } from './missions_akte2.js';
import { buildAkte6Defs, applyAkte6 } from './missions_akte6.js';

export function buildNieuwDefs({ map, walk, drive, models = {} }) {
  const list = [];
  // Het Loket is het Stadhuis aan de Grote Markt (een echt loket in een kantoor; het Goudkantoor ernaast is een restaurant, #335):
  // de rij loopt buiten, voor de westgevel op het plein tussen het Goudkantoor en het Stadhuis. Vaste punten, op begaanbare grond gezet.
  const LOKET = { rij: [108, 108], A: [108, 96], C: [114, 122] };
  const loketAt = (dx, dy) => walk(LOKET.rij[0] + dx, LOKET.rij[1] + dy);
  const loket = (key, label) => ({ at: LOKET[key], snap: 'walk', label });
  list.push(
    {
      // M03 Het Loket: a queue puzzle on foot. Jelle bought the queue, so from his scene on the clock runs faster.
      type: 'stages',
      label: 'Het Loket',
      intro: ['Het Loket in het Stadhuis aan de Grote Markt: om twaalf uur sluit het loket, en het loket neemt alleen contant. Zonder werkbewijs mag niemand officieel werken.', 'De rij staat binnen in de hal. Trek een wachtnummer, haal formulier 14-B en de stempel, en haal je werkbewijs op. Voor twaalf uur.'],
      outro: 'Het werkbewijs is gestempeld: jullie mogen officieel werken. Nieuw doel: de Grote Markt, daar hoor je wat de stad doet.',
      // #664: geen ruime fail-timer meer; binnen een minuut is de medaille-eis (tag 'snel').
      timeLimit: null,
      medalTime: 180, // de klok loopt ook tijdens de gesprekken (ca. twee minuten); 1:00 haalde niemand
      tagRows: { snel: ['Medaille', 'Binnen 3:00: het Loket op tijd'] },
      tagAdjust: { snel: 40 },
      costRow: ['Leges werkbewijs', '-€150, contant betaald'],
      // #1615 (audit-fun 20, besluit 19-12): de leges blijven, maar de missie zegt nu waar ze voor betalen: het werkbewijs opent de bijbanen en de brommer
      nasleep: ['Honderdvijftig euro lichter, maar het werkbewijs is van jullie: nu mag je officieel bijbanen aannemen.', 'In de winkel wacht de brommer op je.'],
      reward: 0,
      onFoot: true,
      aaa: true, // AAA akte 1: een voltooide stap klinkt
      start: loketAt(-10, 14),
      stages: [
        { kind: 'goto', target: loket('rij', 'De hal van het Stadhuis'), mode: 'foot', radius: 5, stop: 0.8, label: 'Ga naar de hal van het Stadhuis', say: 'De rij staat binnen, achter de glazen deuren. Nummer 4117.' },
        // #956: het wachten op de rij, het gesprek met Jelle en het loket zelf spelen
        // in de hal van het Stadhuis (loket3d.js) in plaats van op het plein.
        {
          kind: 'hold', set: 'loket', target: loket('rij', 'Het Loket: wachtrij'), radius: 6, time: 5,
          ticks: ['Scherm: 4101. Nog zestien nummers.', 'Scherm: 4109. Bijna aan de beurt.'],
          label: 'Wacht in de rij tot je nummer komt', say: 'Blijf in de rij staan tot 4117 wordt omgeroepen.',
          // AAA akte 1: de vier delen van het loket in één regel, en dat het wachten vanzelf gaat
          kaart: {
            doel: 'Haal het werkbewijs bij het loket',
            druk: 'binnen drie minuten geeft een medaille',
            regels: [
              { type: 'stappen', inv: { label: 'Het loket', klaar: 0, stappen: [{ icoon: 'klok', label: 'Wacht in de rij' }, { icoon: 'pakje', label: 'Formulier 14-B' }, { icoon: 'hand', label: 'Stempel' }, { icoon: 'pakje', label: 'Werkbewijs' }] }, na: 3, duur: 8 },
            ],
          },
        },
        {
          kind: 'scene', label: 'Jelle', kicker: 'Het Loket', script: { ids: ['M03.2'] }, clock: 3,
          cast: [{ key: 'jelle', pose: 'hold', at: [2.6, 0.8] }, { key: 'bewaarder', pose: 'hips', at: [2.4, -1.5] }],
        },
        {
          // #962: de twee loketbezoeken zijn korte keuzes aan de balie, geen puzzel
          // met een afloop; een verkeerd antwoord is een gemeentegrap, geen mislukking.
          kind: 'choice', set: 'loket', kicker: 'Loket A', label: 'Haal formulier 14-B bij loket A',
          talk: { ids: ['M03.3'], from: 0, to: 4, delay: 1.2 },
          rounds: [
            { who: 'Loketbediende', text: 'Welk formulier had u nodig?', options: [
              { label: 'Formulier 14-B, in drievoud.', reply: 'In drievoud. Niet vouwen, dat staat er niet voor niets.' },
              { label: 'Formulier 14-B, maar dan gevouwen.', reply: 'Gevouwen? Dan is het formulier 14-C. Dat bestaat niet.' },
              { label: 'Het formulier van de fiets.', reply: 'Dat is loket B. Loket B is vandaag loket A.' },
            ] },
          ],
        },
        {
          kind: 'choice', set: 'loket', kicker: 'Loket C', label: 'Haal de stempel bij loket C',
          talk: { ids: ['M03.3'], from: 4, to: 7, delay: 1.2 },
          rounds: [
            { who: 'Loketbediende', text: 'En waar haalt u de stempel?', options: [
              { label: 'Bij loket C, naast de kopieermachine.', reply: 'De stempel is vanmiddag bij loket C. De kopieermachine is van niemand.' },
              { label: 'Bij loket B.', reply: 'Loket B is nu loket A. De stempel is bij C. Zo gaat dat hier.' },
              { label: 'Bij de bewaarder van de Gouden Eierbal.', reply: 'Die bewaart de bal, niet de stempel. Loket C.' },
            ] },
          ],
        },
        {
          kind: 'hold', set: 'loket', target: loket('rij', 'Het Loket: werkbewijs'), radius: 6, time: 4,
          ticks: ['Formulier 14-B, de stempel en honderdvijftig euro contant.', 'Gestempeld. Nummer 4117 is klaar.'],
          label: 'Haal het werkbewijs bij de balie', say: 'Alles bij elkaar: nu inschrijven, honderdvijftig euro contant.', pay: 150, paid: 'Leges werkbewijs', payShort: ' Tessa legt de rest bij.',
        },
      ],
    },
    {
      // M01 Nul krassen, vijftienhonderd punten: the stunt on the Grote Markt in Berend's bakkie, then the delivery (scratches count over both parts)
      type: 'deliver',
      label: 'Nul krassen, vijftienhonderd punten',
      triggerRadius: 6,
      intro: ['Je hebt uiterlijk morgen honderdvijftig euro nodig voor het werkbewijs bij Het Loket. Een streamer betaalt honderdvijftig voor stunts. Berend Bos betaalt vijftig voor zijn bakkie.', 'Doel: haal vijftienhonderd stuntpunten op de Grote Markt. Parasols en kliko\'s geven punten; krassen kosten je geld. Breng het bakkie daarna heel naar het Boterdiep.'],
      // S8c (#1484): de outro (M01.6) zegt "Eerst pinnen en inschrijven" en Tessa pint pas morgenochtend (M01.5), terwijl de volgende stap
      // de soep bij Beppe is (N3, sinds #1368 direct na M01: de eerste verkenning buiten de stad valt in het eerste uur). De eindkaart zegt
      // nu allebei, binnen de 14 woorden van kaartRegel.
      outro: "Pinnen kan pas morgen. Nieuw doel: soep eten in Beppe's huis aan de westrand.",
      timeLimit: 420, // stunt (ca. 2 tot 4 minuten, zie stuntscore.js) en daarna de rit naar het Boterdiep (ca. 1,5 minuut)
      timeUp: 'tijd op. Jelmers chat is al naar een kattenfilmpje en Berend wacht nog',
      vehicleFail: { gone: 'Berends bakkie is foetsie', wrecked: 'Berends bakkie is afgeschreven. Hij telde nul krassen, nu telt hij niks meer', left: 'je liet Berends bakkie staan. Hij telde nul krassen, geen parkeerbonnen' },
      reward: 200,
      scratchFine: 0.5,
      vehicleName: 'Berends bakkie',
      vehicleModel: { ...BEREND_BAKKIE }, // dezelfde bestelbus als de prop in de scène (#1437)
      destName: 'het Boterdiep',
      stunt: { center: { x: 168.69, y: 70.04 }, radius: 46, target: 1500, shield: 30, regels: 'm01' },
      // AAA akte 1: de regelkaart bij het begin (het doel, dan de tijd, dan de twee delen) en na de stunt een zin over het tweede deel
      kaart: {
        doel: 'Haal 1.500 stuntpunten op de Grote Markt, zonder krassen',
        druk: 'zeven minuten voor stunt en bezorging samen',
        afloop: 'krassen kosten je punten en geld',
        regels: [
          { type: 'teller', inv: { rest: 420, totaal: 420, label: 'Tijd' }, na: 9, duur: 6 },
          { type: 'stappen', inv: { label: 'Twee delen', klaar: 0, stappen: [{ icoon: 'parasol', label: 'Stunt: 1.500 punten' }, { icoon: 'auto', label: 'Bakkie heel naar het Boterdiep' }] }, na: 16, duur: 7 },
          { type: 'stappen', inv: { label: 'Twee delen', klaar: 1, stappen: [{ icoon: 'parasol', label: 'Stunt: 1.500 punten' }, { icoon: 'auto', label: 'Bakkie heel naar het Boterdiep' }] }, bij: 'stuntklaar', duur: 7 },
        ],
      },
      handBack: { how: 'drive', say: 'Berend pakt zijn sleutels terug en rijdt weg. Wij lopen, Tessa.' },
      start: drive(223.17, -30.52),
      dest: drive(-22.92, -491.56),
      say: 'Eerst de Grote Markt: vijftienhonderd stuntpunten, zonder krassen. Daarna het Boterdiep.',
    },
    {
      // M13 Het containerlabyrint: a sneak between the wind blades, cable drums and containers of the Eemshaven quay on the heist watchers;
      // the crane cabin is a place to keep still, no crane to drive. The places hang on one anchor (containerplan.js, #1035) and are
      // measured against the tiles (scripts/world/mission_prop_audit.mjs); snapSpots moves the whole plan to the nearest clear spot if not.
      // Kwaliteitsronde 0.70 (#1485): M13 was in 20 s klaar, alles passief op de sluiproutes na. Nu: een omheind labyrint van vier rijen
      // stapels met Lammert aan de andere kant, de kooi als timing (de speler kiest het moment, zoals de regie van M13.2 zegt en zoals de
      // gang van M18), de papieren als het tikspel van de stroomkast (drie zegels) en een klok op de terugweg (goto + limit).
      type: 'stages',
      label: 'Het containerlabyrint',
      intro: ["De Eemshaven, vannacht. Lammert, de havenmeester, wacht aan de kade, tussen de windmolenbladen en kabelrollen.", "Doel: zoek container 4471 onder de kabelrollen. Sluip langs de bewakers en camera's, verwissel de papieren en ga weg voordat het schip om zes uur vertrekt."],
      outro: 'De papieren zijn verwisseld. Het schip van Jelle vaart leeg weg.',
      timeLimit: 480,
      timeUp: 'het schip van zes uur is vertrokken, met container 4471 vol. Lammert schudt zijn hoofd',
      costRow: ['Gewonnen', 'Het schip van Jelle vaart leeg weg'],
      tagAdjust: { 'kooi-stil': 75 },
      tagRows: { 'kooi-stil': ['Kraankooi', 'Uit de kooi zonder dat de bewaker iets zag'], 'kooi-onrustig': ['Kraankooi', 'De bewaker keek omhoog, maar liep door'] },
      reward: 900,
      onFoot: true,
      heist: { bare: true },
      // F3c (#1485): "vannacht" en het schip van zes uur: de missie speelt in het donker. Na een reis of een sprong midden op de dag stond
      // de speler om 12 uur tussen de lampen van de bewakers; nu zet de start de klok op half twaalf 's avonds (missions.js def.night).
      night: 23.5,
      snapSpots: snapM13Spots,
      start: { ...M13_QUAY },
      stages: [
        { kind: 'goto', watch: { guards: 1, cameras: 1 }, target: { ...M13_CRANE, label: 'De kraan aan de kade' }, mode: 'foot', radius: 7,
          label: 'Sluip naar de kraan aan de kade', say: "Eerst de kraan: daarvan zien we welke container blauw is. Blijf uit de lichtbundels en de camera's." },
        // de kooi: drie keer het moment kiezen waarop de bewaker wegkijkt (een misser kost niets dan de tag, #962)
        { kind: 'timing', target: { ...M13_CRANE, label: 'De kraankooi' }, mode: 'foot', kicker: 'De kraankooi', help: 'druk als de bewaker wegkijkt',
          goodAt: 3, tagGood: 'kooi-stil', tagLow: 'kooi-onrustig',
          label: 'Klim uit de kraankooi als de bewaker wegkijkt', say: 'In de kooi van de kraan. Lammert belt: de bewaker kijkt bij elk piepje omhoog. Beweeg alleen als hij wegkijkt.', talk: { ids: ['M13.2'], to: 2, delay: 1.5 }, // alleen het begin: de kooi duurt een paar tellen (fase 3, #1485)
          rounds: [
            { text: 'De bewaker loopt onder de kooi door. Zijn lamp zwaait langs de kabels.', speed: 0.7, zone: [0.36, 0.64], ok: 'Je zakt een tree. Hij ziet niets.', bad: 'De ladder kraakt. Hij schijnt omhoog, ziet niets en loopt door.' },
            { text: 'Het eerste piepje. Hij kijkt omhoog en luistert.', speed: 0.85, zone: [0.4, 0.6], ok: 'Nog een tree, in de schaduw van de giek.', bad: 'Je schoen schuift over het rooster. Hij fronst.' },
            { text: 'Het tweede piepje. Hij draait zich om naar de kade.', speed: 1.0, zone: [0.42, 0.58], ok: 'Beneden, achter de poot van de kraan.', bad: 'Hij kijkt recht omhoog. Je houdt je adem in tot hij doorloopt.' },
          ] },
        { kind: 'goto', watch: { guards: 3, cameras: 1 }, target: { ...M13_PAPERS, label: 'Container 4471' }, mode: 'foot', radius: 5,
          label: 'Zoek de blauwe container 4471, achterste rij', say: 'Van boven zag je hem: de blauwe, achteraan, naast de rode. Door de stapels, uit de lampen.',
          // fase 3 (#1485): M13.2 duurt 22 s en de kooi een paar tellen; het gefluister na de kooi loopt hier door, tussen de stapels
          talk: { ids: ['M13.2'], from: 2, delay: 2 } },
        // de papieren: het tikspel van de stroomkast met de teksten van de zegels (heist.js H.paneel); de metgezel neemt het over na missers
        { kind: 'fuse', target: { ...M13_PAPERS, label: 'De deur van container 4471' }, mode: 'foot',
          paneel: { titel: 'Container 4471', sub: 'Zegel {n} van {t}: het oude zegel eraf, het nieuwe erop', klik: 'Klik. Zegel {n} van {t} zit, met het adres van Lammert.',
            mis: 'Het slot piept. Nog een keer, rustig.', hulp: 'Laat mij maar. Ik wissel de zegels wel.', plek: 'de deur van container 4471', klaar: 'De papieren zijn verwisseld.' },
          label: 'Verwissel de papieren van container 4471', say: 'Het papierenvak zit achter drie zegels. Op het juiste moment eraf, anders piept het slot.' },
        // de terugweg door het labyrint, tegen de klok van het schip
        { kind: 'goto', watch: { guards: 2, cameras: 0 }, target: { ...M13_LAMMERT, label: 'Lammert, aan de kade' }, mode: 'foot', radius: 7, checkpoint: true,
          limit: 90, late: 'het schip van zes uur gooide los voordat je bij Lammert was, met container 4471 aan boord',
          label: 'Terug naar Lammert, voor het schip losgooit', say: 'Klaar. Terug door de stapels naar Lammert: over anderhalve minuut gooit het schip los.' },
      ],
    },
    {
      // M14 De dijk: a race to the sluis of Delfzijl against Jelle's trekker-limo (with the deurwaarder). The limo follows the roads
      // like a chase vehicle (missions.js updateChaseRace); the places are guesses until the Eemsdelta tiles are seen.
      type: 'stages',
      label: 'De dijk',
      intro: ["Zaterdag, zonsopgang. Om acht uur legt Jelles deurwaarder beslag op de ligplaats van Lammerts woonschip in Delfzijl, met al het vet, de eieren en het zout van de vrienden van Oma erin.", "Wees eerder bij de sluis van Delfzijl dan de trekker-limo met de deurwaarder. De dijk is lang en er staan schapen op de weg."],
      outro: 'Wij waren eerst bij de sluis van Delfzijl. Het beslag mislukt: de voorraden zijn veilig.',
      timeLimit: null,
      reward: 1000,
      vehicle: 'car',
      snapStart: true,
      vehicleName: 'de auto van Lammert',
      handBack: { how: 'park', say: 'De auto blijft bij de sluis, Lammert regelt de rest. Wij gaan te voet verder.' },
      vehicleFail: { gone: 'de auto van Lammert is foetsie, en de limo rijdt door', wrecked: 'de auto van Lammert is afgeschreven. De dijk is lang als je loopt', left: 'je liet de auto staan. Lopend haal je de sluis niet voor acht uur' },
      costRow: ['Gered', 'De voorraden van de vrienden van Oma blijven in Delfzijl'],
      start: DIJK_START,
      stages: [
        { kind: 'board', label: 'Stap in de auto naast de trekker-limo', say: 'Instappen. De trekker-limo van Jelle staat al te ronken.' },
        {
          kind: 'chase', race: true, label: 'Wees eerder bij de sluis dan de deurwaarder',
          say: 'Naar de sluis van Delfzijl, over de dijk. Eerste aan de sluis houdt de voorraden. Let op de zijwind en de schapen.',
          finish: { ...DIJK_SLUIS, label: 'De sluis van Delfzijl' }, flee: [DIJK_SLUIS.x, DIJK_SLUIS.y], radius: 18, rivalRadius: 45,
          name: 'Jelles trekker-limo', lead: 30, cruise: 24, health: 400,
          vehicle: identityModel('jelle_limo', { maxSpeed: 27, accel: 5, brake: 12, turnRate: 1.5 }),
          talk: { ids: ['M14.2'], delay: 8 },
          won: 'Eerst bij de sluis! De deurwaarder staat met zijn map in de wind.',
          lost: 'Jelles deurwaarder was eerder bij de sluis. Het beslag is gelegd',
        },
      ],
    },
    {
      // M15 Laag over het graan: Roelfien's gewasspuiter (the plane of planeflight.js) on a strip in the Oldambt; low gates over the
      // kermis of Winschoten with the banner behind it (planestage.js). The strip near Oostwold is a guess until it is checked in OSM
      // (aeroway=aerodrome); no airfield is invented, the plane stands on a grass strip like Kist Kees at Eelde.
      type: 'stages',
      label: 'Laag over het graan',
      intro: ["Roelfien wacht bij haar graanveld bij Midwolda. Jelle geeft de juryleden op de kermis een gratis proeverij, en zo wil hij ze kopen.", "Doel: vlieg Roelfiens vliegtuigje laag over het graan en pik het spandoek op. Sleep het over de kermis. Houd de molen rechts en trek de neus pas omhoog na de kermis."],
      outro: 'Het spandoek hing boven de kermis. Twee juryleden stapten uit.',
      timeLimit: null,
      reward: 900,
      onFoot: true,
      start: { x: AIRSTRIP.point(24, 14).x, y: AIRSTRIP.point(24, 14).y, road: null },
      stages: [
        { kind: 'plane', strip: AIRSTRIP_SPEC, label: 'Stap in het vliegtuig van Roelfien', say: 'Roelfiens rode gewasspuiter staat op de strook. Instappen, Tessa stuurt.' },
        {
          kind: 'airgates', label: 'Laag over het graan, het spandoek over de kermis', banner: 'JELLE KOOPT DE JURY. LEVENSLANG EIERBALLEN',
          say: 'Opstijgen en laag over het graan. Eerst het spandoek aan de paal oppikken, dan naar de kermis van Winschoten.',
          high: 'te hoog: niemand ziet het spandoek', low: 'te laag: het spandoek en de wielen zitten in het graan', wide: 'de poort gemist: zo ziet de kermis het spandoek niet',
          crashed: 'het vliegtuig is neergestort. Roelfien is niet blij', talk: { ids: ['M15.2'], delay: 6 },
          gates: [
            { ...AIRSTRIP.point(AIRSTRIP_AANLOOP + 430), r: 80, lo: 3, hi: 45, banner: true, label: 'De paal met het spandoek', say: 'Spandoek opgepikt! Laag blijven, naar de kermis.' },
            { ...kermisAt(-120, -420), r: 80, lo: 15, hi: 75, label: 'Over de molen, hou hem rechts' },
            { ...kermisAt(-40, -60), r: 80, lo: 28, hi: 75, label: 'Over de kermis', say: 'Ze lezen het! Door de rij kramen.' },
            { ...kermisAt(70, 70), r: 80, lo: 28, hi: 75, label: 'Door de rij kramen' },
            { ...kermisAt(260, 260), r: 80, lo: 18, hi: 140, label: 'Trek op na de kermis', say: 'Voorbij de kermis. Nu terug naar de strook.' },
          ],
        },
        { kind: 'landplane', label: 'Land op de strook bij Roelfien', say: 'Terug naar de strook. Gas terug maar niet helemaal eraf (houd ongeveer 90 km/u aan), neus iets omlaag, en rem met Shift als je staat.', crashed: 'het vliegtuig is neergestort. Roelfien is niet blij' },
      ],
    },
  );
  // akte 4 (missions_akte4.js): bruggen, wiebelwerk, stoom, beleg, in the order of NEW_MISSION_IDS
  list.push(...buildAkte4Defs());
  list.push(...buildAkte5Defs({ map, walk, drive }));
  // akte 2 (missions_akte2.js): eieren, wierde, after the ids of acts 3 to 5 in NEW_MISSION_IDS
  list.push(...buildAkte2Defs({ models }));
  // Deel 4 (missions_akte6.js): inpakken, wisselwoning, terug, proefbeleg, after the ids of act 2
  list.push(...buildAkte6Defs());
  applyPlekFix(list); // #1035: grensgevallen van de missieprop-audit
  return list;
}

// How the new arc stages the defs it shares with the old one: which script scene is said where,
// the hints that named people who are not in this story, and what the story has dropped.
// Stage fields: script { ids, from, to } = the lines of a stage scene; talk { ids, from, to, delay } =
// subtitle talk while the stage runs (storytalk.js); radioScript = a radio fragment (storytext.js).
export function applyNieuw(list) {
  const by = (label) => list.find((d) => d.label === label);
  applyAkte4(list);
  applyAkte2(list);
  applyAkte12(list);
  const stageOf = (def, kind, n = 0) => def.stages.filter((q) => q.kind === kind)[n];
  const pin = by('Even pinnen');
  if (pin) {
    pin.stages[1].talk = { ids: ['M02.2'], delay: 1.5 };
    // the goal said aloud (#93): shake the police, then deliver
    pin.stages[1].label = 'Schud de politie af: rij een garage in';
    pin.stages[2].label = 'Breng de automaat naar Sjabbe (Pand & Poen)';
    // AAA akte 1: een voltooide stap klinkt, de garage krijgt een regelkaart en na vijftig seconden zoeken een hulpaanbod
    pin.aaa = true;
    pin.stages[1].kaart = {
      doel: 'Schud de politie af: rij een garage in',
      afloop: 'één ster is genoeg: een Garage Knalpot spuit je om (Spuit & Klaar) en de politie kent je auto niet meer',
      regels: [
        { type: 'stappen', inv: { label: 'Drie delen', klaar: 0, stappen: [{ icoon: 'auto', label: 'Garage in' }, { icoon: 'pakje', label: 'Nieuwe kleur' }, { icoon: 'hart', label: 'Naar Sjabbe' }] }, na: 8, duur: 7 },
        { type: 'wijzer', inv: { afstand: 300, hoek: 0, label: 'Garage' }, tekst: 'Sjabbe belt: Garage Knalpot staat op je kaart, daar zit Spuit & Klaar. Rij er gewoon in. Ik heb de poort al open.', na: 50, duur: 8 },
      ],
    };
  }
  const duif = by('Kieken van boven');
  if (duif) {
    duif.stages[0].talk = { ids: ['M04.2'], delay: 6 };
    // the goal said aloud, and the fuse box too (09-script: three cameras, two guards, a fuse box)
    duif.stages[0].label = 'Fotografeer 3 camera\'s, 2 bewakers, stroomkast';
    duif.stages[0].targets.push({ landmark: 'Groninger Museum', off: [-29, -38], label: 'De stroomkast achter de fietsenstalling' });
    // AAA akte 1: een voltooide stap klinkt en de regelkaart legt het fotograferen uit en telt mee (meldRegelkaart 'foto4' en 'foto6')
    duif.aaa = true;
    duif.stages[0].kaart = {
      doel: 'Fotografeer alles wat het museum bewaakt',
      druk: 'binnen drie minuten geeft een medaille',
      regels: [
        { type: 'stappen', inv: { label: 'Zo fotografeer je', klaar: 0, stappen: [{ icoon: 'pijl', label: 'Vlieg erheen' }, { icoon: 'klok', label: 'Zweef even stil' }, { icoon: 'hart', label: 'Klik, op de foto' }] }, na: 10, duur: 8 },
        { type: 'stappen', inv: { label: 'Voortgang', klaar: 1, stappen: [{ icoon: 'hart', label: 'Vliegles' }, { icoon: 'hart', label: 'Camera\'s en bewakers' }, { icoon: 'hart', label: 'Stroomkast' }] }, tekst: 'Meer dan de helft staat op de foto. Nog drie.', bij: 'foto4', duur: 6 },
        { type: 'stappen', inv: { label: 'Voortgang', klaar: 2, stappen: [{ icoon: 'hart', label: 'Vliegles' }, { icoon: 'hart', label: 'Camera\'s en bewakers' }, { icoon: 'hart', label: 'Stroomkast' }] }, tekst: 'Nog één foto en je bent klaar.', bij: 'foto6', duur: 6 },
      ],
    };
    // #664: ook hier geen ruime fail-timer; binnen een minuut is de medaille-eis (tag 'snel').
    duif.timeLimit = null;
    duif.medalTime = 180;
    duif.tagRows = { ...(duif.tagRows || {}), snel: ['Medaille', 'Binnen 3:00: alle foto\'s'] };
    duif.tagAdjust = { ...(duif.tagAdjust || {}), snel: 40 };
  }
  const kei = by('Wind tegen, beide kanten op');
  // what each mission leaves you with, on the success card (#147): the clue or the consequence
  if (duif) duif.costRow = ['Ontdekt', 'Bewaker twee krijgt een eierbal voor zijn koekje'];
  if (kei) kei.costRow = ['Tip van Sjoerd', 'Om twaalf uur gaan de camera\'s drie minuten uit'];
  if (pin) pin.costRow = ['Ontdekt', 'De reuzen werken voor Jelle Terpstra'];
  const kraak = by('Het museum stond er al zo');
  if (kraak) kraak.costRow = ['Gevolg', 'De politie zoekt twee mensen in het zwart'];
  if (kei) kei.timeUp = 'tijd op. De eerstejaars zitten al aan de bar';
  if (pin) pin.vehicleFail = { gone: 'de auto met de automaat is foetsie, en de pas ook', wrecked: 'de auto met de automaat is afgeschreven. Sjabbe kan alleen openen wat heel is', left: 'je liet de automaat staan. Zonder automaat geen pas' };
  if (kei) kei.say = 'Podium in de Kiezelrace, dan vertelt Sjoerd over het museum. Altijd tegenwind, op een eigen fiets.';
  if (kei) kei.moment = { at: 3, text: kei.moment.text, talk: { ids: ['M05.2'] } };
  const vet = by('Al het vet van Grunn');
  if (vet) {
    vet.stages = vet.stages.filter((q) => q.kind !== 'vault');
    vet.stages[0].say = 'Instappen. De tankwagen staat bij de groothandel.';
    vet.stages[1].go = 'Ze zien ons! Daar gaat hij. Erin springen, of de banden plat. Schieten mag, rammen mag.';
    vet.stages[1].stopped = 'Pang! Banden plat. De bewakers rennen weg, Durk en Douwe fietsen achter hun baas aan.';
    vet.stages[1].hijack = 'Gekaapt! De bewakers rennen weg. Het vet is van ons.';
    const to = stageOf(vet, 'goto', 0);
    to.talk = { ids: ['M07.2'], delay: 3 };
    vet.outro = 'Het vet is terug in Grunn. Plakje twee is gered.';
    vet.costRow = ['Gered', 'Plakje twee: het vet blijft in Grunn'];
    vet.vehicleFail = { gone: 'Femkes auto is foetsie, en de tankwagen rijdt door', wrecked: 'de auto is afgeschreven. Femke wil hem niet zo terug', left: 'je liet de auto staan. Zonder auto geen tankwagen' };
  }
  applyAkte5(list);
  // M12 Het staat niet in het rooster: Dijkstra picks them up at Lauwersoog; the flight is the 'rooster' variant of helirun.js
  const rooster = by('Het staat niet in het rooster');
  if (rooster) {
    const L = ROOSTER.lauwersoog;
    rooster.intro = ['Dokter Dijkstra landt in Lauwersoog met Rotor Roelfs heli. De nachtdienst heeft honger, en Jelle vliegt met zijn koopboek boven de Dollard.', 'Doel: eerst de lunch naar het UMCG, dan achter de ballon aan. Houd de heli stil naast de mand, dan pakt Tammo de aktetas met het koopboek.'];
    rooster.outro = 'Tammo knipte de aktetas los. Het koopboek van Jelle: acht plakjes.';
    rooster.start = { x: L.x - 7, y: L.y + 5, road: null };
    delete rooster.startSpot;
    rooster.stages = [{ kind: 'heli', variant: 'rooster', target: { x: L.x, y: L.y, label: 'Terrein bij de visafslag, Lauwersoog' }, hint: 'Naar het terrein bij de visafslag in Lauwersoog: Dokter Dijkstra wacht.',
      label: 'Vlieg Dijkstra\'s lunch naar het UMCG', say: 'Instappen bij Dijkstra. Spatie omhoog, W vooruit, A/D draaien. Dijkstra vliegt de lange stukken, jij houdt de heli stil naast de mand.', lost: 'de ballon is ontsnapt over de Dollard' }];
    rooster.costRow = ['Ontdekt', 'Plakje acht: notaris, 28 augustus'];
  }
  // M16 Nog eentje dan: the kroegentocht moves to the kermis of Winschoten (Sat 22 Aug): three tents on foot
  const kerm = by('Nog eentje dan');
  if (kerm) {
    const W = (dx, dy) => spotAt(53.1444, 7.0356, dx, dy);
    const via = (dx, dy) => ({ ...W(dx, dy), via: true });
    const tent = (name, dx, dy, toast) => ({ ...W(dx, dy), name, toast });
    kerm.intro = ['De kermis van Winschoten, zaterdagavond. Geert heeft drie tenten, en Durk en Douwe zingen aan zijn bar.', 'Doel: volg Durk en Douwe langs drie tenten en win in de botsauto\'s hun geheim. Elke tent een drankje; de dronken menigte duwt je zo omver.'];
    kerm.outro = 'Drie tenten gehaald. Durk en Douwe zijn moe genoeg voor de botsauto\'s.';
    kerm.say = 'Loop langs drie tenten en drink in elke tent mee. De menigte duwt, dus blijf overeind en wees binnen de honderd seconden klaar.';
    kerm.timeLimit = 100;
    kerm.timeUp = 'tijd op. De tenten sluiten, Durk en Douwe zingen door zonder jullie';
    kerm.checkpointBonus = 25;
    kerm.drunk = 0.25;
    kerm.crowds = [W(-20, 25), W(20, 10), W(60, 30), W(63, 3), W(25, -45)];
    kerm.start = W(-55, 45);
    kerm.waypoints = [
      via(-20, 30),
      tent('Tent De Gouden Aar', 15, 8, { glass: 'beer', variant: 0, lines: [['A', 'Proost!']] }),
      via(45, 28),
      tent('Tent Het Scheve Rad', 85, 40, { glass: 'wine', variant: 1, lines: [['student', 'Proost! Nog ééntje dan!'], ['A', 'Wie is dat?'], ['T', 'Een eerstejaars. Ze zijn overal.'], ['student', 'Ik hou van jullie allemaal!'], ['T', 'Dat geloof ik.']] }),
      via(72, -12),
      tent('Tent De Laatste Zweefmolen', 35, -55, { glass: 'jenever', variant: 2, lines: [] }),
    ];
    kerm.costRow = ['Ontdekt', 'Durk en Douwe zijn moe genoeg voor een rit'];
  }
  const mus = by('Het museum stond er al zo');
  if (mus) {
    // the black clothes and the boat are in the intro now (08 §2): only the dark is needed, and the call from home
    mus.requires = ['night'];
    stageOf(mus, 'scene').script = { ids: ['M06.3'], from: 0, to: 4 };
    stageOf(mus, 'scene').lines = [];
    const esc = stageOf(mus, 'escape');
    esc.radio = undefined;
    esc.radioScript = { ids: ['M06.3'], from: 4, to: 9, caller: 'Een beller uit Ljouwert' };
    esc.talk = { ids: ['M06.3'], from: 9, to: 17, delay: 5 };
  }
  applyAkte3(list);
  applyAkte45(list);
  applyAkte34(list); // na akte 3 en 4: kiest de nieuwe wachtspullen en voegt beats toe
  applyAkte6(list); // AAA akte 6: kaarten, wachtfiguren, aankleding
}

