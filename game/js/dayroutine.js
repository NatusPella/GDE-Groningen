// Gewone dagen en flashbacks (#1370, bijbel 03 fase 2): het zuivere datamodel (geen DOM, geen wereld, geen THREE):
// scripts/dayroutine_test.mjs loopt het in node.
//
// Een gewone dag heeft vier korte, terugkerende dagdelen: het ochtendritueel (Tammo en Tessa), een buurtpraatje, een klein
// verzoekje (een bijbaantje van een paar minuten) en de avondafsluiting. Elk fragment is data met een voorwaarde (`na`: het
// verhaal is voorbij die stap) en komt per speler hooguit één keer. Een fragment noemt alleen namen die op dat moment al
// zijn ingeleid (NAME_INTRO) en loopt niet vooruit op het verhaal. Een flashback is een korte vertelscène die ontgrendelt
// op een verhaalmijlpaal en één keer speelt.
//
// Opslag: veld `dagen` in de save ({ v, gedaan: { id: dag }, deelDag: { deel: dag }, flash: { id: dag } }). Een save zonder
// veld, met een vreemd veld of met ids van een nieuwere versie leest tolerant (onbekende ids blijven staan): geen migratie.
// Samen spelen: de stand is van de speler zelf. Het fragment speelt lokaal bij wie het ziet (zijn eigen dagwissel en uur);
// een gast ziet de wereld-dressing van wie het spel opende, nooit zijn fragment. Wegvallen of later aansluiten verliest niets:
// `gedaan` staat in de eigen save van de speler.
import { STEPS } from './storyarc.js';

const DAGEN_VERSIE = 1;
const MAX_IDS = 200;
export const DAGDELEN = ['ochtend', 'buurt', 'verzoek', 'avond'];
// uren (speeltijd) waarin een dagdeel mag verschijnen: [van, tot)
export const DAGDEEL_UREN = { ochtend: [7, 11], buurt: [11, 17], verzoek: [9, 18], avond: [18, 23] };
export const dagdeelBijUur = (uur, al = []) => DAGDELEN.find((d) => !al.includes(d) && uur >= DAGDEEL_UREN[d][0] && uur < DAGDEEL_UREN[d][1]) || null;

// Wie is vanaf welke stap ingeleid (het fragment mag de naam pas noemen als het verhaal voorbij die stap is, of erbij is).
export const NAME_INTRO = {
  Tammo: 'M00', Tessa: 'M00', Veldkamp: 'M00', Rikus: 'M00', Berend: 'M01', Beppe: 'M01', Bert: 'h3-bert',
  Trijntje: 'N8', Sjoerd: 'M05', Geesje: 'T1', Dries: 'D1', Wassink: 'D1',
};
// Woorden die het verhaal pas later onthult: een gewone dag noemt ze niet vóór die stap.
export const LATE_WORDS = { snackwagen: 'M10', erfenis: 'M17', Jelle: 'J1', Euroborg: 'h10-euroborg', boerderij: 'K1', Ontzet: 'M26' };

