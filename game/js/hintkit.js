// Contextual hints (#201), the pure part: a short text card the first time you
// get into a vehicle kind or start a minigame, each once per device, and
// never in the first quiet minutes of a game where onboarding.js is
// already explaining the goal. Text only (no voice). contexthints.js feeds it
// the world and shows the card; scripts/hintkit_test.mjs checks the logic.
//
// A card body may hold key tokens ({E}, {ESC}, ...): contexthints.js turns them
// into the player's own (rebound) key or the controller button.
import { hoofdspeler } from './players.js';

// seconds (playT) after the start of play in which hints keep a longer gap (GAP_CALM); in the first 120 s vehicles and weapons stay quiet while self-started minigames explain themselves right away
export const CALM_UNTIL = 600;
// seconds between two hints, so they never pile up (longer in the first ten minutes)
export const GAP = 40;
export const GAP_CALM = 90;
// a hint only starts when the player has been in it this long (a stray tap on E does not count)
export const SETTLE = 1.2;

// vehicle kind from the flags on a Vehicle (vehicle.js), most specific first
export function vehicleKind(v) {
  if (!v) return null;
  if (v.isHeli) return 'heli';
  if (v.isPlane) return 'vliegtuig';
  if (v.isBoat) return 'boot';
  if (v.isBus) return 'bus';
  if (v.model && v.model.name === 'tractor') return 'trekker';
  if (v.model && v.model.name === 'quad') return 'quad';
  if (v.model && v.model.name === 'foodtruck') return 'foodtruck';
  if (v.isScooter) return 'scooter';
  if (v.isBike) return v.model && v.model.fat ? 'fatbike' : 'fiets';
  if (v.model && v.model.motorbike) return 'motor';
  if (v.isTrailerRig || (v.model && v.model.name === 'truck')) return 'vracht';
  return 'auto';
}

const GAST_SOORT = Object.freeze({ boot: 'boot', heli: 'heli', fiets: 'fiets', scooter: 'scooter', bus: 'bus', motor: 'motor', vracht: 'vracht' }); // overige soorten: auto

// #1615 (C092): wie weken niet speelde, krijgt de besturing één keer terug. dagen: hoe lang geleden (null = eerste keer).
export const WEG_DAGEN = 7;
export const WEER_TERUG = Object.freeze({ title: 'Welkom terug', body: 'Even opfrissen: lopen met {WASD}, instappen met {E}. Het pauzemenu met kaart en uitleg open je met {ESC}.' });
export const dagenWeg = (laatst, nu) => (Number.isFinite(laatst) && laatst > 0 && nu >= laatst ? (nu - laatst) / 864e5 : null);

