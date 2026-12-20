// Levende vignetten (v077, epic Wereld leeft, #1181): kleine, vaste tafereeltjes op de echte plekken van de stad. Een picknick met een gitaar
// in het Noorderplantsoen, een terras met een gesprek, een onderhandeling bij een marktkraam, een groepje in de Poelestraat, reizigers met
// rolkoffers op het stationsplein, kijkers bij de rondvaartboot, een publiek dat meespringt bij een band, supporters met vlaggen en
// politiepaarden op een wedstrijddag. Het verschil met streetevents.js (kleine scènes die op een willekeurig moment ergens opduiken en
// weer verdwijnen): een vignet hoort bij een PLEK en is een functie van (speldag, uur, weer), dus dezelfde plek heeft op dezelfde dag en
// hetzelfde uur voor iedereen hetzelfde tafereel, en een speler die terugkomt vindt het weer.
//
// Pure data en regels, Node-safe, zonder THREE, klok of DOM. Alle kans komt uit hash3(dag, plek, blok): geen Math.random en geen netwerk.
// vignettenlive.js zet de figuren neer (gewone voetgangers met een vaste houding, de bestaande kleding en looks) en tekent de props via het
// propregister. Alles achter ?perfoff=vignetten (en vignetconcert, vignetwedstrijd, vignetdrukte voor de losse delen).
//
// Budgetten (de norm van de kwaliteitsronde: stabiel 30 fps op middelmatige hardware, geen beeld boven 33,3 ms):
//   MAX_ACTIEF       hooguit zoveel figuren van vignetten in de wereld tegelijk (dichtstbijzijnde plekken eerst);
//   MAX_GEANIMEERD   hooguit zoveel met een bewegende houding (meespringen, eten, gebaren ...) binnen ANIM_R van een speler; de rest staat
//                    stil (geen houding) en valt onder de gewone afstands-LOD van de figuren (lodlevels.js);
//   PER_PLEK         een enkel vignet heeft hooguit zoveel figuren (het concert is de uitzondering: CONCERT.publiek + band).
//
// Samen spelen: elke speler leidt dezelfde vignetten af uit de gedeelde speldag en het gedeelde uur (de klok van de wereld is voor
// iedereen gelijk); er gaat niets over het net, geen beloning, geen voortgang. Een speler die later aansluit ziet ze op dezelfde plek.
import { hash3 } from './rng.js';
import { weekdayOfGameDay } from './dailyrhythm.js';
import { matchOnDay, matchPhase, KICKOFF, EUROBORG, CITY_COLORS, CLUB_NAME } from './fansjaal.js';
import { wgsToWorld } from './rdnew.js';

export const MAX_ACTIEF = 96;
export const MAX_GEANIMEERD = 60;
export const PER_PLEK = 14;
export const ANIM_R = 42;       // m: binnen deze afstand van een speler beweegt een figuur (houding); verder staat hij stil
export const ACTIVEER_R = 78;   // m: binnen deze afstand van een speler staat het vignet in de wereld
export const WEG_R = 110;       // m: verder dan dit (van elke speler) verdwijnt het weer (hysterese)
export const BLOK_UREN = 3;     // de keuze per plek verandert hooguit eens per blok van drie uur

export const DAG = { zo: 0, ma: 1, di: 2, wo: 3, do: 4, vr: 5, za: 6 };
export const MARKTDAGEN = [DAG.di, DAG.vr, DAG.za];
const norm24 = (h) => (Number.isFinite(h) ? ((h % 24) + 24) % 24 : 12);
// Past dit uur in [a, b)? Een venster dat door middernacht loopt (20.5 tot 26) telt mee: b boven 24 betekent "tot b - 24 uur 's nachts".
export const inUren = (uren, h) => {
  const x = norm24(h), [a, b] = uren;
  if (b <= 24) return x >= a && x < b;
  return x >= a || x < b - 24;
};

// ---- de plekken ------------------------------------------------------------------------------------------------------------------------------------------
// wgs: [breedte, lengte] van een echte plek (rdnew.js wgsToWorld); xy: een vaste wereldplek. De figuren zoeken zelf de dichtstbijzijnde vrije
// stoep of grasplek binnen `zoek` meter (vignettenlive.js), zodat een plek op een gebouw geen vignet kost maar een buurplek.
export const PLEKKEN = {
  plantsoen_gras: { nl: 'het grasveld in het Noorderplantsoen', wgs: [53.22301, 6.55556], zoek: 34, groen: true },
  plantsoen_vijver: { nl: 'de vijver in het Noorderplantsoen', wgs: [53.22341, 6.55546], zoek: 26, groen: true, water: true },
  plantsoen_pad: { nl: 'het pad door het Noorderplantsoen', wgs: [53.2268, 6.55858], zoek: 30, groen: true },
  grotemarkt: { nl: 'de Grote Markt', wgs: [53.2185, 6.5672], zoek: 30, drukte: 1 },
  vismarkt: { nl: 'de Vismarkt', wgs: [53.2172, 6.5642], zoek: 30, drukte: 0.8 },
  poelestraat: { nl: 'de Poelestraat', wgs: [53.2196, 6.5655], zoek: 26, drukte: 0.9 },
  station: { nl: 'het stationsplein', wgs: [53.21115, 6.5638], zoek: 32, drukte: 1 },
  kade: { nl: 'de kade bij de rondvaartboot', wgs: [53.2210, 6.5655], zoek: 28, water: true },
  oosterpoort: { nl: 'het plein bij de Oosterpoort', wgs: [53.21299, 6.57626], zoek: 34 },
  euroborg: { nl: 'het plein bij de Euroborg', xy: [EUROBORG.x, EUROBORG.y - 78], zoek: 40 },
};
export const PLEK_IDS = Object.keys(PLEKKEN);
const _xy = new Map();
// Het middelpunt van een plek in wereldmeters (gecachet).
export function plekXY(id) {
  const p = PLEKKEN[id];
  if (!p) return null;
  let v = _xy.get(id);
  if (!v) { v = p.xy ? { x: p.xy[0], y: p.xy[1] } : (([x, y]) => ({ x, y }))(wgsToWorld(p.wgs[0], p.wgs[1])); _xy.set(id, v); }
  return v;
}

