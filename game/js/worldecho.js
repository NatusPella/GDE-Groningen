// De wereld kent je (G44, #1499, besluit eigenaar 11-12): na een bekende missie herkennen voorbijgangers je (ze roepen je naam en
// zeggen wat je deed, in een tekstbel), en het nieuws op de radio en in het buurtkrantje vertelt wat er gebeurd is. Alleen tekst:
// geen nieuwe opnames (de radio toont een regel zonder stem als ondertitel met een zacht gemurmel, radio.js talkText).
//
// Puur en node-veilig: geen DOM, geen wereld, geen klok en geen Math.random. Toeval (roll 0..1) komt van de aanroeper, zodat
// scripts/worldecho_test.mjs alles narekent. livingworld.js hangt het aan het spel.
//
// Een echo hoort bij een verhaalstap (`naStap`: de stap is voorbij, zoals citystate.js voorwaardeKlaar) of bij een loopbaanrang
// (`loopbaan`). `tot`: de regel klopt niet meer zodra het verhaal voorbij die stap is (wie na M06 voor dief werd aangezien, is dat na
// M18 niet meer). `roep`: wat een voorbijganger roept, met {naam} voor wie je speelt; `nieuws`: één bulletinregel voor de radio en
// het krantje. Verzonnen namen, echte plekken, geen echte merken of personen (constitution 2); satire zonder leed (constitution 6).
//
// Samen spelen: per speler. Een gast wordt herkend naar zijn EIGEN verhaal en loopbaan (zijn eigen save, #429), door de voorbijgangers
// van de wereld van wie het spel opende; de tekstbel staat alleen op zijn eigen scherm. Het nieuws hoort hij op zijn eigen radio.
import { voorwaardeKlaar } from './citystate.js';
import { STEPS } from './storyarc.js';