export const HINTS = [
  { id: 'v-fiets', kind: 'vehicle', match: 'fiets', title: 'Op de fiets', body: 'Houd {SHIFT} ingedrukt om even flink door te trappen: je ziet de trappers meedraaien en het stuur en voorwiel gaan mee met je bocht. Met {E} stap je weer af.' },
  { id: 'v-fatbike', kind: 'vehicle', match: 'fatbike', title: 'Fatbike', body: 'Dikke banden, hoge snelheid. Houd {SHIFT} ingedrukt om door te trappen; remmen doe je op tijd.' },
  { id: 'v-scooter', kind: 'vehicle', match: 'scooter', title: 'Op de scooter', body: 'Sturen en gas met {WASD}: het stuur en het voorwiel draaien mee. Met {E} stap je af.' },
  { id: 'v-motor', kind: 'vehicle', match: 'motor', title: 'Motor', body: 'Met {SHIFT} en gas steigert hij; remmen met {SHIFT} geeft een stoppie. Doe dat liever niet in de stad.' },
  { id: 'v-boot', kind: 'vehicle', match: 'boot', title: 'Aan het roer', body: 'Gas en sturen met {WASD}: het roer draait mee en op een rondvaartboot of sloep ook het stuurwiel. Een boot remt langzaam en glijdt door de bocht, dus begin op tijd. Uitstappen met {E} kan bij de wal.' },
  // #502: de hint noemde alleen de toeter, terwijl de bedieningsregel in het HUD twee knoppen belooft. Wat knielen
  // doet (de bus zakt, zodat de instap bij de halte lager is) stond nergens; zonder die uitleg is "Knielt" een raadsel.
  { id: 'v-bus', kind: 'vehicle', match: 'bus', title: 'Een bus', body: 'Lang en zwaar: neem bochten ruim en rem op tijd. Met {O} open je de deuren bij de halte en met {K} laat je de bus zakken, zodat de instap lager is. Met {H} toeter je.' },
  { id: 'v-trekker', kind: 'vehicle', match: 'trekker', title: 'Trekker', body: 'Gas en sturen met {WASD}, rem met {SPACE}. {E} koppelt een werktuig, {X} lost het, {T} laat de hef (en de ploeg) zakken, {G} zet de aftakas aan, {R} tankt. In de bijbaan werkt de machine zelf.' },
  { id: 'v-quad', kind: 'vehicle', match: 'quad', title: 'Quad', body: 'Wendbaar en goed in het terrein: gas en sturen met {WASD}, rem met {SPACE}. Neem bulten rustig, je zit er los bovenop.' },
  { id: 'v-foodtruck', kind: 'vehicle', match: 'foodtruck', title: 'Foodtruck', body: 'Een zware bestelbus: gas en sturen met {WASD}, handrem op {SPACE}. Met {C} kijk je vanuit de cabine mee, met {H} toeter je.' },
  { id: 'v-vracht', kind: 'vehicle', match: 'vracht', title: 'Vrachtwagen', body: 'Lang, zwaar en traag in de bocht. Houd ruim afstand en neem bochten breed.' },
  { id: 'v-heli', kind: 'vehicle', match: 'heli', title: 'Helikopter', body: 'Omhoog met {SPACE}, omlaag met {CTRL}. Landen: laag en langzaam boven een vlak stuk, dan pas uitstappen met {E}.' },
  { id: 'v-vliegtuig', kind: 'vehicle', match: 'vliegtuig', title: 'Vliegtuig', body: 'Gas met {W}, bij 110 km/u optrekken met {SPACE}. Bochten met {A} en {D}; loslaten zet de vleugels recht. Kleppen en gestel gaan vanzelf (Pittig: {K} en {G}). Land laag, langzaam en recht.' },
  { id: 'v-auto', kind: 'vehicle', match: 'auto', title: 'Rijden', body: 'Gas, rem en sturen met {WASD}, handrem op {SPACE}, toeteren met {H}. Achterom kijken kan met {Q}. Met {C} kijk je vanuit de cabine mee, nog een keer {C} is weer de volgcamera.' },
  // minigames: world.activityGame is the id of the running one (activities.js)
  { id: 'm-discgolf', kind: 'minigame', match: 'discgolf', title: 'Discgolf', body: 'Gooi de schijf in de mand met zo min mogelijk worpen. Je loopt de ronde door het Stadspark; de uitleg staat tijdens het spelen in beeld.' },
  { id: 'm-pitchputt', kind: 'minigame', match: 'pitchputt', title: 'Pitch & putt', body: 'Zes korte banen: eerst pitchen, op de green putten. Zo min mogelijk slagen. De uitleg staat tijdens het spelen in beeld.' },
  { id: 'm-penalty', kind: 'minigame', match: 'penalty', title: 'Penaltyserie', body: 'Vijf penalty’s op de keeper. Richt in het doel, houd {SPACE} en laat los bij het streepje: te zacht of te hard geeft kans op mis. De uitleg staat tijdens het spelen in beeld.' },
  { id: 'm-voetbal', kind: 'minigame', match: 'voetbal', title: 'Voetbal', body: 'Vijf of elf tegen elf in de Euroborg, ook als competitie. Loop met {WASD}, speel over met {F} of {E}, schiet met {SPATIE}. Kies vooraf formaat en tactiek.' },
  { id: 'm-skatepark', kind: 'minigame', match: 'skatepark', title: 'Skatepark', body: 'Hellingen, leuningen en kunstjes. Ken je de toetsen niet, kijk dan naar de uitleg in beeld.' },
  { id: 'm-kartbaan', kind: 'minigame', match: 'kartbaan', title: 'Kartbaan', body: 'Drie ronden tegen drie rijders. Een schone bocht is sneller dan een harde.' },
  { id: 'm-zwembad', kind: 'minigame', match: 'zwembad', title: 'Zwembad', body: 'Baantjes zwemmen in het zwembad. De uitleg staat tijdens het zwemmen in beeld.' },
  { id: 'm-klimtoren', kind: 'minigame', match: 'klimtoren', title: 'Klimtoren', body: 'Twaalf meter klimmen, tegen de klok. Een val kost tijd, dus klim rustig en gelijkmatig.' },
  { id: 'm-vliegschool', kind: 'minigame', match: 'vliegschool', title: 'Vliegschool', body: 'Twintig korte lessen, van opstijgen tot noodlanding, met het vliegtuig en de helikopter op Eelde, met een medaille per les. Kies een toestel en een les; de uitleg staat in beeld.' },
  { id: 'm-waterski', kind: 'minigame', match: 'waterski', title: 'Waterskiën', body: 'Achter de boot, over sprongen en langs boeien. De uitleg staat tijdens het skiën in beeld.' },
  { id: 'm-hengelen', kind: 'minigame', match: 'hengelen', title: 'Hengelen', body: 'Bij de steiger in Meerstad heb je negentig seconden: de zwaarste vangst telt. Overal aan het water kun je vrij hengelen met {I}; alles wat je vangt komt in je visboek.' },
  { id: 'm-carbid', kind: 'minigame', match: 'carbid', title: 'Carbid schieten', body: 'Melkbus, deksel en een flinke knal. Blijf zelf op afstand.' },
  { id: 'm-kermis', kind: 'minigame', match: 'kermis', title: 'Kermis', body: 'Botsautootjes: botsen mag. Stuur en trap het gas in.' },
  { id: 'm-wandeling', kind: 'minigame', match: 'wandeling', title: 'Wandeling', body: 'Vijf stempelposten langs het Pieterpad, tegen de klok.' },
  // #1615 (C017): het eerste wapen in de hand krijgt één kaart, te voet; fists telt niet. Per speler, lokaal (hintsGezien is per apparaat).
  { id: 'wp-eerste', kind: 'wapen', match: 'ranged', title: 'Een wapen in de hand', body: 'Richten met {RMB}, aanvallen met {LMB}. Wapens wissel je met de cijfertoetsen. Berovingen kosten alleen een deel van je geld.' },
  // Samen spelen: één kaart per ding, pas als je echt met anderen speelt (pickSamenHint). Een gast draait de onboarding en de
  // voertuighints niet (main.js geeft die alleen aan wie het spel opende), dus hij kreeg nergens te horen wat Tab en de roepjes doen.
  { id: 'x-samen-gast', kind: 'samen', match: 'gast', title: 'Je speelt mee', body: 'Je speelt in het spel van {OPENER}. Wat je verdient en koopt blijft van jou. Houd {TAB} ingedrukt: wie er meespeelt.' },
  { id: 'x-samen-host', kind: 'samen', match: 'host', title: 'Jullie spelen samen', body: 'Jullie spelen in jouw spel; ieders geld en voortgang blijft eigen. Houd {TAB} ingedrukt: wie er meespeelt.' },
  { id: 'x-samen-roep', kind: 'samen', match: 'beide', title: 'Roep naar elkaar', body: 'Roepen: 7 is "Kom hier", 8 is "Help!" en 9 is "Kijk daar".' },
  // #987: eerste-keer-uitleg als regelwidget (regelwidget.js): geen kaart, maar een toets met een korte lus op het bord van de
  // minigame zelf. pickHint slaat kind 'widget' over; de minigame vraagt met widgetNodig() of de widget nog getoond moet worden
  // en zet hem na de eerste echte handeling in de gezien-lijst, daarna blijft hij stil.
  // de uitleg van drie stappen bij de eerste vlucht (planeassist.js, planeflight.js): gas, optrekken, bochten; daarna nooit meer
  { id: 'w-vliegles', kind: 'widget', match: 'vliegtuig', title: 'Eerste vlucht', body: 'Gas met {W}, optrekken met {SPACE}, bochten met {A} en {D}.' },
  // 30-11: de hint voor het radiowiel (radiowielhint.js): drie keer groot, daarna een kleine chip, weg na het eerste gebruik; elk id is een teller in de gezien-lijst
  { id: 'w-radiowiel-1', kind: 'widget', match: 'radio', title: 'Radiowiel', body: 'Houd {N} vast: radiowiel.' },
  { id: 'w-radiowiel-2', kind: 'widget', match: 'radio', title: 'Radiowiel', body: 'Houd {N} vast: radiowiel.' },
  { id: 'w-radiowiel-3', kind: 'widget', match: 'radio', title: 'Radiowiel', body: 'Houd {N} vast: radiowiel.' },
  { id: 'w-radiowiel-gebruikt', kind: 'widget', match: 'radio', title: 'Radiowiel', body: 'Houd {N} vast: radiowiel.' },
  { id: 'w-klim-toets', kind: 'widget', match: 'klimtoren', title: 'Klimmen', body: 'Houd {A} en {D} allebei vast om te klimmen, {SPACE} is magnesium.' },
];