// regels: [spreker, tekst]; `na`: voorbij die stap; `verzoek`: { plek, geld } voor het kleine bijbaantje.
export const GEWONE_DAGEN = [
  // --- ochtendritueel ---
  { id: 'o_koffie_flat', deel: 'ochtend', na: 'M00', wie: ['Tammo', 'Tessa'], regels: [
    ['Tessa', 'Koffie staat op het fornuis. Niet aanraken, ik ben nog niet wakker.'],
    ['Tammo', 'Je bent al een uur bezig met het rooster op de koelkast.'],
    ['Tessa', 'Dat is plannen. Plannen telt niet als wakker.']] },
  { id: 'o_band_escapade', deel: 'ochtend', na: 'M01', wie: ['Tammo', 'Tessa'], regels: [
    ['Tammo', 'De Escapade heeft weer een zachte band. Hij zucht, hoor je dat?'],
    ['Tessa', 'Dat is de pomp. Jij pompt, ik hou hem vast en kijk streng.'],
    ['Tammo', 'Streng kijken helpt niet.'],
    ['Tessa', 'Het helpt mij.']] },
  { id: 'o_pinpas', deel: 'ochtend', na: 'M02', wie: ['Tammo', 'Tessa'], regels: [
    ['Tessa', 'Pas, sleutels, telefoon. Zeg ze hardop.'],
    ['Tammo', 'Pas, sleutels, telefoon.'],
    ['Tessa', 'En nu nog eens, voor het geval de automaat luistert.']] },
  { id: 'o_omroeper_bel', deel: 'ochtend', na: 'h3-omroeper', wie: ['Tammo', 'Tessa'], regels: [
    ['Tammo', 'Hoor je dat? Die bel op de Grote Markt, dwars door het raam.'],
    ['Tessa', 'De stadsomroeper begint vroeg. Hij leest vandaag vast het weer voor.'],
    ['Tammo', 'Het is altijd zomer.'],
    ['Tessa', 'Daarom is het zo goed nieuws.']] },
  { id: 'o_appje_trijntje', deel: 'ochtend', na: 'N8', wie: ['Tessa', 'Tammo', 'Trijntje'], regels: [
    ['Tessa', 'Oma Trijntje heeft gebeld. Ze vroeg of we al gegeten hadden.'],
    ['Tammo', 'Het is half acht.'],
    ['Tessa', 'Dat zei ik ook. Ze zei: dan is het hoog tijd.']] },
  { id: 'o_eieren_geesje', deel: 'ochtend', na: 'M09', wie: ['Tammo', 'Tessa', 'Geesje'], regels: [
    ['Tammo', 'Er ligt nog een ei van Geesje op het aanrecht. Een heel ei, zonder barst.'],
    ['Tessa', 'Dat is een wonder. Laat het liggen, ik wil het een naam geven.'],
    ['Tammo', 'Je geeft alles een naam.'],
    ['Tessa', 'Dit heet Heel.']] },
  { id: 'o_na_kermis', deel: 'ochtend', na: 'M16', wie: ['Tammo', 'Tessa'], regels: [
    ['Tessa', 'Je ruikt nog naar suiker en frituurvet.'],
    ['Tammo', 'Jij hebt nog een pluche beer onder je arm.'],
    ['Tessa', 'Hij heet Gisteren. Hij blijft.']] },
  // --- buurtpraatje ---
  { id: 'b_veldkamp_duiven', deel: 'buurt', na: 'M00', wie: ['Veldkamp', 'Tammo'], regels: [
    ['Meneer Veldkamp', 'Moi. Mijn duiven vliegen weer naar jou toe.'],
    ['Tammo', 'Ik heb niets gedaan.'],
    ['Meneer Veldkamp', 'Dat zeggen ze allemaal. Ze kiezen zelf, jongen.']] },
  { id: 'b_berend_gips', deel: 'buurt', na: 'M01', wie: ['Berend', 'Tessa'], regels: [
    ['Berend', 'Gips jeukt.'],
    ['Tessa', 'Dat hoor je vaker.'],
    ['Berend', 'Niemand zegt erbij dat het ook nog drie weken jeukt.']] },
  { id: 'b_rikus_weerbericht', deel: 'buurt', na: 'h1-vismarkt', wie: ['Rikus'], regels: [
    ['Rikus (radio)', 'Het weer in Grunn: zon, een beetje wind en een meeuw met plannen.'],
    ['Rikus (radio)', 'Neem je fiets mee. Houd je frikandel vast.']] },
  { id: 'b_bert_dak', deel: 'buurt', na: 'h3-bert', wie: ['Bert', 'Tammo'], regels: [
    ['Bert', 'Er is er één vandaag niet teruggekomen. Hij had een afspraak, zeg ik.'],
    ['Tammo', 'Met wie?'],
    ['Bert', 'Dat vertelt hij mij niet. Dat vertelt hij alleen de wind.']] },
  { id: 'b_sjoerd_race', deel: 'buurt', na: 'M05', wie: ['Sjoerd', 'Tessa'], regels: [
    ['Sjoerd', 'Wie zei dat wind tegen ook een voordeel kan zijn?'],
    ['Tessa', 'Jij. Gisteren. Zeven keer.'],
    ['Sjoerd', 'Dan was het nog waar ook.']] },
  { id: 'b_dries_wassink', deel: 'buurt', na: 'D1', wie: ['Dries', 'Wassink'], regels: [
    ['Dries', 'Mevrouw Wassink wil weten of de koffiekan ook mee mag naar Winsum.'],
    ['Mevrouw Wassink', 'Niet de kan. De koffie.'],
    ['Dries', 'Dat is een andere discussie.']] },
  { id: 'b_trijntje_stoep', deel: 'buurt', na: 'N8', wie: ['Trijntje', 'Tessa'], regels: [
    ['Oma Trijntje', 'Kind, je loopt te snel. De stad loopt weg als je rent.'],
    ['Tessa', 'Hij blijft staan, Oma.'],
    ['Oma Trijntje', 'Dat zeggen ze ook van de Martinitoren, en toch heb ik hem een keer zien wiebelen.']] },
  // --- kleine verzoekjes ---
  { id: 'v_veldkamp_zakje', deel: 'verzoek', na: 'M02', wie: ['Veldkamp'], verzoek: { plek: 'Paddepoel', geld: 15 }, regels: [
    ['Meneer Veldkamp', 'Kun je een zakje graan van de kiosk naar mijn galerij brengen? Mijn knie zegt nee.'],
    ['Meneer Veldkamp', 'Het is dichtbij, en ik betaal met een glimlach en vijftien euro.']] },
  { id: 'v_bert_ring', deel: 'verzoek', na: 'h3-bert', wie: ['Bert'], verzoek: { plek: 'het station', geld: 20 }, regels: [
    ['Bert', 'Een ring voor de poot van een jonge duif. Hij ligt bij het loket bij het station. Haal je hem voor me?'],
    ['Bert', 'Niet bukken met je hoofd omhoog. Hij laat zich niet vangen door haast.']] },
  { id: 'v_sjoerd_band', deel: 'verzoek', na: 'M05', wie: ['Sjoerd'], verzoek: { plek: 'het Academiegebouw', geld: 18 }, regels: [
    ['Sjoerd', 'Mijn bandenplakset ligt bij de fietsenwinkel. Neem je hem mee naar het Academiegebouw? Ik sta daar klaar met een lekke band.'],
    ['Sjoerd', 'Je ziet me wel. Ik ben degene die wijst.']] },
  { id: 'v_trijntje_sleutel', deel: 'verzoek', na: 'N8', wie: ['Trijntje'], verzoek: { plek: 'de Noorderhaven', geld: 20 }, regels: [
    ['Oma Trijntje', 'Ik heb de sleutel van de schuur bij de buurvrouw laten liggen. Haal je hem, schat?'],
    ['Oma Trijntje', 'Vraag niet waarom hij daar ligt. Dat is een verhaal van veertig jaar.']] },
  { id: 'v_geesje_doos', deel: 'verzoek', na: 'M09', wie: ['Geesje'], verzoek: { plek: 'Warffum', geld: 25 }, regels: [
    ['Geesje', 'Een doos eieren, op de fiets of in de auto, naar het kerkplein. Als ze heel blijven geef ik je extra.'],
    ['Geesje', 'Blijven ze niet heel, dan is het een omelet. Ook goed.']] },
  { id: 'v_dries_kan', deel: 'verzoek', na: 'D1', wie: ['Dries'], verzoek: { plek: 'de bushalte', geld: 22 }, regels: [
    ['Dries', 'Mijn koffiekan staat nog bij de halte. Brengen? Liefst vóór de laatste bus.'],
    ['Dries', 'Mijn rug zegt: ga zitten. De bus zegt: rijden. Ik luister naar niemand.']] },
  // --- avondafsluiting ---
  { id: 'a_raam_straat', deel: 'avond', na: 'M00', wie: ['Tammo', 'Tessa'], regels: [
    ['Tessa', 'Raam open. De stad klinkt als een grote kamer waar iedereen tegelijk zacht praat.'],
    ['Tammo', 'Dat noem ik gezellig.'],
    ['Tessa', 'Dat noem ik huur.']] },
  { id: 'a_geld_tellen', deel: 'avond', na: 'M02', wie: ['Tammo', 'Tessa'], regels: [
    ['Tessa', 'We tellen het nog een keer. Voor de zekerheid.'],
    ['Tammo', 'Het is meer geworden.'],
    ['Tessa', 'Dat zeg ik nooit hardop. Dan schrikt het.']] },
  { id: 'a_kiezelfoto', deel: 'avond', na: 'h3-kiezelweek', wie: ['Tammo', 'Tessa'], regels: [
    ['Tammo', 'Waar is die foto van de Kiezelweek? Met die pen.'],
    ['Tessa', 'In de la. Onder de Escapade-papieren.'],
    ['Tammo', 'Je weet altijd waar het ligt.'],
    ['Tessa', 'Jij weet niet eens waar de la ligt.']] },
  { id: 'a_prikbord_trijntje', deel: 'avond', na: 'N8', wie: ['Tessa', 'Trijntje'], regels: [
    ['Tessa', 'Oma heeft ons op het prikbord gezet. Twee keer.'],
    ['Tammo', 'Waarom twee keer?'],
    ['Tessa', 'Eén keer als gasten en één keer als familie, zegt ze. Ze lacht erbij.']] },
  { id: 'a_kermislampjes', deel: 'avond', na: 'M16', wie: ['Tammo', 'Tessa'], regels: [
    ['Tammo', 'Van hier zie je de lampjes van de kermis nog.'],
    ['Tessa', 'Ze zijn eigenlijk al uit. Dit is de herinnering.'],
    ['Tammo', 'Dan is het een mooie herinnering.']] },
  { id: 'a_laatste_trein', deel: 'avond', na: 'M20', wie: ['Tammo', 'Tessa'], regels: [
    ['Tessa', 'Hoor je de laatste trein? Dat is half elf.'],
    ['Tammo', 'Je kent het hele spoor.'],
    ['Tessa', 'Het is het enige dat altijd op tijd komt.']] },
];