export const ECHOES = [
  { id: 'e_bakkie', trigger: { naStap: 'M01' }, nieuws: 'In de binnenstad is een bakkie met een kast erop zonder één kras rond de Martinikerk gereden. Kenners spreken van vakwerk.',
    roep: ['Hé, {naam}! Nul krassen, hè? Ik zag het!', 'Jij bent die van het bakkie! Mijn kast mag ook wel eens mee.', '{naam}! Nog steeds nul krassen?'] },
  { id: 'e_pinnen', trigger: { naStap: 'M02' }, nieuws: 'Een pinautomaat aan de Herestraat at gisteren een pasje op. Het pasje is terug, de automaat heeft spijt.',
    roep: ['{naam}! Heb je je pasje nog?', 'Daar loopt die van de pinautomaat! Ik pin voortaan binnen.'] },
  { id: 'e_loket', trigger: { naStap: 'M03' }, nieuws: 'Het Loket bij de Grote Markt meldt een recordochtend: één formulier ingevuld, in één keer goed. Men is stil.',
    roep: ['Hé, {naam}! Formulier 7B al ingeleverd?', 'Jij bent toch die het Loket heeft overleefd?'] },
  { id: 'e_fietsrace', trigger: { naStap: 'M05' }, nieuws: 'Fietsrace vanaf het Academiegebouw: wind tegen, beide kanten op. De winnaar zegt dat het aan de benen lag, niet aan de wind.',
    roep: ['{naam}! Wind tegen, beide kanten op, hè!', 'Hé, de fietsracer! Ik trap ook altijd tegen de wind in.'] },
  { id: 'e_terras', trigger: { naStap: 'N10' }, nieuws: 'Op een terras aan de Grote Markt is een hele middag geen dienblad gevallen. De ober is nog steeds verbaasd.',
    roep: ['{naam}! Nog een rondje? Niet kantelen, hè!'] },
  { id: 'e_eieren', trigger: { naStap: 'M09' }, nieuws: 'In Warffum zijn de laatste eieren van het Hogeland heel aangekomen. Allemaal. De kippen nemen het als compliment.',
    roep: ['Hé, {naam}! Waren ze heel, die eieren?', 'Jij bent de eierkoerier van Warffum! Rustig rijden, hè.'] },
  { id: 'e_wierde', trigger: { naStap: 'M10' }, nieuws: 'Op een wierde bij de kerk reed een zwarte trekker met vlaggetjes. Getuigen spreken van een limo, de kerk van een trekker.',
    roep: ['{naam}! Die trekker met de vlaggetjes, wie was dat nou?'] },
  { id: 'e_bieten', trigger: { naStap: 'A1' }, nieuws: 'De bietenoogst bij Hoogkerk is binnen: vier rijen, één trekker, nul bieten op de weg. Een record, zegt de loonwerker.',
    roep: ['Hé, {naam}! Nog bieten over?'] },
  { id: 'e_voetbal', trigger: { naStap: 'V3' }, nieuws: 'De Hoekers uit Warffum hebben een nieuwe linksbuiten. De trainer zegt dat het nog wennen is, voor de tegenstander.',
    roep: ['{naam}! Linksbuiten! Volgende week weer?', 'Hé, de linksbuiten van de Hoekers! Mooie schoenen.'] },
  { id: 'e_bus', trigger: { naStap: 'D2' }, nieuws: 'De streekbus naar Winsum reed gisteren op tijd, met een invaller achter het stuur. De vaste chauffeur ligt op de bank.',
    roep: ['{naam}! Rij je vandaag de bus naar Winsum?', 'Hé, de invaller! Stop je bij mij ook?'] },
  { id: 'e_trein', trigger: { naStap: 'D3' }, nieuws: 'Een stoptrein reed gisteren met een invaller in de cabine. Hij stopte overal, ook waar hij moest stoppen.',
    roep: ['Hé, {naam}! Rijdt de trein vandaag weer?'] },
  { id: 'e_rondvaart', trigger: { naStap: 'Z1' }, nieuws: 'Veertig toeristen voeren gisteren over de Diepenring met een invaller aan het roer. Niemand nat, op één hoed na.',
    roep: ['{naam}! Ik zat in je rondvaartboot! Mijn hoed niet.'] },
  { id: 'e_graan', trigger: { naStap: 'M15' }, nieuws: 'Boven Midwolda vloog een vliegtuig met een spandoek laag over het graan. Het graan boog, het spandoek bleef hangen.',
    roep: ['Hé, {naam}! Ik zag je spandoek over het graan!'] },
  { id: 'e_vet', trigger: { naStap: 'M07' }, nieuws: 'Een tankwagen vol frituurvet maakte gisteren een omweg naar de Oosterpoort. De eierballen van Grunn zijn gered, zegt men.',
    roep: ['{naam}! Is er nog vet? Ik wil een eierbal.', 'Hé, jij hebt toch dat vet terug? Held!'] },
  { id: 'e_fatbikes', trigger: { naStap: 'M08' }, nieuws: 'In de Oude Ebbingestraat liep iemand te voet door een rij fatbikes. De fatbikes waren daar niet op voorbereid.',
    roep: ['Hé, {naam}! Fatbikes tellen niet als fiets, hè!'] },
  { id: 'e_museum', trigger: { naStap: 'M06' }, tot: 'M18', nieuws: 'Uit het museum is een gouden bal verdwenen. Volgens de beveiliging stond het museum er al zo bij. De politie zoekt twee Stadjers.',
    roep: ['Hé, {naam}... Ik heb niks gezien, hoor.', 'Jij bent toch die van het museum? Ik zeg niks.', '{naam}! Waar is die bal? Grapje. Of niet?'] },
  { id: 'e_skutsje', trigger: { naStap: 'M11' }, nieuws: 'Bij Lauwersoog haalde een snelle boot een skûtsje in voor de sluizen. De Friezen noemen het lenen, de Groningers ook.',
    roep: ['{naam}! Hard gevaren, bij Lauwersoog!'] },
  { id: 'e_containers', trigger: { naStap: 'M13' }, nieuws: 'In de Eemshaven voer vannacht een container leeg uit. Volgens de haven was hij altijd al leeg. Niemand gelooft de haven.',
    roep: ['Hé, {naam}! Wat zat er nou in die container?'] },
  { id: 'e_dijk', trigger: { naStap: 'M14' }, nieuws: 'Een deurwaarder kwam vanochtend te laat bij de sluis in Delfzijl. Iemand was eerder, met de zon nog op de dijk.',
    roep: ['{naam}! Jij was eerder bij de sluis dan de deurwaarder!'] },
  { id: 'e_kroegentocht', trigger: { naStap: 'M16' }, nieuws: 'Op de kermis in Winschoten zijn twee mannen langs drie tenten gevolgd tot ze moe waren. Dat duurde langer dan gedacht.',
    roep: ['Hé, {naam}! Nog eentje dan?'] },
  { id: 'e_bruggen', trigger: { naStap: 'M17' }, nieuws: 'In Veendam gingen elf bruggen open en weer dicht, in de goede volgorde. Een mosterdschip kwam er niet door.',
    roep: ['{naam}! Open, dicht! Ik stond voor de brug, maar het was het waard.'] },
  { id: 'e_onschuldig', trigger: { naStap: 'M18' }, nieuws: 'Wie draaide de museumcamera\'s uit? Niet de twee Stadjers, blijkt uit een logboek. De politie biedt haar excuses aan, een beetje.',
    roep: ['Hé, {naam}! Dus jullie waren het niet! Ik wist het.', '{naam}! Sorry dat ik dacht dat je een dief was.', 'Daar is {naam}! Onschuldig, stond in de krant.'] },
  { id: 'e_stoom', trigger: { naStap: 'M19' }, nieuws: 'Een stilstaande stoomtrein in Veendam reed gisteren toch. De juryleden aan boord zijn vrij en hebben honger.',
    roep: ['{naam}! Tuut tuut! Mooi gereden met die stoomtrein.'] },
  { id: 'e_beleg', trigger: { naStap: 'M20' }, nieuws: 'Het Beleg van Bourtange had dit jaar veertig man, vijftien kartonnen kanonnen en één bal die terug is. Het fort staat nog.',
    roep: ['Hé, {naam}! Gewonnen in Bourtange, met kartonnen kanonnen!', '{naam}! Was je in Bourtange? Ik zag de kanonnen.'] },
  { id: 'e_snackwagen', trigger: { naStap: 'M22' }, nieuws: 'In een schuur bij Zuidhorn kreeg een rode auto een luik. Volgens de bouwer is het nu een snackwagen. Volgens de auto ook.',
    roep: ['{naam}! Wanneer gaat het luik open?', 'Hé, jij hebt toch een snackwagen? Ik kom!'] },
  { id: 'e_ontzet', trigger: { naStap: 'M26' }, nieuws: 'Op het Gronings Ontzet won een eierbal naar een recept uit 1953. De jury at er twee, de notaris wachtte tevergeefs.',
    roep: ['Hé, {naam}! De beste eierbal van Grunn!', '{naam}! Ik heb op het Ontzet in de rij gestaan voor je!', 'Daar is {naam}! Winnaar van het Ontzet!'] },
  { id: 'e_willemien', trigger: { naStap: 'M29' }, nieuws: 'In Loppersum is een huis verbouwd en een bewoonster thuisgebracht, met kat. Er was buurtfeest op het erf.',
    roep: ['{naam}! Bedankt voor het helpen met Willemien!'] },
  { id: 'e_proefbeleg', trigger: { naStap: 'M30' }, nieuws: 'Het proefbeleg van Bourtange is voorbij. Zeven vrienden, vier fronten en een bisschop die niet graag won. Hij won niet.',
    roep: ['Hé, {naam}! Hoe ging het proefbeleg?'] },
  // loopbaan: wie veel rijdt of brengt, valt op
  { id: 'e_taxi', trigger: { loopbaan: { vak: 'taxi', niveau: 2 } },
    roep: ['Taxi! O, {naam}, je hebt zeker vrij?', 'Hé, {naam}! Ik zat laatst bij je in de taxi.'] },
  { id: 'e_busvak', trigger: { loopbaan: { vak: 'bus', niveau: 2 } },
    roep: ['{naam}! Jij bent toch die buschauffeur die iedereen groet?'] },
  { id: 'e_bezorg', trigger: { loopbaan: { vak: 'bezorg', niveau: 2 } },
    roep: ['Hé, {naam}! Mijn pakketje kwam droog aan. Dank je!', '{naam}! Heb je nog een pakketje voor mij?'] },
  { id: 'e_landbouw', trigger: { loopbaan: { vak: 'landbouw', niveau: 2 } },
    roep: ['{naam}! Hoe staan de bieten?'] },
];