// Moet de regelwidget van dit id nog getoond worden? Een onbekend id of een gezien id: nee.
export const widgetNodig = (seen, id) => HINTS.some((h) => h.kind === 'widget' && h.id === id) && !seen.has(id);

// What is going on now, from the world, as plain data (world-free for tests).
export function situation(w) {
  const pl = hoofdspeler(w) || {};
  // #1615: een gast zit in een voertuig van de gastheer: dan telt de soort uit de snapshot (w.coopZit), en het wapen niet
  const gastSoort = w && w.coopInVoertuig && !pl.inVehicle ? GAST_SOORT[w.coopZit] || 'auto' : null;
  return {
    vehicle: gastSoort || vehicleKind(pl.inVehicle),
    minigame: (w && w.activityGame) || null,
    // het wapen in de hand, alleen te voet en niet de vuisten: 'ranged' voor elk wapen waar een eerste kaart bij hoort (#1615)
    weapon: w && w.weapon && w.weapon !== 'fists' && !pl.inVehicle && !gastSoort ? 'ranged' : null,
    wanted: (w && w.wanted) || 0,
    dead: !!(w && (w.health <= 0 || w.pendingRespawn)),
    paused: !!(w && w.paused),
  };
}

// Which hint to show now, or null.
// st: { vehicle, minigame, wanted, dead, paused } (situation()); seen: Set of ids;
// clock: { playT (s of play), lastAt (playT of the last hint, -Infinity at first), inT (s in the current vehicle/minigame) };
// opts: { enabled, busy } (the "Uitleg voor nieuwe spelers" setting; busy = something else has the player)
export function pickHint(st, seen, clock, opts = {}) {
  if (opts.enabled === false || opts.busy) return null;
  if (st.paused || st.dead || st.wanted > 0) return null;
  if (clock.inT < SETTLE) return null;
  const calm = clock.playT < CALM_UNTIL;
  if (clock.playT - clock.lastAt < (calm ? GAP_CALM : GAP)) return null;
  // in the first minutes only the lessons of onboarding.js; vehicles and weapons wait until the first goal had its turn,
  // while a self-started minigame gets its explanation right away (#201, #1615)
  const quiet = calm && clock.playT < 120;
  for (const h of HINTS) {
    if (seen.has(h.id)) continue;
    if (!quiet && h.kind === 'vehicle' && st.vehicle === h.match) return h;
    if (h.kind === 'minigame' && st.minigame === h.match) return h;
    if (!quiet && h.kind === 'wapen' && st.weapon === h.match && !st.minigame && !st.vehicle) return h;
  }
  return null;
}