// Flashbacks: korte vertelscènes (vijf tot acht regels) die op een verhaalmijlpaal ontgrendelen en één keer spelen.
export const FLASHBACKS = [
  { id: 'fb_bierviltje', na: 'M02', plek: 'de studentenkamer boven de fietsenwinkel', titel: 'Het bierviltje', wie: ['Tammo', 'Tessa'],
    dagboek: 'Tessa tekende twee jaar geleden al een wagen met een luik.',
    regels: [['Tessa', 'Kijk. Een wagen met een luik, en daar staat een rij mensen.'], ['Tammo', 'Dat is een bierviltje.'], ['Tessa', 'Dit is een tekening.'],
      ['Tammo', 'Waarom staat er een rij?'], ['Tessa', 'Omdat het smaakt. Meer plan heb ik niet.'], ['Tammo', 'Prima. Dan hang ik hem op.']] },
  { id: 'fb_lekke_band', na: 'M01', plek: 'het Oosterpark', titel: 'De eerste lekke band', wie: ['Tammo', 'Tessa'],
    dagboek: 'De eerste lekke band van de Escapade was geen nieuwtje.',
    regels: [['Tammo', 'Hij rijdt niet, hij heeft een bui.'], ['Tessa', 'Hij heeft een gat.'], ['Tammo', 'Dat is precies hetzelfde.'],
      ['Tessa', 'Ik heb een pomp. Ik haal de pomp. Jij blijft hier staan en kijkt verdrietig.'], ['Tammo', 'Dat kan ik.']] },
  { id: 'fb_soep_beppe', na: 'N3', plek: 'de keuken van Beppe', titel: 'Soep met een geheim', wie: ['Tammo', 'Beppe'],
    dagboek: 'Beppe leerde Tammo als kind dat soep tijd nodig heeft.',
    regels: [['Beppe', 'Roeren, jong. Niet kijken, roeren.'], ['Tammo', 'Wat zit er in?'], ['Beppe', 'Tijd. En een beetje selderij.'],
      ['Tammo', 'En het geheim?'], ['Beppe', 'Dat is dat ik het nooit opschrijf.'], ['Tammo', 'Dan onthoud ik het.'], ['Beppe', 'Dat is het geheim.']] },
  { id: 'fb_kiezelweek_avond', na: 'h3-kiezelweek', plek: 'het Academiegebouw, de avond na de Kiezelweek', titel: 'De pen terug', wie: ['Tammo', 'Tessa'],
    dagboek: 'Na de Kiezelweek gaf Tessa de pen niet terug.',
    regels: [['Tammo', 'Mijn pen.'], ['Tessa', 'Onze pen.'], ['Tammo', 'Het is mijn pen, het zit mijn naam op.'], ['Tessa', 'Dan zet ik de mijne erbij.'],
      ['Tammo', 'Dat is een slecht plan.'], ['Tessa', 'Dat is precies waarom het werkt.']] },
  { id: 'fb_veldkamp_dak', na: 'h3-bert', plek: 'het dak bij het station, lang geleden', titel: 'Drie op een dak', wie: ['Veldkamp', 'Bert'],
    dagboek: 'Veldkamp zat als jongen met zijn opa en Bert op het duivendak.',
    regels: [['Veldkamp', 'Opa, waarom kijkt Bert altijd omhoog?'], ['Bert', 'Omdat ze daar zijn, jongen.'], ['Veldkamp', 'Wie?'],
      ['Bert', 'Iedereen die ooit is weggegaan, en toch terugkomt.'], ['Veldkamp', 'Dat zijn duiven.'], ['Bert', 'Dat zeg ik ook.']] },
  { id: 'fb_trijntje_prikbord', na: 'N8', plek: 'de woonkamer van Oma Trijntje', titel: 'Het prikbord', wie: ['Tessa', 'Trijntje'],
    dagboek: 'Tessa mocht als klein meisje de eerste naam op het prikbord schrijven.',
    regels: [['Oma Trijntje', 'Schrijf maar, kind. Iedereen die ooit binnenkwam komt erop.'], ['Tessa', 'Ook de postbode?'], ['Oma Trijntje', 'Vooral de postbode.'],
      ['Tessa', 'Waarom?'], ['Oma Trijntje', 'Die weet wie wel en wie niet thuis is. Dat noem ik een vriend.']] },
  { id: 'fb_dries_eerste_rit', na: 'D1', plek: 'de bushalte, dertig jaar geleden', titel: 'De eerste rit', wie: ['Dries'],
    dagboek: 'Dries reed dertig jaar geleden zijn eerste rit naar Winsum.',
    regels: [['Dries', 'Goedenavond. Dries Oltmans. Eerste rit.'], ['Mevrouw Wassink', 'Rij maar rustig. Ik heb nog niets te doen.'], ['Dries', 'Dan rijden we twee uur.'],
      ['Mevrouw Wassink', 'Dat is dan de bedoeling.']] },
];