// Algemene herkenning zodra je een paar dingen gedaan hebt: de stad kent je gezicht, niet per se je daden.
export const FAME_LINES = ['Hé, dat is {naam}!', 'Kijk, {naam}! Die ken ik van de radio.', '{naam}! Mag ik op de foto?', 'Ben jij niet {naam}? Ik zei het toch!'];
export const FAME_MIN = 3; // zoveel echo's voor de stad je gezicht kent

const BY_ID = new Map(ECHOES.map((e) => [e.id, e]));
export const echoById = (id) => BY_ID.get(id) || null;

// Geldt deze echo nu? ctx zoals citystate.voorwaardeKlaar: { stapId (de huidige verhaalstap), niveaus: { vak: niveau } }, of met
// `done` (een Set met de gedane stappen, story.js getStorySteps): dan telt een stap als hij gedaan is. Dat is robuuster dan de huidige
// stap: een gekozen kan-stap ligt eerder in het verhaal, en na het laatste hoofdstuk is er geen huidige stap meer.
const triggerOk = (t, ctx) => (t && t.naStap && ctx && ctx.done ? ctx.done.has(t.naStap) : voorwaardeKlaar(t, ctx));
export function echoActive(e, ctx) {
  if (!e || !triggerOk(e.trigger, ctx)) return false;
  if (e.tot && triggerOk({ naStap: e.tot }, ctx)) return false;
  return true;
}
// In verhaalvolgorde (een loopbaanrang eerst, die weegt het minst): pickRecognition laat de laatste daden het zwaarst wegen.
const STEP_INDEX = new Map(STEPS.map((s, i) => [s.id, i]));
const orderOf = (e) => (e.trigger && e.trigger.naStap ? (STEP_INDEX.get(e.trigger.naStap) ?? -1) : -1);
const ORDERED = [...ECHOES].sort((a, b) => orderOf(a) - orderOf(b));
export const activeEchoes = (ctx) => ORDERED.filter((e) => echoActive(e, ctx));