// The ids a player has seen, from the stored JSON (broken or foreign data is an empty set).
export function parseSeen(raw) {
  try {
    const d = JSON.parse(raw || '[]');
    return new Set(Array.isArray(d) ? d.filter((x) => typeof x === 'string' && HINTS.some((h) => h.id === x)) : []);
  } catch (e) {
    return new Set();
  }
}

export const serializeSeen = (seen) => JSON.stringify([...seen]);

// De Samen-spelen-kaarten (kind 'samen'), pure kant. st: { rol: 'host' | 'gast' | null, spelers (aantal in de sessie), dead, paused, wanted };
// Waar een chip onderin het midden mag staan (de radiowielhint, kwaliteitsronde 0.70 S6): boven alle HUD-vlakken die hij horizontaal raakt.
// chip: { left, right, height } in px van het venster; obstacles: [{ left, right, top, bottom }] (gemeten); base: de gewone afstand tot de
// onderkant. Geeft de afstand tot de onderkant (bottom, px) waarop de chip niets raakt, of null als hij nergens past (dan niet tonen).
export function chipBottom({ viewH, chip, obstacles = [], base = 168, gap = 10 }) {
  if (!Number.isFinite(viewH) || !chip) return null;
  let bottom = base;
  for (let k = 0; k < 8; k++) {
    const top = viewH - bottom - chip.height, bot = viewH - bottom;
    const hit = obstacles.find((o) => o && o.right > chip.left && o.left < chip.right && o.bottom > top && o.top < bot);
    if (!hit) return bottom + chip.height + gap <= viewH * 0.6 ? bottom : null; // hoger dan 40% van boven: midden in beeld, dan liever niet
    bottom = viewH - hit.top + gap;
  }
  return null;
}

// clock: { sessieT (s dat je met anderen speelt), sinds (s sinds de laatste kaart) }. Eerst de eigen rolkaart (na 8 s, zodat de
// verbinding klaar is), daarna pas de roepjes (na 90 s en 45 s na de vorige kaart): nooit twee kaarten tegelijk.
export const SAMEN_NA = 8;
export const SAMEN_ROEP_NA = 90;
export const SAMEN_GAP = 45;
export function pickSamenHint(st, seen, clock, opts = {}) {
  if (opts.enabled === false || opts.busy) return null;
  if (!st || (st.rol !== 'host' && st.rol !== 'gast') || !(st.spelers >= 2)) return null;
  if (st.paused || st.dead || st.wanted > 0) return null;
  if (clock.sessieT < SAMEN_NA || clock.sinds < SAMEN_GAP) return null;
  const eigen = HINTS.find((h) => h.kind === 'samen' && h.match === st.rol);
  if (eigen && !seen.has(eigen.id)) return eigen;
  const roep = HINTS.find((h) => h.kind === 'samen' && h.match === 'beide');
  return roep && !seen.has(roep.id) && clock.sessieT >= SAMEN_ROEP_NA ? roep : null;
}