const BY_DAG = new Map(GEWONE_DAGEN.map((f) => [f.id, f]));
const BY_FLASH = new Map(FLASHBACKS.map((f) => [f.id, f]));
export const gewoneDag = (id) => BY_DAG.get(id) || null;
export const flashback = (id) => BY_FLASH.get(id) || null;

const emptyDagen = () => ({ v: DAGEN_VERSIE, gedaan: {}, deelDag: {}, flash: {} });
const dagGetal = (x) => (Number.isFinite(x) ? Math.max(0, Math.min(9999, Math.floor(x))) : 0);
function leesMap(m) {
  const out = {};
  if (!m || typeof m !== 'object' || Array.isArray(m)) return out;
  for (const k of Object.keys(m).slice(0, MAX_IDS)) if (k.length <= 60 && Number.isFinite(m[k])) out[k] = dagGetal(m[k]);
  return out;
}
// Tolerante lader: alles wat niet klopt wordt een lege stand; onbekende ids van een nieuwere versie blijven staan.
export function readDagen(raw) {
  let d = raw;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = null; } }
  const st = emptyDagen();
  if (!d || typeof d !== 'object') return st;
  st.gedaan = leesMap(d.gedaan);
  st.deelDag = leesMap(d.deelDag);
  st.flash = leesMap(d.flash);
  return st;
}