// --- herkenning op straat ----------------------------------------------------------------------------------------------------------
export const RECOG_SCAN_S = 1;        // hoe vaak de glue kijkt (echte seconden)
export const RECOG_GAP_S = 50;        // nooit vaker dan eens per zoveel seconden: herkend worden is leuk, geen koor
export const RECOG_MIN_DIST = 2.5;    // m
export const RECOG_MAX_DIST = 13;     // m: roepen mag van een afstandje
export const RECOG_MAX_SPEED = 7;     // m/s: te voet, op de fiets of stapvoets; wie scheurt wordt niet herkend
export const RECOG_PED_COOLDOWN_S = 300;
export const RECOG_SHOW_S = 3.4;      // zo lang staat de bel
export const RECOG_RECENT = 6;        // zoveel laatste regels komen niet terug

export function makeRecogState() { return { lastAt: -1e9, recent: [] }; }

// De kans per scan dat er nu iemand roept: groeit met wat je deed (aantal actieve echo's), tot een plafond.
export function recogChance(nEchoes) {
  if (!(nEchoes > 0)) return 0;
  return Math.min(0.5, 0.12 + 0.04 * nEchoes);
}

// Mag deze voorbijganger roepen? p: { state, isCop, scene, ragdoll, carry, speechUntil, _recogAt }, pl: { x, y, speed }
export function canRecognize(g, now, p, pl, { wanted = 0, busy = false, dist } = {}) {
  if (!p || !pl || busy || wanted > 0) return false;
  if (now - g.lastAt < RECOG_GAP_S) return false;
  if (Math.abs(pl.speed || 0) > RECOG_MAX_SPEED) return false;
  if (p.isCop || p.scene || p.ragdoll || p.carry || p.dead || p.state === 'dead' || p.state === 'flee') return false;
  if (p.speechUntil > now) return false;
  if (now - (p._recogAt ?? -1e9) < RECOG_PED_COOLDOWN_S) return false;
  const d = dist ?? Math.hypot(p.x - pl.x, p.y - pl.y);
  return d >= RECOG_MIN_DIST && d <= RECOG_MAX_DIST;
}

// De regel: meestal over wat je het laatst deed (de nieuwste echo's wegen zwaarder), soms algemeen. Geen regel die net klonk.
// echoes: actieve echo's in verhaalvolgorde (oudste eerst); roll: toeval 0..1. Geeft { id, text, template } of null.
export function pickRecognition(g, echoes, naam, roll = 0) {
  const list = Array.isArray(echoes) ? echoes.filter((e) => e && Array.isArray(e.roep) && e.roep.length) : [];
  if (!list.length) return null;
  const lines = [];
  // de laatste drie echo's tellen vier, drie en twee keer mee, de rest één keer: wat je net deed, hoor je het vaakst
  list.forEach((e, i) => {
    const w = 1 + Math.max(0, 3 - (list.length - 1 - i));
    for (const t of e.roep) for (let k = 0; k < w; k++) lines.push({ id: e.id, t });
  });
  if (list.length >= FAME_MIN) for (const t of FAME_LINES) lines.push({ id: 'fame', t });
  let cands = lines.filter((l) => !g.recent.includes(l.t));
  if (!cands.length) cands = lines;
  const l = cands[Math.floor(Math.max(0, Math.min(0.999999, Number(roll) || 0)) * cands.length)];
  return { id: l.id, text: fillName(l.t, naam), template: l.t };
}
export function noteRecognized(g, p, now, template) {
  g.lastAt = now;
  if (p) p._recogAt = now;
  if (template) { g.recent.push(template); while (g.recent.length > RECOG_RECENT) g.recent.shift(); }
}
export const fillName = (t, naam) => String(t).replace(/\{naam\}/g, String(naam || 'jij').slice(0, 20));

// --- nieuws ------------------------------------------------------------------------------------------------------------------------
// Welke echo's zijn er bij gekomen sinds `known` (een Set met ids die al golden)? Geeft de nieuwe met een nieuwsregel; werkt `known` bij.
// De eerste aanroep (first=true) zet alleen de stand: wat al gebeurd was voor de sessie begon, is geen nieuws meer.
export function newEchoNews(known, ctx, first = false) {
  const out = [];
  for (const e of activeEchoes(ctx)) {
    if (known.has(e.id)) continue;
    known.add(e.id);
    if (!first && e.nieuws) out.push({ id: 'echo-' + e.id, text: e.nieuws });
  }
  return out;
}