// ---- de houdingen ------------------------------------------------------------------------------------------------------------------------------------
// Nieuw in v077: elke naam hier heeft een case in models3d_people.js modularPoseArms (scripts/vignetten_test.mjs keurt dat). De oude namen
// (sit, crouch, phone, call, talk, vendor, horloge, krabben, muziek, angry) blijven zoals ze waren. basis: 'sta' | 'zit'.
export const POSES_NIEUW = {
  eten: { basis: 'sta', nl: 'hapje eten (hand naar de mond en weer omlaag, met een kroket of broodje)' },
  drinken: { basis: 'sta', nl: 'drinken uit een beker of blikje' },
  lezen: { basis: 'sta', nl: 'een boek lezen (twee handen, hoofd omlaag, af en toe een bladzijde)' },
  gebaren: { basis: 'sta', nl: 'onderhandelen of vertellen met grote gebaren' },
  foto: { basis: 'sta', nl: "een foto maken met de telefoon op ooghoogte" },
  overhandigen: { basis: 'sta', nl: 'iets overhandigen (arm vooruit met een hapje)' },
  frisbee: { basis: 'sta', nl: 'een frisbee gooien (arm achter, zwaai naar voren, schijf los)' },
  meespringen: { basis: 'sta', nl: 'meespringen met een band (handen omhoog met een pomp op de maat)' },
  handenomhoog: { basis: 'sta', nl: 'handen omhoog bij een band' },
  klappen: { basis: 'sta', nl: 'klappen' },
  zingen: { basis: 'sta', nl: 'zingen met een microfoon' },
  drummen: { basis: 'zit', nl: 'drummen (zittend, stokken om en om)' },
};
export const OUDE_POSES = ['sit', 'crouch', 'phone', 'call', 'talk', 'vendor', 'horloge', 'krabben', 'muziek', 'angry'];
export const ALLE_POSES = [...OUDE_POSES, ...Object.keys(POSES_NIEUW)];
// Houdingen die echt bewegen (de rest is een rustige basis): alleen deze tellen mee voor MAX_GEANIMEERD.
export const BEWEGEND = new Set(['eten', 'drinken', 'lezen', 'gebaren', 'foto', 'overhandigen', 'frisbee', 'meespringen', 'handenomhoog', 'klappen', 'zingen', 'drummen', 'muziek', 'talk', 'vendor']);

// De uitzonderingen op prioriteit en overgang: een vignethouding is een vaste houding (setPedPose) en wordt door elke echte gebeurtenis (schot,
// aanrijding, ruzie, de speler die erlangs rent) onderbroken. animovergangen.js regelt de zachte overgang naar en uit een houding.
export const HOUDING_PRIORITEIT = 'gebaar';   // PRIORITEIT in bewegingmachines.js van v077-t-rest: boven lopen, onder vallen en cutscenes; deze branch kent dat bestand nog niet, de naam is alleen de afspraak

// ---- de figuren: kleding en kapsel -------------------------------------------------------------------------------------------------------------
// look: 'gewoon' (de kleding van de buurt uit clothing.js), 'kind' (een kind: kleiner, groter hoofd), 'fan' (groen-wit, met sjaal),
// 'student', 'agent' (alleen de ruiters; die komen uit policemounts.js).
export const FAN_SHIRTS = ['#1f8a4c', '#f2f2ee', '#17703c', '#e4efe6'];
export const STUDENT_SHIRTS = ['#6b7a8a', '#8a5a3c', '#c94b3a', '#3f5c8a', '#5a6a46', '#a8a29a'];
const hexOf = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0');
// -> { clothing: '#rrggbb' | null, look: object | null }, deterministisch uit het zaad van de figuur.
export function figuurLook(kind, seed) {
  const s = Number.isFinite(seed) ? seed : 1;
  if (kind === 'kind') return { clothing: ['#e0701a', '#3f8ac8', '#d6336c', '#f2c400', '#4aa05a'][Math.floor(hash3(s, 7, 1) * 5)], look: { age: 'child', vary: true } };
  if (kind === 'fan') {
    const flip = hash3(s, 7, 2) < 0.5;
    return {
      clothing: FAN_SHIRTS[Math.floor(hash3(s, 7, 3) * FAN_SHIRTS.length)],
      look: { vary: true, scarf: true, scarfColor: flip ? CITY_COLORS.green : CITY_COLORS.white, scarfStripe: flip ? CITY_COLORS.white : CITY_COLORS.green, scarfStripes: 3 + Math.floor(hash3(s, 7, 4) * 3), scarfLong: hash3(s, 7, 5) < 0.6 },
    };
  }
  if (kind === 'student') return { clothing: STUDENT_SHIRTS[Math.floor(hash3(s, 7, 6) * STUDENT_SHIRTS.length)], look: null };
  return { clothing: null, look: null };
}
export { hexOf };

