// Losse zijmissies naast het verhaal (#400): Overlast bij de snackbar in de Herenstraat. Een groepje verzonnen
// jongeren ("de Dikke Banden") hangt met fatbikes voor de deur van de Kroketkoning; snackbarhouder Rinus belt en
// jij zet de klassieke zender van de muziekkar aan tot ze lachend wegfietsen. Drie stappen: kijken, muziek aan,
// wachten. De keten, de groep en de snackbarhouder zijn verzonnen; niemand raakt gewond en er is geen echte winkel.
//
// Data-only in een eigen bestand, zoals missions_nieuw.js: de teksten staan hier en niet in missions.js, zodat de
// voice-coverage (scripts/voicelines_collect.mjs leest missions.js en missionstory.js) ze niet als ontbrekende
// opname telt. Alles is tekst (ondertitel, kaart en HUD-hint): geen opname, geen nieuwe muziek, geen TTS.
// De def krijgt `side: true` en een eigen `mid`: missions.js zet hem achter de verhaalmissies in de missielijst,
// zonder de volgorde of de indices van het verhaal te raken. Tests: scripts/missionsdata_zij_test.mjs.
//
// Samen spelen: dit is een missie van de wereld die het spel opende. De drie stappen zijn goto en hold (wat de
// gaststatus als 'werkt' telt, zie coopstatus.js) en de beloning gaat via succeed() door world.coopDeel naar de
// gasten. Een gast ziet het doel van de gastheer op de kaart; valt de gastheer weg, dan loopt de opdracht door
// zoals bij elke missie met losse stappen. Geen eigen voertuig, rekwisiet of scherm dat alleen de gastheer heeft.
import { nearestOnRoads } from './tileplace.js';
import { SNACKBAR } from './missie_snackbar.js';
import { wgsToWorld } from './rdnew.js';

// V3f (#1460, aanbeveling eigenaar): de snackbar kiest nu een zender (choice) en speelt de wals op de maat (timing), en er
// staan twee nieuwe zijmissies naast, ook data-only en met bestaande stapsoorten: een gans bij de picknick in het
// Noorderplantsoen en een trouwfoto voor de Martinitoren. Alles blijft tekst (geen opname), verzonnen mensen, zomer.
// Samen spelen: goto, hold, choice en timing tellen als 'werkt' (coopstatus.js STAP): de keuze is een groepsstem
// (coopscene.js), de timingtoets van een gast gaat naar de gastheer (coopgast.js), de beloning via succeed() naar wie meedoet.
//
// De defs die missions.js aan het eind van buildDefs toevoegt, in deze volgorde (missionicons.js gebruikt dezelfde
// volgorde voor het kaart-icoon). Alleen achteraan toevoegen: de index van een zijmissie staat in de save.
export const ZIJ_DEFS = ['snackbaroverlast', 'picknickgans', 'trouwfoto'];

// V3f: de picknick op het gras van het Noorderplantsoen en de oever van de vijver (OSM-vijver 94069924), ca. 45 m verder.
// F3g: op de gebouwde tegels gemeten (scripts/zijmissies_plekken_test.mjs): de eerste picknickplek (53.22290, 6.55640) lag in een
// gebouw en de vijverplek had geen water binnen 18 m; nu open gras (geen gebouw binnen 20 m) en de kant op 5 m van het water.
export const PLANTSOEN = { picknick: [53.22301, 6.55556], vijver: [53.22341, 6.55546] };
// V3f: het startpunt als wereldpunt (de missielijst leest def.start.x/y); de stappen zelf gebruiken ll met snap
const plantsoenStart = (walk) => { const [x, y] = wgsToWorld(PLANTSOEN.picknick[0], PLANTSOEN.picknick[1]); return walk(x, y); };
// de Martinitoren uit de kaart; zonder kaart (een test) de terugval bij de Grote Markt, zoals de snackbar
function torenStart(map, walk) {
  const lm = map && map.meta && Array.isArray(map.meta.landmarks) ? map.meta.landmarks.find((l) => l.name === 'Martinitoren') : null;
  return lm ? walk(lm.x, lm.y + 70) : walk(100, 76);
}
// V3f: de plek voor de Martinitoren die M01 ook gebruikt (70 m voor de toren, op de stoep)
const TORENPLEIN = { landmark: 'Martinitoren', off: [0, 70], snap: 'walk' };