const stepIdx = (id) => STEPS.findIndex((s) => s.id === id);
// Voorbij een stap: ctx.stapId is de huidige (nog te spelen) verhaalstap, dus de vorige stappen zijn gedaan.
export function voorbijStap(stapId, ctx) {
  const t = stepIdx(stapId), nu = ctx && ctx.stapId ? stepIdx(ctx.stapId) : -1;
  return t >= 0 && nu > t;
}

// ctx: { stapId, dag, uur, rustig }. `rustig` false (missie, scène, voertuig in gevaar) geeft nooit een fragment.
export function kandidaten(raw, deel, ctx = {}) {
  const st = readDagen(raw);
  if (ctx.rustig === false) return [];
  return GEWONE_DAGEN.filter((f) => f.deel === deel && !(f.id in st.gedaan) && voorbijStap(f.na, ctx));
}
// Eén fragment per dagdeel per dag: de keuze draait met de dag mee zodat het niet altijd hetzelfde begint (deterministisch).
export function kiesDagdeel(raw, deel, ctx = {}) {
  const st = readDagen(raw);
  if (!DAGDELEN.includes(deel)) return null;
  if (deel in st.deelDag && st.deelDag[deel] === dagGetal(ctx.dag)) return null;
  const k = kandidaten(st, deel, ctx);
  return k.length ? k[dagGetal(ctx.dag) % k.length] : null;
}
// Speelt het gekozen fragment: geeft de nieuwe stand (de invoer verandert niet) en het fragment, of null.
export function speelDagdeel(raw, deel, ctx = {}) {
  const f = kiesDagdeel(raw, deel, ctx);
  const st = readDagen(raw);
  if (!f) return { state: st, fragment: null };
  const dag = dagGetal(ctx.dag);
  st.gedaan[f.id] = dag;
  st.deelDag[deel] = dag;
  return { state: st, fragment: f };
}