// ---- de catalogus ------------------------------------------------------------------------------------------------------------------------------------
const toward = (dx, dy) => Math.atan2(-dy, -dx);   // de hoek (in het lokale vlak) waarmee iemand op (dx, dy) naar het midden kijkt
const A = (rol, dx, dy, da, pose, look = 'gewoon', kans = null) => ({ rol, dx, dy, da, pose, look, kans });
// Een kring van figuren rond het midden (r m), allemaal naar binnen gedraaid, vanaf hoek a0; items: [[rol, pose, look?, kans?]]
const ring = (items, r, a0 = 0) => items.map(([rol, pose, look = 'gewoon', kans = null], i) => {
  const a = a0 + (i / items.length) * Math.PI * 2, dx = Math.cos(a) * r, dy = Math.sin(a) * r;
  return A(rol, dx, dy, toward(dx, dy), pose, look, kans);
});
const P = (id, dx = 0, dy = 0, da = 0) => ({ id, dx, dy, da });

// Eén definitie per vignet: plek, uren [van, tot) (tot boven 24 loopt door na middernacht), weer ('droog' | 'elk' | 'regen'), dagen ('elk' |
// 'weekend' | 'werkdag' | 'markt'), kans (0..1 per blok, als dit vignet gekozen is), gewicht (kans om gekozen te worden naast de andere
// van de plek), rollen en props in het lokale vlak (x voor, y opzij; hoek 0 kijkt langs +x, de aanroeper draait het hele vignet).
// rook: een rookpluim (deeltjes in vignettenlive); hond: een hond erbij (wildlife.js); aanwater: de voorkant naar het water;
// geluid: een bestaand geluid uit streeteventlive.js (busker, marktgeroezemoes).
export const VIGNETTEN = {
  // --- Noorderplantsoen ---
  picknick_gitaar: {
    nl: 'Picknick met een gitaar, blikjes en een wegwerpbarbecue', plek: 'plantsoen_gras', uren: [12, 21], weer: 'droog', dagen: 'elk', kans: 0.7, gewicht: 3, rook: true, hond: true, geluid: 'busker',
    props: [P('picknickkleed'), P('wegwerpbarbecue', 3.4, 1.2, 0.6)],
    rollen: [A('gitarist', -0.2, 0.9, toward(-0.2, 0.9), 'muziek', 'student'), ...ring([['picknicker', 'sit', 'student'], ['picknicker', 'drinken', 'student'], ['picknicker', 'klappen', 'student'], ['picknicker', 'sit', 'gewoon', 0.7]], 1.7, 2.3), A('kok', 3.0, 0.6, Math.PI + 0.4, 'gebaren', 'student')],
  },
  lezende_op_kleed: {
    nl: 'Een lezende vrouw op een kleed, met een vriendin', plek: 'plantsoen_gras', uren: [11, 19], weer: 'droog', dagen: 'elk', kans: 0.65, gewicht: 2,
    props: [P('picknickkleed', 0, 0, 0.4)],
    rollen: [A('lezer', 0.2, 0.2, 0.7, 'lezen'), A('vriendin', -1.3, 1.0, toward(-1.3, 1.0), 'drinken'), A('wandelaar', 5.5, -3, Math.PI - 0.4, null, 'gewoon', 0.6)],
  },
  frisbee_hond: {
    nl: 'Met de hond frisbeeën', plek: 'plantsoen_gras', uren: [8, 20], weer: 'droog', dagen: 'elk', kans: 0.6, gewicht: 2.5, hond: true,
    rollen: [A('werper', 0, 0, 0, 'frisbee'), A('kijker', -2.4, 1.6, 0.2, 'klappen', 'gewoon', 0.7), A('kijker', -2.6, -1.2, -0.1, 'talk', 'gewoon', 0.6)],
  },
  barbecue_vrienden: {
    nl: 'Vrienden rond een barbecue', plek: 'plantsoen_gras', uren: [15.5, 22], weer: 'droog', dagen: 'elk', kans: 0.55, gewicht: 2, rook: true,
    props: [P('wegwerpbarbecue')],
    rollen: ring([['kok', 'gebaren', 'student'], ['gast', 'drinken', 'student'], ['gast', 'eten', 'student'], ['gast', 'talk', 'gewoon'], ['gast', 'drinken', 'gewoon', 0.7]], 1.6, 0.4),
  },
  // --- vijver ---
  kinderen_vijver: {
    nl: 'Studenten frisbeeën bij de vijver, een wandelaar kijkt mee', plek: 'plantsoen_vijver', uren: [10, 18.5], weer: 'droog', dagen: 'elk', kans: 0.7, gewicht: 3, aanwater: true,
    rollen: [A('kind', 0, -0.8, 0, 'crouch', 'kind'), A('kind', 0.6, 0.9, 0.2, 'handenomhoog', 'kind'), A('kind', -0.8, 0.2, -0.3, 'klappen', 'kind', 0.8), A('ouder', -3, 0.2, 0, 'phone'), A('ouder', -3.4, 1.4, 0.1, 'drinken', 'gewoon', 0.6)],
  },
  vijver_koppel: {
    nl: 'Een stelletje op een bankje bij de vijver', plek: 'plantsoen_vijver', uren: [16, 22], weer: 'droog', dagen: 'elk', kans: 0.5, gewicht: 1.5, aanwater: true,
    props: [P('bank', 0, 0, 0)],
    rollen: [A('zitter', 0, -0.35, 0, 'sit'), A('zitter', 0, 0.35, 0, 'sit')],
  },
  pad_straatmuzikant: {
    nl: 'Een straatmuzikant op het pad met een open gitaarkoffer', plek: 'plantsoen_pad', uren: [11, 20.5], weer: 'droog', dagen: 'elk', kans: 0.55, gewicht: 2, geluid: 'busker',
    props: [P('gitaarkoffer', 0.9, 0, Math.PI / 2)],
    rollen: [A('muzikant', 0, 0, 0, 'muziek'), A('luisteraar', 3.2, -1.2, Math.PI - 0.3, 'klappen'), A('luisteraar', 3.5, 0.9, Math.PI + 0.3, 'foto', 'gewoon', 0.6)],
  },
  pad_bankje: {
    nl: 'Twee wandelaars praten op een bankje', plek: 'plantsoen_pad', uren: [9, 20], weer: 'droog', dagen: 'elk', kans: 0.55, gewicht: 2,
    props: [P('bank')],
    rollen: [A('zitter', 0, -0.4, 0, 'sit'), A('zitter', 0, 0.4, 0.15, 'sit'), A('wandelaar', 2.2, 1.5, Math.PI - 0.6, 'call', 'gewoon', 0.5)],
  },
  // --- Grote Markt en Vismarkt ---
  terras_gesprek: {
    nl: 'Een terras met gesprekken en drankjes', plek: 'grotemarkt', uren: [11, 23.5], weer: 'droog', dagen: 'elk', kans: 0.85, gewicht: 4,
    props: [P('terrastafel', 0, 0, 0), P('terrastafel', 0, 3.2, 0)],
    rollen: [A('gast', 0, -0.62, Math.PI / 2, 'sit'), A('gast', 0, 0.62, -Math.PI / 2, 'sit'), A('gast', 0, 2.58, Math.PI / 2, 'sit'), A('gast', 0, 3.82, -Math.PI / 2, 'sit', 'gewoon', 0.8), A('ober', 1.6, 1.5, Math.PI, 'overhandigen', 'gewoon', 0.7)],
  },
  kroketpauze: {
    nl: 'Collega\'s met een kroket in de lunchpauze', plek: 'grotemarkt', uren: [11.5, 14], weer: 'droog', dagen: 'werkdag', kans: 0.8, gewicht: 3,
    props: [P('bank', 0, 0, 0)],
    rollen: [A('collega', 1.4, -0.5, Math.PI - 0.3, 'eten'), A('collega', 1.5, 0.6, Math.PI + 0.3, 'eten'), A('collega', 2.5, 0, Math.PI, 'gebaren', 'gewoon', 0.7)],
  },
  markt_muzikant: {
    nl: 'Een straatmuzikant met publiek op de Grote Markt', plek: 'grotemarkt', uren: [10, 21], weer: 'droog', dagen: 'elk', kans: 0.5, gewicht: 2, geluid: 'busker',
    props: [P('gitaarkoffer', 0.9, 0, Math.PI / 2)],
    rollen: [A('muzikant', 0, 0, 0, 'muziek'), A('luisteraar', 3.0, -1.6, Math.PI - 0.5, 'klappen'), A('luisteraar', 3.4, 0.2, Math.PI, 'foto'), A('luisteraar', 3.0, 1.9, Math.PI + 0.5, 'talk', 'gewoon', 0.7), A('luisteraar', 4.4, -0.6, Math.PI, 'handenomhoog', 'kind', 0.5)],
  },
  markt_selfie: {
    nl: 'Een groepje maakt een foto voor de Martinitoren', plek: 'grotemarkt', uren: [10, 20.5], weer: 'elk', dagen: 'elk', kans: 0.55, gewicht: 1.5,
    rollen: [A('fotograaf', 0, 0, 0, 'foto'), A('vriend', 1.1, 0.7, -2.5, 'handenomhoog'), A('vriend', 1.2, -0.6, 2.6, 'gebaren', 'gewoon', 0.7)],
  },
  markt_kramen: {
    nl: 'Kramen op de markt: kooplui en klanten onderhandelen', plek: 'grotemarkt', uren: [8.5, 17], weer: 'droog', dagen: 'markt', kans: 0.9, gewicht: 5, geluid: 'markt',
    props: [P('kraampje', 0, -1.6, 0), P('kraampje', 0, 1.6, 0)],
    rollen: [A('kraamhouder', -0.85, -1.6, 0, 'vendor'), A('klant', 1.4, -1.3, Math.PI, 'gebaren'), A('kraamhouder', -0.85, 1.6, 0, 'overhandigen', 'gewoon', 0.8), A('klant', 1.3, 1.8, Math.PI, 'overhandigen'), A('klant', 2.8, 0.2, Math.PI - 0.5, 'talk', 'gewoon', 0.6)],
  },
  vis_onderhandelen: {
    nl: 'Bij de viskraam: de koopman en een klant over de prijs', plek: 'vismarkt', uren: [9, 17], weer: 'droog', dagen: 'markt', kans: 0.9, gewicht: 4, geluid: 'markt',
    props: [P('kraampje', 0, 0, 0)],
    rollen: [A('visboer', -0.85, 0, 0, 'vendor'), A('klant', 1.4, -0.4, Math.PI, 'gebaren'), A('klant', 1.5, 0.9, Math.PI + 0.2, 'overhandigen', 'gewoon', 0.7)],
  },
  vis_haring: {
    nl: 'Mensen eten staand een broodje bij de kraam', plek: 'vismarkt', uren: [11, 17.5], weer: 'droog', dagen: 'elk', kans: 0.6, gewicht: 2,
    props: [P('kraampje', 0, 0, 0)],
    rollen: [A('kraamhouder', -0.85, 0, 0, 'vendor'), A('eter', 1.5, -0.7, Math.PI - 0.2, 'eten'), A('eter', 1.6, 0.3, Math.PI + 0.1, 'eten'), A('eter', 2.6, 0.8, Math.PI + 0.5, 'drinken', 'gewoon', 0.7)],
  },
  // --- Poelestraat ---
  poelestraat_groepje: {
    nl: 'Een groepje rondhangers in de avond, gesprekken en gelach', plek: 'poelestraat', uren: [20.5, 26], weer: 'droog', dagen: 'elk', kans: 0.9, gewicht: 4,
    rollen: ring([['rondhanger', 'gebaren', 'student'], ['rondhanger', 'drinken', 'student'], ['rondhanger', 'talk', 'student'], ['rondhanger', 'drinken', 'student'], ['rondhanger', 'gebaren', 'gewoon', 0.8], ['rondhanger', 'talk', 'gewoon', 0.6]], 1.5, 0.3),
  },
  poelestraat_kroegdeur: {
    nl: 'Een rij voor de kroeg: wachten, bellen, kletsen', plek: 'poelestraat', uren: [21, 26], weer: 'elk', dagen: 'weekend', kans: 0.85, gewicht: 3,
    rollen: [A('wachtende', 0, 0, 0, 'phone', 'student'), A('wachtende', 0.9, 0.1, 0, 'talk', 'student'), A('wachtende', 1.8, 0, 0, 'gebaren', 'student'), A('wachtende', 2.7, 0.15, 0, 'horloge', 'gewoon', 0.7), A('portier', -1.6, 0.6, Math.PI, null, 'gewoon', 0.8)],
  },
  poelestraat_fietspaar: {
    nl: 'Twee op één fiets: een stelletje houdt halt', plek: 'poelestraat', uren: [19, 26], weer: 'droog', dagen: 'elk', kans: 0.55, gewicht: 2, fietspaar: true,
    props: [P('fietszwart', 0, 0, 0)],
    rollen: [A('fietser', 0.1, -0.1, -0.8, 'talk', 'student'), A('passagier', -0.7, 0.5, -2.4, 'drinken', 'student')],
  },
  poelestraat_zanger: {
    nl: 'Een straatzanger met gitaar in de avond', plek: 'poelestraat', uren: [19, 24.5], weer: 'droog', dagen: 'elk', kans: 0.5, gewicht: 2, geluid: 'busker',
    props: [P('gitaarkoffer', 1.0, 0.1, Math.PI / 2)],
    rollen: [A('muzikant', 0, 0, 0, 'muziek', 'student'), A('zanger', 0.2, 1.1, -0.2, 'zingen', 'student'), A('luisteraar', 3.2, 0, Math.PI, 'klappen', 'gewoon', 0.8), A('luisteraar', 3.6, 1.4, Math.PI + 0.4, 'handenomhoog', 'student', 0.6)],
  },
  // --- station ---
  station_koffers: {
    nl: 'Reizigers met rolkoffers op het stationsplein', plek: 'station', uren: [6, 23], weer: 'droog', dagen: 'elk', kans: 0.9, gewicht: 4,
    props: [P('rolkoffer', 0.3, -0.5, 0.2), P('rolkoffer', 0.4, 1.2, 0.6), P('rolkoffer', 2.4, 0.2, 0)],
    rollen: [A('reiziger', 0, -0.2, 0, 'horloge'), A('reiziger', 0.1, 0.9, 0.1, 'phone'), A('reiziger', 2.1, 0.6, -0.2, 'call', 'gewoon', 0.8)],
  },
  station_fietskratten: {
    nl: 'Fietsers laden kratten op de bagagedrager', plek: 'station', uren: [7, 19.5], weer: 'droog', dagen: 'elk', kans: 0.65, gewicht: 2.5,
    props: [P('fietszwart', 0, -1, 1.57), P('fietskrat', 1.4, -1.3, 0), P('fietszwart', 0, 1, 1.57), P('fietskrat', 1.3, 1.5, 0.3)],
    rollen: [A('fietser', 0.9, -1.3, Math.PI, 'crouch'), A('fietser', 0.8, 1.5, Math.PI, 'talk'), A('fietser', 2.6, 0, Math.PI, 'gebaren', 'gewoon', 0.6)],
  },
  station_regen: {
    nl: 'Wachten onder de overkapping tijdens een bui', plek: 'station', uren: [6, 24], weer: 'regen', dagen: 'elk', kans: 1, gewicht: 6,
    props: [P('rolkoffer', 0.5, 0.2, 0.3)],
    rollen: ring([['wachtende', 'phone'], ['wachtende', 'horloge'], ['wachtende', 'talk'], ['wachtende', 'krabben', 'gewoon', 0.7]], 1.1, 0.5),
  },
  // --- kade en rondvaart ---
  rondvaart_kijkers: {
    nl: 'Wandelaars bekijken de rondvaartboot', plek: 'kade', uren: [10, 18], weer: 'droog', dagen: 'elk', kans: 0.75, gewicht: 3, aanwater: true,
    rollen: [A('kijker', 0, -1.1, 0, 'foto'), A('kijker', 0.1, 0.1, 0.1, 'gebaren', 'kind'), A('kijker', -0.1, 1.2, -0.1, 'talk'), A('kijker', 1.3, 0.4, -0.2, 'handenomhoog', 'kind', 0.6)],
  },
  kade_picknick: {
    nl: 'Een stel eet een kroket op de kade met de benen over de rand', plek: 'kade', uren: [12, 20], weer: 'droog', dagen: 'elk', kans: 0.5, gewicht: 2, aanwater: true,
    rollen: [A('eter', 0, -0.5, 0, 'sit'), A('eter', 0, 0.5, 0, 'eten'), A('wandelaar', -3.5, 0, 0.2, 'drinken', 'gewoon', 0.5)],
  },
  // --- Oosterpoort ---
  poppodium_rij: {
    nl: 'De rij voor het poppodium: stempels en jassen, veel ongeduld', plek: 'oosterpoort', uren: [19, 24], weer: 'elk', dagen: 'weekend', kans: 0.85, gewicht: 3,
    props: [P('paaltje', -0.8, 0, 0), P('paaltje', 3.4, 0, 0)],
    rollen: [A('wachtende', 0, 0.1, 0, 'phone', 'student'), A('wachtende', 0.9, 0, 0, 'talk', 'student'), A('wachtende', 1.8, 0.2, 0, 'gebaren', 'student'), A('wachtende', 2.7, 0, 0, 'drinken', 'student', 0.8), A('wachtende', 1.3, -1.0, 0.1, 'horloge', 'gewoon', 0.6)],
  },
};
export const VIGNET_IDS = Object.keys(VIGNETTEN);