const STRAAT = SNACKBAR.straat;              // 'Herenstraat'
const ZAAK = SNACKBAR.zaak;                  // 'Kroketkoning Herenstraat' (verzonnen keten)
const BAAS = SNACKBAR.baas;                  // 'Snackbarhouder Rinus'
const GROEP = SNACKBAR.groep;                // 'de Dikke Banden'
const Groep = GROEP[0].toUpperCase() + GROEP.slice(1);

// Waar in de Herenstraat: het midden van de straat bij de binnenstad (de snackbar staat eraan), met de muziekkar
// en de groep een paar meter verderop langs de straat. Zonder kaart (een test, een kale wereld) valt hij terug op
// de weg bij de Grote Markt. De echte plek is nog niet met de kaart gecontroleerd (data/cache ontbreekt in de
// worktree), net als bij de bijbaan van #400.
function straatPunt(map) {
  if (!map || typeof map.roadsNear !== 'function') return null;
  return nearestOnRoads(map, 100, 76, 900, (r) => r.name === STRAAT);
}

export function snackbarSpots(map, walk) {
  const hit = straatPunt(map);
  if (hit) {
    const l = Math.hypot(hit.dx, hit.dy) || 1;
    const ux = hit.dx / l, uy = hit.dy / l;
    const at = (o) => walk(hit.x + ux * o, hit.y + uy * o);
    return { start: at(0), kar: at(-7), groep: at(7) };
  }
  return { start: walk(100, 76), kar: walk(94, 76), groep: walk(106, 76) };
}