// Flashbacks: de eerste ontgrendelde die nog niet speelde (lijst in verhaalvolgorde); alleen als de speler rustig is.
export function rijpeFlashback(raw, ctx = {}) {
  const st = readDagen(raw);
  if (ctx.rustig === false) return null;
  return FLASHBACKS.filter((f) => !(f.id in st.flash) && voorbijStap(f.na, ctx)).sort((a, b) => stepIdx(a.na) - stepIdx(b.na))[0] || null;
}
export function speelFlashback(raw, ctx = {}) {
  const f = rijpeFlashback(raw, ctx);
  const st = readDagen(raw);
  if (!f) return { state: st, flashback: null };
  st.flash[f.id] = dagGetal(ctx.dag);
  return { state: st, flashback: f };
}
// Dagboekregels van gespeelde flashbacks (in de volgorde van de lijst).
export function flashbackDagboek(raw) {
  const st = readDagen(raw);
  return FLASHBACKS.filter((f) => f.id in st.flash).map((f) => ({ id: f.id, titel: f.titel, tekst: f.dagboek }));
}

// ---- de lokale stand van deze speler (zoals citystate.js): de save leest en schrijft via deze functies ----
let huidig = emptyDagen();
export const getDagenSave = () => JSON.parse(JSON.stringify(huidig));
export function loadDagenSave(raw) { huidig = readDagen(raw); return huidig; }
export function runDagdeel(deel, ctx) {
  const r = speelDagdeel(huidig, deel, ctx);
  huidig = r.state;
  return r.fragment;
}
export function runFlashback(ctx) {
  const r = speelFlashback(huidig, ctx);
  huidig = r.state;
  return r.flashback;
}