// ---- de speciale vignetten: concert en wedstrijddag ----------------------------------------------------------------------------------------
// Het concert (avondevent, aan en uit te zetten): een band van vier op een podium en een publiek dat meespringt. Het publiek deelt DRIE clips
// (meespringen, handenomhoog, klappen) met een eigen fase per figuur (animOffset), zodat 60 figuren met drie rekenwegen van de houding komen.
export const CONCERT = {
  plek: 'oosterpoort', uren: [20.5, 24], dagen: [DAG.vr, DAG.za], kansAndere: 0.15, publiek: 44, band: 4, podiumOffset: { dx: 0, dy: -9 }, nl: 'Avondoptreden bij de Oosterpoort',
  bandRollen: [
    { rol: 'zanger', dx: 0, dy: 0, pose: 'zingen' }, { rol: 'gitarist', dx: -1.8, dy: 0.6, pose: 'muziek' },
    { rol: 'gitarist', dx: 1.8, dy: 0.6, pose: 'muziek' }, { rol: 'drummer', dx: 0, dy: 1.9, pose: 'drummen' },
  ],
  clips: ['meespringen', 'handenomhoog', 'klappen'],
};
const pickOf = (list, u) => list[Math.min(list.length - 1, Math.floor(u * list.length))];
// Is er een concert? opties.aan (standaard aan) is de schakelaar van de speler/perfoff. -> null | { dag, publiek, band }
export function concertPlan(dag, uur, opties = {}) {
  if (opties.aan === false || !inUren(CONCERT.uren, uur)) return null;
  const wd = weekdayOfGameDay(dag);
  const speelt = CONCERT.dagen.includes(wd) || hash3(dag, 91, 1) < CONCERT.kansAndere;
  if (!speelt) return null;
  const vol = 0.7 + 0.3 * hash3(dag, 91, 2);   // een volle en een rustiger avond
  return { dag, plek: CONCERT.plek, publiek: Math.round(CONCERT.publiek * vol), band: CONCERT.bandRollen.length, nl: CONCERT.nl };
}
// De figuren van het publiek in een waaier voor het podium (x naar het podium toe, y opzij): rij voor rij dichter bij de band. Elk heeft een
// clip, een fase en een look; deterministisch uit (dag, index).
export function concertPubliek(dag, n) {
  const out = [];
  let rij = 0, inRij = 0, perRij = 7;
  for (let i = 0; i < n; i++) {
    if (inRij >= perRij) { rij++; inRij = 0; perRij += 1; }
    const u = perRij > 1 ? inRij / (perRij - 1) - 0.5 : 0, breed = 1.0 + perRij * 0.62;
    const dx = 4.5 + rij * 1.15, dy = u * breed * 2 + (hash3(dag, i, 3) - 0.5) * 0.35;
    const clip = rij === 0 ? pickOf(CONCERT.clips.slice(0, 2), hash3(dag, i, 4)) : pickOf(CONCERT.clips, hash3(dag, i, 4));
    out.push({ rol: 'publiek', dx, dy, da: Math.PI, pose: clip, look: hash3(dag, i, 5) < 0.55 ? 'student' : 'gewoon', fase: hash3(dag, i, 6) * Math.PI * 2, rij });
    inRij++;
  }
  return out;
}