export function buildZijDefs({ map, walk }) {
  const s = snackbarSpots(map, walk);
  return [
    {
      type: 'stages',
      mid: 'snackbaroverlast',
      side: true,
      label: 'Klassiek in de Herenstraat',
      intro: [
        `${BAAS} van ${ZAAK} belt: ${GROEP} hangen met drie fatbikes voor de deur, en de klanten durven er niet meer langs.`,
        'Doel: kijk wat er staat, zet de klassieke zender van de muziekkar aan en wacht tot ze wegfietsen. Het zijn lieve gasten; ze houden alleen niet van een wals.',
      ],
      outro: `${Groep} zijn weg. ${BAAS} zwaait met een zak patat.`,
      timeLimit: 300,
      timeUp: 'de snackbar gaat dicht en de Dikke Banden hangen er nog',
      costRow: ['Geregeld', 'De stoep van de snackbar is weer vrij'],
      tagRows: { 'wals-maat': ['De wals', 'Op de maat: ze fietsten weg in drie kwart'], 'wals-scheef': ['De wals', 'Scheef gespeeld, maar ze gingen toch'] },
      reward: 120,
      onFoot: true,
      start: s.start,
      say: 'Naar de Herenstraat: eerst kijken wie er staan, dan de muziekkar, dan geduld.',
      stages: [
        {
          kind: 'goto', target: { ...s.start, label: 'De snackbar in de Herenstraat' }, mode: 'foot', radius: 8, stop: 1,
          label: 'Kijk bij de snackbar wie er voor de deur staan',
          say: 'Drie fatbikes, drie petten, één muziekkar. Kijk eerst rustig wat er staat.',
        },
        {
          // V3f: kies de zender; de verkeerde is een grap en kost niets (geen ok: false, geen tag)
          kind: 'choice', target: { ...s.kar, label: 'De muziekkar bij de snackbar' }, kicker: 'De muziekkar',
          label: 'Kies de zender van de muziekkar',
          say: 'De speaker staat naast de muziekkar. Klassiek, hard, en vooral heel beschaafd.',
          rounds: [
            { who: BAAS, text: 'Welke zender? Ze moeten weg, niet gaan dansen.', options: [
              { label: 'De klassieke zender, een wals', reply: 'Een wals vult de Herenstraat. Iemand roept: doe eens normaal.' },
              { label: 'Het verzoekprogramma', reply: 'Een ballade over een verloren fiets. Ze zingen mee. Dan toch maar de wals.' },
              { label: 'Het weerbericht', reply: 'Zon, zon, zon. Ze knikken tevreden. Dan toch maar de wals.' },
            ] },
          ],
        },
        {
          // V3f: speel de wals op de maat tot ze lachend wegfietsen; een misser kost niets, de laatste ronde lukt altijd
          kind: 'timing', target: { ...s.groep, label: 'De fatbikes voor de snackbar' }, kicker: 'De wals', help: 'druk op de tel', goodAt: 2, tagGood: 'wals-maat', tagLow: 'wals-scheef',
          label: 'Houd de wals op de maat tot de fatbikes wegrijden',
          wacht: { figuur: true, prop: 'radio', seed: 0.27 }, // #963: een toeschouwer bij de muziekkar
          say: 'Niet zwaaien, niet duwen. Gewoon heel mooi blijven spelen.',
          rounds: [
            { text: 'Eén, twee, drie. De eerste fatbike kijkt om.', speed: 0.7, zone: [0.36, 0.64], ok: 'De eerste fatbike start.', bad: 'De plaat hapert. Ze lachen.' },
            { text: 'Eén, twee, drie. Twee petten gaan af.', speed: 0.8, zone: [0.38, 0.62], ok: 'Nog twee, met een lach.', bad: 'Een tel te laat. Iemand doet een pas.' },
            { text: 'Het slot van de wals.', speed: 0.9, zone: [0.4, 0.6], ok: 'De stoep is weer vrij.', bad: 'Scheef, maar het slot is zo mooi dat ze toch gaan.' },
          ],
        },
      ],
    },
    {
      // V3f: een gans pikt de broodjes van een picknick in het Noorderplantsoen; lok hem terug naar de vijver.
      // Niemand raakt gewond (de gans ook niet); het dispuut en de gans zijn verzonnen.
      type: 'stages',
      mid: 'picknickgans',
      side: true,
      label: 'Een gans op de picknick',
      intro: [
        'In het Noorderplantsoen houdt het dispuut De Natte Sok een picknick. Een gans heeft de broodjes ontdekt en gaat niet meer weg.',
        'Doel: ga naar de picknick, lok de gans met een korstje terug naar de vijver en wacht tot hij weer in het water ligt.',
      ],
      outro: 'De gans ligt in de vijver. De Natte Sok heeft nog vier broodjes en één verhaal.',
      timeLimit: 300,
      timeUp: 'de gans heeft alle broodjes op. Het dispuut gaat patat halen',
      costRow: ['Geregeld', 'De picknick is weer van het dispuut'],
      tagRows: { 'gans-rustig': ['De gans', 'Rustig meegelopen, korstje voor korstje'], 'gans-omweg': ['De gans', 'Via drie kleden en een frisbee naar de vijver'] },
      reward: 140,
      onFoot: true,
      start: plantsoenStart(walk),
      say: 'Het Noorderplantsoen: een picknick, een gans en heel veel broodjes.',
      stages: [
        {
          kind: 'goto', target: { ll: PLANTSOEN.picknick, snap: 'walk', label: 'De picknick in het Noorderplantsoen' }, mode: 'foot', radius: 10, stop: 1,
          label: 'Ga naar de picknick in het Noorderplantsoen',
          say: 'Op het gras bij de vijver. Zoek de kleden, en de gans die erop staat.',
        },
        {
          kind: 'timing', kicker: 'De gans', help: 'gooi als hij kijkt', goodAt: 2, tagGood: 'gans-rustig', tagLow: 'gans-omweg',
          label: 'Lok de gans weg met een korstje',
          say: 'Een korstje per keer. Gooi als hij naar je kijkt, niet als hij naar de broodjes kijkt.',
          rounds: [
            { text: 'Hij staat midden op het kleed.', speed: 0.7, zone: [0.36, 0.64], ok: 'Hij stapt eraf. Eén poot tegelijk.', bad: 'Het korstje landt in de limonade.' },
            { text: 'Hij twijfelt tussen jou en de kaas.', speed: 0.8, zone: [0.38, 0.62], ok: 'Jij wint van de kaas.', bad: 'De kaas wint. Nog een korstje.' },
            { text: 'De vijver is twintig meter verderop.', speed: 0.9, zone: [0.4, 0.6], ok: 'Hij waggelt mee, vol vertrouwen.', bad: 'Hij gaat via een frisbee, maar hij gaat.' },
          ],
        },
        {
          kind: 'hold', target: { ll: PLANTSOEN.vijver, snap: 'walk', label: 'De vijver' }, radius: 12, time: 6, mode: 'foot',
          ticks: ['Hij kijkt nog één keer om.', 'Plons. Hij drijft weg, tevreden.'],
          label: 'Wacht bij de vijver tot de gans in het water ligt',
          say: 'Blijf rustig bij de kant staan. Een gans gaat pas als hij zelf wil.',
        },
      ],
    },
    {
      // V3f: een verzonnen bruidspaar wil een trouwfoto voor de Martinitoren; jij bent de fotograaf. De verkeerde pose is
      // een grap en kost niets; de timing kleurt alleen de uitslag.
      type: 'stages',
      mid: 'trouwfoto',
      side: true,
      label: 'Een foto voor de toren',
      intro: [
        'Joris en Lieke zijn net getrouwd en hun fotograaf staat in de file. Ze willen een foto met de Martinitoren erachter.',
        'Doel: ga naar het plein voor de toren, kies een pose en druk af op het goede moment, tussen de fietsers en de duiven door.',
      ],
      outro: 'De foto is scherp, de toren staat erop en de duif ook. Joris en Lieke vinden dat juist mooi.',
      timeLimit: 300,
      timeUp: 'de fotograaf is er toch. Hij doet het wel',
      costRow: ['Gemaakt', 'Een trouwfoto met de Martinitoren erachter'],
      tagRows: { 'foto-scherp': ['De foto', 'Scherp, met de toren er helemaal op'], 'foto-wazig': ['De foto', 'Een beetje wazig. Ze noemen het artistiek'] },
      reward: 140,
      onFoot: true,
      start: torenStart(map, walk),
      say: 'Een trouwfoto voor de Martinitoren. Hoe moeilijk kan het zijn.',
      stages: [
        {
          kind: 'goto', target: { ...TORENPLEIN, label: 'Het plein voor de Martinitoren' }, mode: 'foot', radius: 10, stop: 1,
          label: 'Ga naar het bruidspaar voor de Martinitoren',
          say: 'Het bruidspaar staat voor de toren. Zoek de jurk.',
        },
        {
          kind: 'choice', kicker: 'De pose', label: 'Kies een pose voor de foto',
          say: 'Eerst een pose. Iets klassieks, of iets wat ze over tien jaar nog leuk vinden.',
          rounds: [
            { who: 'Lieke', text: 'Hoe moeten we staan?', options: [
              { label: 'Hand in hand, de toren erachter', reply: 'Klassiek. Joris knikt alsof hij het zelf bedacht.' },
              { label: 'Joris tilt Lieke op', reply: 'Hij probeert het. Lieke tilt Joris op. Dat wordt hem.' },
              { label: 'Allebei wijzen naar de toren', reply: 'Alsof ze hem net ontdekt hebben. Ze vinden het prachtig.' },
            ] },
          ],
        },
        {
          kind: 'timing', kicker: 'De foto', help: 'druk af als het plein even leeg is', goodAt: 2, tagGood: 'foto-scherp', tagLow: 'foto-wazig',
          label: 'Druk af op het goede moment',
          say: 'Wacht op het moment dat er niemand door het beeld fietst. Dan afdrukken.',
          rounds: [
            { text: 'Een fietser met een bakfiets vol bloemen.', speed: 0.7, zone: [0.36, 0.64], ok: 'Klik. Net na de bakfiets.', bad: 'Klik. De bakfiets staat er half op.' },
            { text: 'Een groepje toeristen kijkt omhoog.', speed: 0.8, zone: [0.38, 0.62], ok: 'Klik. Leeg plein.', bad: 'Klik. Iemand zwaait mee.' },
            { text: 'Een duif landt op de schouder van Joris.', speed: 0.9, zone: [0.4, 0.6], ok: 'Klik. De duif staat er scherp op.', bad: 'Klik. De duif is een witte veeg.' },
          ],
        },
      ],
    },
  ];
}