// De wedstrijddag: alleen op een thuiswedstrijd van De Noorderlichters (de verzonnen stadsclub, fansjaal.js), in de uren erom heen. Een groep
// supporters in groen-wit met vlaggen op het plein voor het stadion, twee tot vier politieruiters (policemounts.js, rustige patrouille) en een
// snackkraam met groen-witte luifel. Geen echte club, geen echt embleem; het clubwapen is een verzonnen schild (groen met een wit lichtje).
export const WEDSTRIJD = {
  plek: 'euroborg', supportersMax: 18, ruitersMax: 3, vlaggenMax: 5, patrouilleStraal: 170, nl: `Wedstrijddag van ${CLUB_NAME}`,
  wapen: { vorm: 'schild', kleuren: [CITY_COLORS.green, CITY_COLORS.white], naam: CLUB_NAME },
};
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// -> null | { fase: 'voor' | 'spel' | 'na', supporters, ruiters, vlaggen, kraam }
export function wedstrijdPlan(dag, uur, opties = {}) {
  if (opties.aan === false) return null;
  const kind = matchOnDay(dag);
  if (kind !== 'home') return null;
  const fase = matchPhase(kind, uur), ko = KICKOFF.home;
  if (!fase) return null;
  const k = fase === 'voor' ? smooth(ko - 3.8, ko - 1.6, uur) * (1 - 0.5 * smooth(ko - 0.8, ko, uur)) : fase === 'spel' ? 0.18 : 1 - smooth(ko + 1.9, ko + 4.1, uur);
  const supporters = Math.round(WEDSTRIJD.supportersMax * k);
  if (supporters <= 0) return null;
  const ruiters = fase === 'spel' ? 2 : Math.max(2, Math.min(WEDSTRIJD.ruitersMax, 2 + Math.round(k)));
  return { dag, fase, plek: WEDSTRIJD.plek, supporters, ruiters, vlaggen: Math.min(WEDSTRIJD.vlaggenMax, Math.ceil(supporters / 4)), kraam: fase !== 'spel' || k > 0.1, nl: WEDSTRIJD.nl };
}
// De supporters als figuren rond het plein (groepjes van vier, de eerste van elk groepje heeft een vlag); lokaal vlak: x naar het stadion.
export function wedstrijdSupporters(plan) {
  if (!plan) return { rollen: [], props: [] };
  const rollen = [], props = [];
  const pasen = ['gebaren', 'drinken', 'talk', 'klappen', 'handenomhoog', 'eten'];
  for (let i = 0; i < plan.supporters; i++) {
    const g = Math.floor(i / 4), j = i % 4, hoek = (g * 2.17 + 0.5), cx = Math.cos(hoek) * (7 + g * 3.2), cy = Math.sin(hoek) * (7 + g * 3.2);
    const a = (j / 4) * Math.PI * 2 + g, dx = cx + Math.cos(a) * 1.3, dy = cy + Math.sin(a) * 1.3;
    const pose = pasen[Math.floor(hash3(plan.dag, i, 11) * pasen.length)];
    rollen.push({ rol: 'supporter', dx, dy, da: toward(Math.cos(a) * 1.3, Math.sin(a) * 1.3), pose, look: 'fan', fase: hash3(plan.dag, i, 12) * 6.28, groep: g });
    if (j === 0 && props.length < plan.vlaggen) props.push(P('groenwitvlag', dx + 0.5, dy + 0.3, 0));
  }
  return { rollen, props };
}
// Het snackkraam bij de wedstrijd: kraam met luifel, een medewerker die bakt en overhandigt en twee wachtenden (eten).
export function wedstrijdKraam(plan) {
  if (!plan || !plan.kraam) return null;
  return {
    props: [P('snackkraamgw', -9, -8, 0.3)],
    rollen: [A('kraamhouder', -9.7, -8.6, 0.3, 'overhandigen'), A('wachtende', -7.2, -8.2, Math.PI + 0.3, 'eten', 'fan'), A('wachtende', -7.1, -6.9, Math.PI + 0.5, 'drinken', 'fan', 0.8)],
  };
}

// ---- de keuze per plek -------------------------------------------------------------------------------------------------------------------------------
export const blokVan = (uur) => Math.floor(norm24(uur) / BLOK_UREN);
const dagenOk = (v, wd) => v.dagen === 'elk' || (v.dagen === 'weekend' && (wd === DAG.vr || wd === DAG.za || wd === DAG.zo)) || (v.dagen === 'werkdag' && wd >= DAG.ma && wd <= DAG.vr) || (v.dagen === 'markt' && MARKTDAGEN.includes(wd));
const weerOk = (v, wet) => v.weer === 'elk' || (v.weer === 'droog' && !(wet > 0.25)) || (v.weer === 'regen' && wet > 0.25);

// Het vignet van een plek in dit blok (of null). ctx: { wet }. Deterministisch: dezelfde (plek, dag, uur, weer) geeft overal hetzelfde.
// De kandidaten zijn de vignetten die in het hele blok kunnen (het blokmidden in hun uren, dag en dagdeel), zodat de keuze niet midden in
// een blok omslaat; of het er nu ook staat hangt aan het huidige uur en het weer.
export function vignetKeuze(plekId, dag, uur, ctx = {}) {
  const wd = weekdayOfGameDay(dag), blok = blokVan(uur), mid = blok * BLOK_UREN + BLOK_UREN / 2, wet = ctx.wet || 0;
  const cands = VIGNET_IDS.filter((id) => { const v = VIGNETTEN[id]; return v.plek === plekId && dagenOk(v, wd) && (v.weer === 'regen' ? wet > 0.25 : true) && inUren(v.uren, mid); });
  if (!cands.length) return null;
  const pi = PLEK_IDS.indexOf(plekId) + 1;
  let tot = 0;
  for (const id of cands) tot += VIGNETTEN[id].gewicht;
  let r = hash3(dag, pi, blok * 7 + 1) * tot, id = cands[cands.length - 1];
  for (const c of cands) { r -= VIGNETTEN[c].gewicht; if (r < 0) { id = c; break; } }
  const v = VIGNETTEN[id];
  if (hash3(dag, pi, blok * 7 + 2) >= v.kans) return null;
  if (!inUren(v.uren, uur) || !weerOk(v, wet)) return null;
  return id;
}

// Alle vignetten van dit moment: [{ key, id, plek, seed, soort }], soort 'vignet' | 'concert' | 'wedstrijd'. opties: { concert, wedstrijd, vignetten } (standaard aan).
export function actieveVignetten(dag, uur, ctx = {}, opties = {}) {
  const out = [];
  if (opties.vignetten !== false) {
    for (const plek of PLEK_IDS) {
      const id = vignetKeuze(plek, dag, uur, ctx);
      if (id) out.push({ key: `${id}@${dag}`, id, plek, seed: Math.floor(hash3(dag, PLEK_IDS.indexOf(plek), blokVan(uur)) * 1e6), soort: 'vignet' });
    }
  }
  const c = concertPlan(dag, uur, { aan: opties.concert });
  if (c) out.push({ key: `concert@${dag}`, id: 'concert', plek: c.plek, seed: Math.floor(hash3(dag, 91, 3) * 1e6), soort: 'concert', plan: c });
  const w = wedstrijdPlan(dag, uur, { aan: opties.wedstrijd });
  if (w) out.push({ key: `wedstrijd@${dag}`, id: 'wedstrijd', plek: w.plek, seed: Math.floor(hash3(dag, 92, 1) * 1e6), soort: 'wedstrijd', plan: w });
  return out;
}

// De rollen van een vignet met de optionele (kans) al beslist uit het zaad: [{ rol, dx, dy, da, pose, look, seed }] en de props.
export function rollenVan(id, seed) {
  const v = VIGNETTEN[id];
  if (!v) return null;
  const rollen = [];
  v.rollen.forEach((r, i) => {
    if (r.kans != null && !(hash3(seed, i, 21) < r.kans)) return;
    rollen.push({ rol: r.rol, dx: r.dx, dy: r.dy, da: r.da, pose: r.pose, look: r.look || 'gewoon', seed: Math.floor(hash3(seed, i, 22) * 1e6), fase: hash3(seed, i, 23) * Math.PI * 2 });
  });
  return { rollen, props: v.props || [], vignet: v };
}
// Het lokale vlak naar de wereld: (dx, dy) draaien met `hoek` rond (x, y).
export function naarWereld(x, y, hoek, dx, dy) {
  const c = Math.cos(hoek), s = Math.sin(hoek);
  return { x: x + c * dx - s * dy, y: y + s * dx + c * dy };
}

// ---- de drukte: extra figuranten op de drukke plekken ---------------------------------------------------------------------------------------
// Op het station, de Grote Markt, de Vismarkt en in de Poelestraat staan er extra figuranten, in kleine groepjes die praten of wachten. Hun
// aantal volgt het uur (spitsen, lunch, avond) en de plek (PLEKKEN[..].drukte); hard begrensd per plek (DRUKTE.maxPerPlek) en samen met
// de vignetten onder MAX_ACTIEF. Ze staan vast (geen pad): de gewone voetgangers lopen er omheen, zoals om een wachtende.
export const DRUKTE = { maxPerPlek: 8, ring: [5, 15], poses: ['talk', 'phone', 'gebaren', 'horloge', null, 'drinken'] };
export function drukteFactor(uur) {
  const h = norm24(uur);
  if (h < 7 || h >= 24) return 0;
  if (h < 9.5) return 0.55 + 0.45 * smooth(7, 8.2, h) * (1 - smooth(9, 9.5, h) * 0.4);
  if (h >= 11.5 && h < 14) return 0.8;
  if (h >= 16 && h < 18.5) return 0.95;
  if (h >= 18.5 && h < 23) return 0.7;
  return 0.35;
}
export function drukteAantal(plekId, uur, wet = 0) {
  const p = PLEKKEN[plekId];
  if (!p || !p.drukte) return 0;
  return Math.max(0, Math.round(DRUKTE.maxPerPlek * p.drukte * drukteFactor(uur) * (wet > 0.25 ? 0.5 : 1)));
}
// De figuranten van een plek: kleine groepjes rond vaste ankers op een ring, deterministisch uit (dag, plek, blok).
export function drukteRollen(plekId, dag, uur, wet = 0) {
  const n = drukteAantal(plekId, uur, wet), pi = PLEK_IDS.indexOf(plekId) + 1, blok = blokVan(uur), out = [];
  for (let i = 0; i < n; i++) {
    const g = Math.floor(i / 2), a = hash3(dag, pi * 17 + g, blok + 31) * Math.PI * 2, r = DRUKTE.ring[0] + hash3(dag, pi * 17 + g, blok + 32) * (DRUKTE.ring[1] - DRUKTE.ring[0]);
    const cx = Math.cos(a) * r, cy = Math.sin(a) * r, b = i % 2 ? Math.PI : 0;
    const dx = cx + Math.cos(b) * 0.55, dy = cy + Math.sin(b) * 0.55;
    out.push({ rol: 'figurant', dx, dy, da: toward(Math.cos(b) * 0.55, Math.sin(b) * 0.55), pose: DRUKTE.poses[Math.floor(hash3(dag, pi * 17 + i, blok + 33) * DRUKTE.poses.length)], look: hash3(dag, pi, i) < 0.15 ? 'kind' : 'gewoon', seed: Math.floor(hash3(dag, pi * 17 + i, blok + 34) * 1e6), fase: hash3(dag, i, 35) * 6.28 });
  }
  return out;
}

// ---- het budget -----------------------------------------------------------------------------------------------------------------------------------
// items: [{ key, x, y, n, animated }] (n figuren, animated: hoeveel met een bewegende houding), spelers: [{ x, y }]. Kiest de dichtstbijzijnde
// plekken tot MAX_ACTIEF figuren; elke gekozen plek krijgt `stil: true` als er geen speler binnen ANIM_R is of het geanimeerde budget op is.
// -> [{ key, stil }] (de volgorde is dichtbij eerst). Pure functie voor de test en voor vignettenlive.js.
export function budgetKies(items, spelers, opties = {}) {
  const maxActief = opties.maxActief ?? MAX_ACTIEF, maxAnim = opties.maxAnimated ?? MAX_GEANIMEERD, zichtR = opties.activeerR ?? ACTIVEER_R;
  const dMin = (it) => { let m = Infinity; for (const s of spelers) m = Math.min(m, Math.hypot(it.x - s.x, it.y - s.y)); return m; };
  const rij = items.map((it) => ({ it, d: dMin(it) })).filter((r) => r.d <= zichtR).sort((a, b) => a.d - b.d);
  let actief = 0, anim = 0;
  const uit = [];
  for (const { it, d } of rij) {
    if (actief + it.n > maxActief) continue;
    actief += it.n;
    const wil = d <= (opties.animR ?? ANIM_R) ? Math.min(it.animated ?? it.n, it.n) : 0;
    const mag = Math.max(0, Math.min(wil, maxAnim - anim));
    anim += mag;
    uit.push({ key: it.key, stil: mag < wil || wil === 0, geanimeerd: mag });
  }
  return uit;
}
// Hoeveel figuren van een vignet bewegen (BEWEGEND) en het totaal; voor de budgettest.
export function telVignet(id, seed = 1) {
  const r = rollenVan(id, seed);
  if (!r) return { n: 0, animated: 0 };
  return { n: r.rollen.length, animated: r.rollen.filter((x) => BEWEGEND.has(x.pose)).length };
}
